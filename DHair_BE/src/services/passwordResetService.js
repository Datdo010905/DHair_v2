const { randomInt, randomBytes, createHmac, timingSafeEqual } = require('node:crypto');
const bcrypt = require('bcryptjs');

const accepted = { status: 200, message: 'Nếu thông tin khớp, bạn sẽ nhận được OTP qua email. Mã có hiệu lực 5 phút.' };
const invalid = { status: 400, message: 'OTP không đúng hoặc đã hết hạn. Vui lòng kiểm tra hoặc yêu cầu mã mới.' };
const limited = { status: 429, message: 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau một phút.' };

function createPasswordResetService(db, sendEmail, now = Date.now) {
  const codes = new Map();
  const requests = new Map();
  const secret = randomBytes(32);

  function digest(sdt, otp) {
    return createHmac('sha256', secret).update(sdt + otp).digest();
  }

  function allowRequest(ip) {
    const time = now();
    for (const entries of [codes, requests]) {
      for (const [key, item] of entries) {
        if (item.expiresAt <= time) entries.delete(key);
      }
    }
    const bucket = requests.get(ip) || { count: 0, expiresAt: time + 60000 };
    requests.set(ip, bucket);
    return ++bucket.count <= 10;
  }

  async function request({ sdt, email }, ip) {
    if (!allowRequest(ip)) return limited;
    if (typeof sdt !== 'string' || !/^\d{10}$/.test(sdt) ||
        typeof email !== 'string' || email.length > 100 ||
        !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email.trim())) {
      return { status: 400, message: 'Vui lòng nhập số điện thoại 10 chữ số và email hợp lệ.' };
    }

    const customer = await db.kHACHHANG.findUnique({
      where: { SDT: sdt },
      select: { EMAIL: true, MATK: true, TAIKHOAN: { select: { PASS: true } } },
    });
    // Trả cùng thông báo để không tiết lộ tài khoản nào đã đăng ký.
    if (!customer?.TAIKHOAN || customer.EMAIL?.trim().toLowerCase() !== email.trim().toLowerCase()) {
      return accepted;
    }
    if (codes.get(sdt)?.resendAt > now()) return accepted;

    const otp = String(randomInt(100000, 1000000));
    const entry = {
      hash: digest(sdt, otp),
      attempts: 5,
      resendAt: now() + 60000,
      expiresAt: now() + 300000,
      account: customer.MATK,
      passwordHash: customer.TAIKHOAN.PASS,
      email: customer.EMAIL,
    };
    codes.set(sdt, entry);
    try {
      await sendEmail(customer.EMAIL.trim(), otp);
    } catch (error) {
      if (codes.get(sdt) === entry) codes.delete(sdt);
      throw error;
    }
    return accepted;
  }

  async function reset({ sdt, otp, newPassword }) {
    if (typeof sdt !== 'string' || typeof otp !== 'string' || !/^\d{6}$/.test(otp)) return invalid;
    if (typeof newPassword !== 'string' || newPassword.trim().length < 6 ||
        newPassword.length > 50 || bcrypt.truncates(newPassword)) {
      return { status: 400, message: 'Mật khẩu cần từ 6 đến 50 ký tự và tối đa 72 byte.' };
    }
    const entry = codes.get(sdt);
    if (!entry || entry.expiresAt <= now() || entry.attempts <= 0) return invalid;
    entry.attempts--;
    if (!timingSafeEqual(entry.hash, digest(sdt, otp))) return invalid;

    // Thu hồi trước khi chờ bcrypt để hai yêu cầu đồng thời không thể dùng chung mã.
    codes.delete(sdt);
    const result = await db.tAIKHOAN.updateMany({
      where: {
        MATK: entry.account,
        PASS: entry.passwordHash,
        KHACHHANG: { is: { SDT: sdt, EMAIL: entry.email } },
      },
      data: { PASS: await bcrypt.hash(newPassword, 10) },
    });
    if (!result.count) return invalid;
    return { status: 200, message: 'Đặt lại mật khẩu thành công. Hãy đăng nhập bằng mật khẩu mới.' };
  }

  return { request, reset };
}

module.exports = { createPasswordResetService };
