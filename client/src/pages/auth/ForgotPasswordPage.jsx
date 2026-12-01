import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/http.js';
import { useToast } from '../../context/ToastContext.jsx';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [identifier, setIdentifier] = useState('');
  const [channel, setChannel] = useState('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: { identifier, channel },
      });
      showToast('If the account exists, a password reset OTP has been sent.', 'success');
      navigate('/reset-password', { state: { identifier, channel } });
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
          Request a single-use OTP to reset your password securely.
        </p>
        {error && <div className="badge badge-danger" style={{ display: 'flex', padding: 10, marginBottom: 14 }}>{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="fp-id">Email or Phone Number</label>
            <input id="fp-id" className="form-input" required value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="fp-ch">OTP Channel</label>
            <select id="fp-ch" className="form-select" value={channel} onChange={(e) => setChannel(e.target.value)}>
              <option value="email">Gmail / Email OTP</option>
              <option value="whatsapp">WhatsApp OTP</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Sending OTP...' : 'Send Reset OTP'}
          </button>
        </form>
      </div>
    </div>
  );
}
