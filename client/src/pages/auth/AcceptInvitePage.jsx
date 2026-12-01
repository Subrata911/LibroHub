import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../../api/http.js';
import { useToast } from '../../context/ToastContext.jsx';

export function AcceptInvitePage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [form, setForm] = useState({
    token: params.get('token') || '',
    fullName: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await apiRequest('/developers/invitations/accept', {
        method: 'POST',
        body: form,
      });
      showToast('Developer account activated! Please sign in.', 'success');
      navigate('/login');
    } catch (err) {
      setError(err.message || 'Unable to accept invitation');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 480, padding: '48px 20px' }}>
      <div className="card panel">
        <h1 className="heading-display" style={{ fontSize: '1.65rem', marginBottom: 8 }}>Accept Developer Invitation</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          Complete your developer profile to join LibroHub with your admin-assigned permissions.
        </p>
        {error && <div className="badge badge-danger" style={{ display: 'flex', padding: 10, marginBottom: 14 }}>{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Invitation Token</label>
            <input className="form-input" required value={form.token} onChange={(e) => setForm({ ...form, token: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input className="form-input" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Phone Number</label>
            <input className="form-input" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+919876543210" />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input type="password" className="form-input" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Confirm Password</label>
            <input type="password" className="form-input" required value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Activating...' : 'Activate Developer Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
