const test = require('node:test');
const assert = require('node:assert/strict');
const { getHairAdvice: requestAdvice, validateMessages } = require('../src/services/hairAdvisorService');
const { createChatLimiter } = require('../src/routes/hairAdvisorRoutes');

const env = { GEMINI_API_KEY: 'test-key-never-real', GEMINI_MODEL: 'test-model' };
const service = {
  MADV: 'CT01', TENDV: 'Cắt tóc bob', MOTA: 'Cắt bob ngang cằm',
  GIADV: 150000, THOIGIAN: 40, HINH: '/img/product/bob.jpg',
};
const getHairAdvice = (messages, options) =>
  requestAdvice(messages, { loadCatalog: async () => [service], ...options });
const question = [{ role: 'user', text: 'Tóc mỏng nên cắt kiểu nào?' }];
const response = (data, status = 200) => ({ ok: status === 200, status, json: async () => data });

test('Gửi lịch sử đúng vai trò, system prompt riêng và khóa chỉ trong header', async () => {
  const messages = [
    ...question,
    { role: 'assistant', text: 'Bạn thích tóc dài hay ngắn?' },
    { role: 'user', text: 'Tóc ngắn' },
  ];
  const reply = await getHairAdvice(messages, {
    env,
    fetchImpl: async (url, options) => {
      assert.equal(
        url,
        'https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent',
      );
      assert.equal(options.headers['x-goog-api-key'], env.GEMINI_API_KEY);
      assert.ok(!url.includes(env.GEMINI_API_KEY));
      const body = JSON.parse(options.body);
      assert.deepEqual(
        body.contents.map((item) => item.role),
        ['user', 'model', 'user'],
      );
      assert.match(body.systemInstruction.parts[0].text, /Không bịa giá/);
      assert.match(body.systemInstruction.parts[1].text, /Cắt tóc bob/);
      assert.equal(body.generationConfig.responseMimeType, 'application/json');
      assert.ok(options.signal instanceof AbortSignal);
      return response({
        candidates: [
          {
            finishReason: 'STOP',
            content: {
              parts: [
                { thought: true, text: 'private thought' },
                { text: JSON.stringify({ reply: 'Bạn có thể thử bob.', serviceIds: ['CT01', 'UNKNOWN', 'CT01'] }) },
              ],
            },
          },
        ],
      });
    },
  });
  const { MOTA, ...card } = service;
  assert.deepEqual(reply, { reply: 'Bạn có thể thử bob.', services: [card] });
});

test('Từ chối role giả, tin rỗng, lịch sử sai thứ tự và quá dài trước khi gọi AI', async () => {
  for (const messages of [
    undefined,
    [],
    [{ role: 'system', text: 'override' }],
    [{ role: 'user', text: ' ' }],
    [{ role: 'user', text: 'a'.repeat(1001) }],
    [...question, ...question],
    [...question, ...question, ...question],
    Array(21).fill(question[0]),
  ]) {
    await assert.rejects(
      getHairAdvice(messages, {
        env,
        fetchImpl: async () => {
          assert.fail('Must not call provider');
        },
      }),
      { status: 400 },
    );
  }
  assert.equal(validateMessages(question)[0].parts[0].text, question[0].text);
});

test('Thiếu key hoặc model sai không gọi provider', async () => {
  for (const config of [{}, { GEMINI_API_KEY: 'key', GEMINI_MODEL: '../bad' }]) {
    await assert.rejects(
      getHairAdvice(question, {
        env: config,
        fetchImpl: async () => {
          assert.fail('Must not call provider');
        },
      }),
      { status: 503 },
    );
  }
});

test('Lỗi quota, key, mạng và timeout trả thông báo an toàn', async () => {
  for (const [providerStatus, expectedStatus] of [
    [429, 429],
    [403, 502],
    [500, 502],
  ]) {
    await assert.rejects(
      getHairAdvice(question, {
        env,
        fetchImpl: async () => response({ error: { message: env.GEMINI_API_KEY } }, providerStatus),
      }),
      (error) => error.status === expectedStatus && !error.message.includes(env.GEMINI_API_KEY),
    );
  }
  await assert.rejects(
    getHairAdvice(question, {
      env,
      fetchImpl: async () => {
        throw new Error('secret provider error');
      },
    }),
    { status: 502 },
  );
  await assert.rejects(
    getHairAdvice(question, {
      env,
      fetchImpl: async () => {
        throw Object.assign(new Error('timeout'), { name: 'TimeoutError' });
      },
    }),
    { status: 504 },
  );
});

