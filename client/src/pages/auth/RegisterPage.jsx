import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/http.js';
import { GoogleSignInButton } from '../../components/GoogleSignInButton.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export function RegisterPage() {
  const { loginWithGoogle } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [providers, setProviders] = useState({ googleClientId: null });
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/auth/providers').then(setProviders).catch(() => {});
  }, []);

  const handleGoogleCredential = useCallback(
    async (credential) => {
      setError('');
      setSubmitting(true);
      try {
        const user = await loginWithGoogle(credential);
        showToast(`Welcome, ${user.fullName}!`, 'success');
        navigate('/', { replace: true });
      } catch (err) {
        setError(err.message || 'Google Sign-Up failed');
      } finally {
        setSubmitting(false);
      }
    },
    [loginWithGoogle, navigate, showToast]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const data = await apiRequest('/auth/register', {
        method: 'POST',
        body: form,
      });
      showToast(data.message || 'Account created. Verify your Gmail OTP to activate.', 'success');
      navigate('/verify-otp', {
        state: {
          email: form.email,
          otpDispatched: data.otpDispatched,
          deliveryMode: data.deliveryMode,
        },
      });
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 520, padding: '42px 20px' }}>
      <div className="card panel">
        <h1 className="heading-display" style={{ fontSize: '1.75rem', marginBottom: 6 }}>
          Create Customer Account
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginTop: 0, marginBottom: 20 }}>
          We will send a free 6-digit single-use verification OTP to your Gmail address to activate your account.
        </p>

        {error && (
          <div className="badge badge-danger" style={{ display: 'flex', padding: '10px 12px', borderRadius: 8, marginBottom: 16 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="reg-name">Full Name</label>
            <input
              id="reg-name"
              className="form-input"
              required
              minLength={2}
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="Subrata Dey"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="reg-email">Gmail Address (OTP Verification)</label>
            <input
              id="reg-email"
              type="email"
              className="form-input"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="name@gmail.com"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="reg-phone">Phone Number (for delivery updates)</label>
            <input
              id="reg-phone"
              type="tel"
              className="form-input"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+919876543210"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="reg-password">Password</label>
              <input
                id="reg-password"
                type="password"
                className="form-input"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Min 8 chars, mixed case & number"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-confirm">Confirm Password</label>
              <input
                id="reg-confirm"
                type="password"
                className="form-input"
                required
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                placeholder="Re-enter password"
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
            {submitting ? 'Creating Account...' : 'Create Account & Send Gmail OTP'}
          </button>
        </form>

        <GoogleSignInButton clientId={providers.googleClientId} onCredential={handleGoogleCredential} text="signup_with" />

        <p style={{ marginTop: 18, marginBottom: 0, textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
          Already registered?{' '}
          <Link to="/login" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
