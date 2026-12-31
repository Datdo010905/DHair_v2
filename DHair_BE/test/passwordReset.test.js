const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { createPasswordResetService } = require('../src/services/passwordResetService');

const sdt = '0901234567';
const email = 'customer@example.com';
const newPassword = 'test-password';

function setup() {
  let time = 0;
  const emails = [];
  const updates = [];
  const db = {
    kHACHHANG: {
      findUnique: async () => ({ MATK: 'customer', EMAIL: email, TAIKHOAN: { PASS: 'old' } }),
    },
    tAIKHOAN: {
      updateMany: async (args) => {
        updates.push(args);
        return { count: 1 };
      },
    },
  };
  const service = createPasswordResetService(db, async (address, otp) => {
    emails.push({ address, otp });
  }, () => time);
  return {
    emails, updates, db,
    advance: (ms) => { time += ms; },
    request: (address = email) => service.request({ sdt, email: address }, 'localhost'),
    reset: (otp, password = newPassword) => service.reset({ sdt, otp, newPassword: password }),
  };
}

test('Only the registered email receives a code, no password change on request', async () => {
  const f = setup();
  const unknown = await f.request('other@example.com');
  assert.equal(f.emails.length, 0);
  const response = await f.request(email.toUpperCase());
  assert.deepEqual(response, unknown);
  assert.equal(f.emails[0].address, email);
  assert.match(f.emails[0].otp, /^\d{6}$/);
  assert.equal(f.updates.length, 0);
});

test('Concurrent confirmations consume one OTP once and store bcrypt', async () => {
  const f = setup();
  await f.request();
  const { otp } = f.emails[0];
  assert.equal((await f.reset(otp, 'short')).status, 400);
  const results = await Promise.all([f.reset(otp), f.reset(otp)]);
  assert.deepEqual(results.map(r => r.status), [200, 400]);
  assert.equal(f.updates.length, 1);
  assert.deepEqual(f.updates[0].where, {
    MATK: 'customer', PASS: 'old', KHACHHANG: { is: { SDT: sdt, EMAIL: email } },
  });
  assert.ok(await bcrypt.compare(newPassword, f.updates[0].data.PASS));
});

test('Five guesses block confirmation and resend waits for one minute', async () => {
  const f = setup();
  await Promise.all([f.request(), f.request()]);
  for (let i = 0; i < 5; i++) assert.equal((await f.reset('000000')).status, 400);
  assert.equal((await f.reset(f.emails[0].otp)).status, 400);
  await f.request();
  assert.equal(f.emails.length, 1);
  f.advance(60000);
  await f.request();
  assert.equal(f.emails.length, 2);
  f.advance(300000);
  assert.equal((await f.reset(f.emails[1].otp)).status, 400);
  assert.equal(f.updates.length, 0);
});

test('SMTP failure invalidates the undelivered code', async () => {
  let code;
  const f = setup();
  const service = createPasswordResetService(f.db, async (_, otp) => {
    code = otp;
    throw new Error('SMTP');
  });
  await assert.rejects(service.request({ sdt, email }, 'localhost'), /SMTP/);
  assert.equal((await service.reset({ sdt, otp: code, newPassword })).status, 400);
  assert.equal(f.updates.length, 0);
});
