import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import '../../assets/css/login.css';
import '../../assets/css/forgot.css';
import { FiEye, FiEyeOff, FiMail } from 'react-icons/fi';
import AdminIcon from '../../components/ui/AdminIcon';
import { toast } from 'react-toastify';
import TaiKhoanApi from '../../api/taikhoanApi';
import useCooldown from '../../hooks/useCooldown';
import LogoForm from '../../components/ui/LogoForm';

function PasswordField({ id, label, placeholder, value, onChange }: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <div className="reset-password-field">
        <input id={id} type={visible ? 'text' : 'password'} autoComplete="new-password"
          minLength={6} maxLength={50} required placeholder={placeholder}
          value={value} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="reset-action" aria-controls={id}
          aria-label={`${visible ? 'Ẩn' : 'Hiện'} ${label.toLowerCase()}`}
          onClick={() => setVisible(!visible)}>
          <AdminIcon icon={visible ? FiEyeOff : FiEye} size={18} aria-hidden />
        </button>
      </div>
    </>
  );
}

const Forgot = () => {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const otpInput = React.useRef<HTMLInputElement>(null);
  const [cursor, setCursor] = useState(0);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const { remainingSeconds, startCooldown } = useCooldown();

  const sendCode = async () => {
    if (busy || remainingSeconds > 0) return;
    setBusy(true);
    try {
      const response = await TaiKhoanApi.forgotPassword({ sdt: phone, email: email.trim() });
      setOtp('');
      setCursor(0);
      setOtpSent(true);
      otpInput.current?.focus();
      startCooldown();
      toast.info(response.data.message);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Không thể gửi OTP. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!otpSent) return sendCode();
    if (password !== confirmation) {
      toast.warn('Mật khẩu xác nhận không khớp.');
      return;
    }
    setBusy(true);
    try {
      const response = await TaiKhoanApi.resetPassword({ sdt: phone, otp, newPassword: password });
      toast.success(response.data.message);
      navigate('/login', { replace: true });
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Không thể đặt lại mật khẩu.');
    } finally {
      setBusy(false);
    }
  };

  const sendLabel = remainingSeconds > 0 ? `Gửi lại sau ${remainingSeconds}s` : 'Gửi mã OTP';

  return (
    <div className={otpSent ? "login-page reset-page" : "login-page"}>
      <div className="login-container" style={{ height: 'auto', minHeight: 600 }}>
        <LogoForm />
        <div className="login-right">
          <h1>{otpSent ? 'Đặt lại mật khẩu' : 'QUÊN MẬT KHẨU'}</h1>
          <form onSubmit={handleSubmit}>
            {!otpSent ? (
              <>
                <label htmlFor="Phone">Số điện thoại <span>*</span></label>
                <input id="Phone" type="tel" autoComplete="tel" pattern="[0-9]{10}" maxLength={10}
                  placeholder="Nhập số điện thoại đã đăng ký" value={phone} required disabled={busy}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} />
                <label htmlFor="Email">Email <span>*</span></label>
                <input id="Email" type="email" autoComplete="email" maxLength={100}
                  placeholder="Nhập email đã đăng ký" value={email} required disabled={busy}
                  onChange={(e) => setEmail(e.target.value)} />
              </>
            ) : (
              <>
                <div className="reset-contact">
                  <AdminIcon icon={FiMail} size={16} aria-hidden />
                  <span>{email.trim()}</span>
                  <button type="button" className="reset-action" disabled={busy} onClick={() => {
                    setOtpSent(false);
                    setPassword('');
                    setConfirmation('');
                  }}>Thay đổi</button>
                </div>
                <div className="reset-code-heading">
                  <label htmlFor="otp">Mã OTP</label>
                  <span id="otp-hint">Có hiệu lực trong 5 phút</span>
                </div>
                {/* Một ô nhập thật để hỗ trợ dán mã, tự điền và bàn phím. */}
                <div className="reset-code">
                  {Array.from({ length: 6 }, (_, index) => (
                    <span key={index} aria-hidden="true"
                      className={index === Math.min(cursor, 5) ? 'current' : ''}>
                      {otp[index]}
                    </span>
                  ))}
                  <input id="otp" ref={otpInput} autoFocus required inputMode="numeric"
                    aria-describedby="otp-hint" autoComplete="one-time-code" pattern="[0-9]{6}"
                    value={otp}
                    onSelect={(e) => setCursor(e.currentTarget.selectionStart ?? 0)}
                    onClick={(e) => {
                      const input = e.currentTarget;
                      const rect = input.getBoundingClientRect();
                      const index = Math.floor(6 * (e.clientX - rect.left) / rect.width);
                      input.setSelectionRange(index, index + 1);
                    }}
                    onPaste={(e) => {
                      const digits = e.clipboardData.getData('text').replace(/\D/g, '');
                      if (digits.length !== 6) return;
                      e.preventDefault();
                      setOtp(digits);
                      setCursor(6);
                    }}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setOtp(digits);
                      setCursor(Math.min(e.target.selectionStart ?? digits.length, digits.length));
                    }} />
                </div>
                <div className="reset-resend">
                  Chưa nhận được mã?
                  <button type="button" className="reset-action"
                    disabled={busy || remainingSeconds > 0} onClick={sendCode}>
                    {remainingSeconds ? sendLabel : 'Gửi lại OTP'}
                  </button>
                </div>
                <PasswordField id="password" label="Mật khẩu mới" placeholder="Từ 6 đến 50 ký tự"
                  value={password} onChange={setPassword} />
                <PasswordField id="confirmation" label="Xác nhận mật khẩu"
                  placeholder="Nhập lại mật khẩu mới" value={confirmation} onChange={setConfirmation} />
              </>
            )}
            <button type="submit" id="btn-login" disabled={busy || (!otpSent && remainingSeconds > 0)}>
              {busy ? 'Đang xử lý...' : otpSent ? 'Đặt lại mật khẩu' : sendLabel}
            </button>
            <div className="extra-links">
              <Link to="/login">Quay lại đăng nhập</Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Forgot;
