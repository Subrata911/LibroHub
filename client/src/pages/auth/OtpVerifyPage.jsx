import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { apiRequest } from '../../api/http.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export function OtpVerifyPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { reloadSession } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState(location.state?.email || '');
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(location.state?.otpDispatched ? 60 : 0);
  const [deliveryMode, setDeliveryMode] = useState(location.state?.deliveryMode || '');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiRequest('/otp/verify', {
        method: 'POST',
        body: { identifier: email, otp, purpose: 'register' },
      });
      await reloadSession();
      showToast('Gmail verified and account activated!', 'success');
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'OTP verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setResending(true);
    try {
      const data = await apiRequest('/otp/send', {
        method: 'POST',
        body: { identifier: email, purpose: 'register' },
      });
      setCooldown(data.cooldownSeconds || 60);
      setDeliveryMode(data.deliveryMode || '');
      showToast(
        data.deliveryMode === 'dev_console'
          ? 'Dev mode: check your npm run dev server terminal for the Gmail OTP.'
          : 'Gmail OTP dispatched to your inbox.',
        data.deliveryMode === 'dev_console' ? 'info' : 'success'
      );
    } catch (err) {
      setError(err.message || 'Failed to send Gmail OTP');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 480, padding: '48px 20px' }}>
      <div className="card panel">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <ShieldCheck size={24} color="var(--accent-secondary)" />
          <h1 className="heading-display" style={{ fontSize: '1.6rem' }}>
            Verify Your Gmail
          </h1>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginTop: 0 }}>
          Enter the 6-digit single-use verification code sent to your Gmail address to activate your account.
        </p>

        {deliveryMode === 'dev_console' && (
          <div className="badge badge-warning" style={{ display: 'block', padding: '10px 12px', borderRadius: 8, marginBottom: 16, whiteSpace: 'normal', lineHeight: 1.45 }}>
            <strong>Local Dev Mode:</strong> Gmail SMTP credentials (<code>SMTP_USER</code> / <code>SMTP_PASS</code>) are not configured in <code>.env</code> yet, so the OTP was printed to your <code>npm run dev</code> server terminal.
          </div>
        )}

        {error && (
          <div className="badge badge-danger" style={{ display: 'flex', padding: '10px 12px', borderRadius: 8, marginBottom: 16 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleVerify}>
          <div className="form-group">
            <label className="form-label" htmlFor="otp-email">Registered Gmail Address</label>
            <input
              id="otp-email"
              type="email"
              className="form-input"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@gmail.com"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="otp-code">6-Digit Gmail OTP</label>
            <input
              id="otp-code"
              className="form-input"
              required
              maxLength={6}
              inputMode="numeric"
              pattern="\d{6}"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              placeholder="123456"
              style={{ fontSize: '1.25rem', letterSpacing: '0.35em', textAlign: 'center', fontWeight: 700 }}
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
            {submitting ? 'Verifying...' : 'Verify & Activate Account'}
          </button>
        </form>

        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            {cooldown > 0 ? `Resend available in ${cooldown}s` : 'Did not receive a code?'}
          </span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={cooldown > 0 || resending || !email}
            onClick={handleResend}
          >
            {resending ? 'Sending...' : 'Send / Resend Gmail OTP'}
          </button>
        </div>
      </div>
    </div>
  );
}
