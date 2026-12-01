import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/http.js';
import { useToast } from '../../context/ToastContext.jsx';

export function RegisterPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    otpChannel: 'email',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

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
      showToast(data.message || 'Account created. Complete OTP verification to activate.', 'success');
      navigate('/verify-otp', {
        state: {
          email: form.email,
          phone: form.phone,
          channel: form.otpChannel,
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
          Verify your identity with a single-use OTP via Gmail or WhatsApp to activate your account.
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
            <label className="form-label" htmlFor="reg-email">Gmail Address</label>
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
            <label className="form-label" htmlFor="reg-phone">Phone / WhatsApp Number (with country code)</label>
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

          <div className="form-group">
            <span className="form-label">Preferred OTP Verification Method</span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label
                style={{
                  border: `2px solid ${form.otpChannel === 'email' ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                  borderRadius: 10,
                  padding: '10px 12px',
                  cursor: 'pointer',
                  background: form.otpChannel === 'email' ? 'var(--accent-primary-soft)' : '#fff',
                }}
              >
                <input
                  type="radio"
                  name="otpChannel"
                  value="email"
                  checked={form.otpChannel === 'email'}
                  onChange={(e) => setForm({ ...form, otpChannel: e.target.value })}
                />{' '}
                <strong>Gmail OTP</strong>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Send code via SMTP/Gmail</div>
              </label>

              <label
                style={{
                  border: `2px solid ${form.otpChannel === 'whatsapp' ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                  borderRadius: 10,
                  padding: '10px 12px',
                  cursor: 'pointer',
                  background: form.otpChannel === 'whatsapp' ? 'var(--accent-primary-soft)' : '#fff',
                }}
              >
                <input
                  type="radio"
                  name="otpChannel"
                  value="whatsapp"
                  checked={form.otpChannel === 'whatsapp'}
                  onChange={(e) => setForm({ ...form, otpChannel: e.target.value })}
                />{' '}
                <strong>WhatsApp OTP</strong>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Send via WhatsApp Business API</div>
              </label>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
            {submitting ? 'Creating Account...' : 'Register & Send OTP'}
          </button>
        </form>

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
