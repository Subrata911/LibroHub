import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/http.js';
import { useToast } from '../../context/ToastContext.jsx';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: { identifier },
      });
      showToast('If the account exists, a reset OTP has been sent to your Gmail.', 'success');
      navigate('/reset-password', { state: { identifier } });
    } catch (err) {
      setError(err.message || 'Unable to send reset OTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 460, padding: '48px 20px' }}>
      <div className="card panel">
        <h1 className="heading-display" style={{ fontSize: '1.65rem', marginBottom: 8 }}>Forgot Password</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: 0 }}>
          Enter your registered Gmail address to receive a single-use password reset OTP.
        </p>
        {error && <div className="badge badge-danger" style={{ display: 'flex', padding: 10, marginBottom: 14 }}>{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="fp-id">Gmail Address</label>
            <input id="fp-id" type="email" className="form-input" required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="you@gmail.com" />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Sending Gmail OTP...' : 'Send Gmail Reset OTP'}
          </button>
        </form>
      </div>
    </div>
  );
}