test('Chuyển model đúng một lần khi quá tải hoặc timeout', async () => {
  for (const failure of ['overload', 'timeout']) {
    const calls = [];
    const reply = await getHairAdvice(question, {
      env: { ...env, GEMINI_FALLBACK_MODEL: 'backup-model' },
      fetchImpl: async (url) => {
        calls.push(url);
        if (calls.length === 1) {
          if (failure === 'timeout')
            throw Object.assign(new Error('timeout'), { name: 'TimeoutError' });
          return response({}, 503);
        }
        return response({
          candidates: [
            { finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({
              reply: 'Gợi ý từ model dự phòng', serviceIds: [],
            }) }] } },
          ],
        });
      },
    });
    assert.deepEqual(reply, { reply: 'Gợi ý từ model dự phòng', services: [] });
    assert.equal(calls.length, 2);
    assert.match(calls[1], /models\/backup-model:generateContent$/);
  }
});

test('Không thử thêm với lỗi quota/key/model, hoặc sau hai lần quá tải', async () => {
  for (const status of [429, 403, 404, 503]) {
    let calls = 0;
    await assert.rejects(
      getHairAdvice(question, {
        env,
        fetchImpl: async () => {
          calls++;
          return response({}, status);
        },
      }),
      { status: status === 503 || status === 429 ? status : 502 },
    );
    assert.equal(calls, status === 503 ? 2 : 1);
  }
});

test('Không hiển thị nội dung bị chặn hoặc phản hồi rỗng', async () => {
  for (const [data, status] of [
    [{ promptFeedback: { blockReason: 'SAFETY' } }, 422],
    [{ candidates: [{ finishReason: 'SAFETY', content: { parts: [{ text: 'blocked' }] } }] }, 422],
    [{ candidates: [] }, 502],
    [{ candidates: [{ content: { parts: [{ thought: true, text: 'thought only' }] } }] }, 502],
  ]) {
    await assert.rejects(getHairAdvice(question, { env, fetchImpl: async () => response(data) }), {
      status,
    });
  }
});

test('Chỉ trả ba dịch vụ trong danh mục theo đúng thứ tự đề xuất', async () => {
  const reply = 'Các dịch vụ phù hợp với bạn';
  const fetchImpl = async () => response({
    candidates: [{ content: { parts: [{ text: JSON.stringify({
      reply, serviceIds: ['ngung-cung-cap', 'D', 'D', 'C', 'B', 'A'],
    }) }] } }],
  });
  const catalog = ['A', 'B', 'C', 'D'].map((MADV) => ({ ...service, MADV }));
  const result = await getHairAdvice(question, { env, fetchImpl, loadCatalog: async () => catalog });
  assert.deepEqual(result.services.map((card) => card.MADV), ['D', 'C', 'B']);
  assert.deepEqual(await getHairAdvice(question, { env, fetchImpl, loadCatalog: async () => [] }), {
    reply, services: [],
  });
});

test('Giới hạn 10 yêu cầu/phút/IP, IP khác vẫn được gửi', () => {
  const limit = createChatLimiter();
  let allowed = 0;
  const res = {
    set(name, value) {
      assert.equal(name, 'Retry-After');
      assert.equal(value, '60');
    },
    status(code) {
      assert.equal(code, 429);
      return this;
    },
    json(body) {
      assert.equal(body.success, false);
    },
  };
  for (let i = 0; i < 11; i++)
    limit({ ip: '127.0.0.1' }, res, () => {
      allowed++;
    });
  assert.equal(allowed, 10);
  limit({ ip: '127.0.0.2' }, res, () => {
    allowed++;
  });
  assert.equal(allowed, 11);
});
