import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(form);
      showToast(`Welcome back, ${user.fullName}!`, 'success');
      const from = location.state?.from?.pathname;
      if (from) return navigate(from, { replace: true });
      if (user.role === 'admin_developer') return navigate('/admin', { replace: true });
      if (user.role === 'developer') return navigate('/developer', { replace: true });
      navigate('/', { replace: true });
    } catch (err) {
      if (err.code === 'ACCOUNT_UNVERIFIED') {
        showToast('Please verify your account with OTP first.', 'info');
        navigate('/verify-otp', { state: { email: form.identifier } });
        return;
      }
      setError(err.message || 'Invalid credentials');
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
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginTop: 0, marginBottom: 22 }}>
          Customers, Developers, and Admin Developers sign in here. Role permissions are enforced server-side.
        </p>

        {error && (
          <div className="badge badge-danger" style={{ display: 'flex', padding: '10px 12px', borderRadius: 8, marginBottom: 16 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="login-identifier">
              Email or Phone Number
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
