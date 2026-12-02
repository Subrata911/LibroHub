import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { KeyRound, Lock, Mail } from 'lucide-react';
import { apiRequest } from '../../api/http.js';
import { GoogleSignInButton } from '../../components/GoogleSignInButton.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export function LoginPage() {
  const { login, loginWithOtp, loginWithGoogle } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState('password'); // 'password' | 'otp'
  const [providers, setProviders] = useState({ smtpConfigured: false, devOtpConsole: false, googleEnabled: false, googleClientId: null });
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [otpEmail, setOtpEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [deliveryMode, setDeliveryMode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/auth/providers').then(setProviders).catch(() => {});
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const redirectUser = useCallback(
    (user) => {
      showToast(`Welcome back, ${user.fullName}!`, 'success');
      const from = location.state?.from?.pathname;
      if (from) return navigate(from, { replace: true });
      if (user.role === 'admin_developer') return navigate('/admin', { replace: true });
      if (user.role === 'developer') return navigate('/developer', { replace: true });
      navigate('/', { replace: true });
    },
    [location.state, navigate, showToast]
  );

  const handleGoogleCredential = useCallback(
    async (credential) => {
      setError('');
      setSubmitting(true);
      try {
        const user = await loginWithGoogle(credential);
        redirectUser(user);
      } catch (err) {
        setError(err.message || 'Google Sign-In failed');
      } finally {
        setSubmitting(false);
      }
    },
    [loginWithGoogle, redirectUser]
  );

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(form);
      redirectUser(user);
    } catch (err) {
      if (err.code === 'ACCOUNT_UNVERIFIED') {
        showToast('Please verify your Gmail with OTP first.', 'info');
        navigate('/verify-otp', { state: { email: form.identifier } });
        return;
      }
      setError(err.message || 'Invalid credentials');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendLoginOtp = async () => {
    setError('');
    setSubmitting(true);
    try {
      const data = await apiRequest('/auth/login-otp/send', {
        method: 'POST',
        body: { email: otpEmail },
      });
      setOtpSent(true);
      setCooldown(data.cooldownSeconds || 60);
      setDeliveryMode(data.deliveryMode || '');
      showToast(
        data.deliveryMode === 'dev_console'
          ? 'Dev mode: check your npm run dev terminal for the Gmail login OTP.'
          : '6-digit login OTP sent to your Gmail!',
        data.deliveryMode === 'dev_console' ? 'info' : 'success'
      );
    } catch (err) {
      if (err.code === 'ACCOUNT_UNVERIFIED') {
        showToast('Please verify your new account first.', 'info');
        navigate('/verify-otp', { state: { email: otpEmail } });
        return;
      }
      setError(err.message || 'Unable to send Gmail OTP');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyLoginOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await loginWithOtp({ email: otpEmail, otp: otpCode });
      redirectUser(user);
    } catch (err) {
      setError(err.message || 'Invalid or expired Gmail OTP');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 460, padding: '48px 20px' }}>
      <div className="card panel">
        <h1 className="heading-display" style={{ fontSize: '1.75rem', marginBottom: 6 }}>
          Sign in to LibroHub
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginTop: 0, marginBottom: 18 }}>
          Sign in with your password or a free single-use Gmail OTP.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 18 }}>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'password' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => {
              setMode('password');
              setError('');
            }}
          >
            <Lock size={15} /> Password Login
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'otp' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => {
              setMode('otp');
              setError('');
            }}
          >
            <KeyRound size={15} /> Gmail OTP Login
          </button>
        </div>

        {deliveryMode === 'dev_console' && mode === 'otp' && (
          <div className="badge badge-warning" style={{ display: 'block', padding: '10px 12px', borderRadius: 8, marginBottom: 16, whiteSpace: 'normal', lineHeight: 1.45 }}>
            <strong>Local Dev Mode:</strong> Gmail SMTP credentials are not set in <code>.env</code> yet, so the OTP was logged to your <code>npm run dev</code> server terminal.
          </div>
        )}

        {error && (
          <div className="badge badge-danger" style={{ display: 'flex', padding: '10px 12px', borderRadius: 8, marginBottom: 16 }}>
            {error}
          </div>
        )}

        {mode === 'password' ? (
          <form onSubmit={handlePasswordSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="login-identifier">
                Gmail Address or Phone Number
              </label>
              <div style={{ position: 'relative' }}>
                <Mail size={16} color="var(--text-muted)" style={{ position: 'absolute', left: 12, top: 13 }} />
                <input
                  id="login-identifier"
                  className="form-input"
                  style={{ paddingLeft: 36 }}
                  required
                  value={form.identifier}
                  onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                  placeholder="you@gmail.com"
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock size={16} color="var(--text-muted)" style={{ position: 'absolute', left: 12, top: 13 }} />
                <input
                  id="login-password"
                  type="password"
                  className="form-input"
                  style={{ paddingLeft: 36 }}
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
              <Link to="/forgot-password" style={{ fontSize: '0.86rem', color: 'var(--accent-primary)', fontWeight: 600 }}>
                Forgot password?
              </Link>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyLoginOtp}>
            <div className="form-group">
              <label className="form-label" htmlFor="otp-login-email">
                Registered Gmail Address
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="otp-login-email"
                  type="email"
                  className="form-input"
                  required
                  value={otpEmail}
                  onChange={(e) => setOtpEmail(e.target.value)}
                  placeholder="you@gmail.com"
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ whiteSpace: 'nowrap' }}
                  disabled={submitting || cooldown > 0 || !otpEmail}
                  onClick={handleSendLoginOtp}
                >
                  {cooldown > 0 ? `${cooldown}s` : otpSent ? 'Resend' : 'Send OTP'}
                </button>
              </div>
            </div>

            {otpSent && (
              <>
                <div className="form-group">
                  <label className="form-label" htmlFor="otp-login-code">
                    6-Digit Gmail OTP
                  </label>
                  <input
                    id="otp-login-code"
                    className="form-input"
                    required
                    maxLength={6}
                    inputMode="numeric"
                    pattern="\d{6}"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    style={{ fontSize: '1.2rem', letterSpacing: '0.35em', textAlign: 'center', fontWeight: 700 }}
                  />
                </div>

                <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
                  {submitting ? 'Verifying OTP...' : 'Verify Gmail OTP & Sign In'}
                </button>
              </>
            )}
          </form>
        )}

        <GoogleSignInButton clientId={providers.googleClientId} onCredential={handleGoogleCredential} text="signin_with" />

        <p style={{ marginTop: 18, marginBottom: 0, textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
          New customer?{' '}
          <Link to="/register" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
