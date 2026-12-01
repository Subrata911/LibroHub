import { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiRequest } from '../../api/http.js';
import { useToast } from '../../context/ToastContext.jsx';

export function CustomerOverviewPage() {
  const { user, reloadSession } = useAuth();
  const { showToast } = useToast();
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    bio: user?.bio || '',
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/users/profile', { method: 'PATCH', body: form });
      await reloadSession();
      showToast('Profile updated!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.8rem', marginBottom: 6 }}>
        Welcome, {user?.fullName}
      </h1>
      <p style={{ color: 'var(--text-secondary)', marginTop: 0, marginBottom: 22 }}>
        Manage your personal account profile, security verification status, and saved settings.
      </p>

      <div className="card panel" style={{ maxWidth: 560 }}>
        <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
          <span className="badge badge-success">Verified Account</span>
          <span className="badge badge-neutral">Role: {user?.role}</span>
        </div>

        <form onSubmit={handleSave}>
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input className="form-input" disabled value={user?.email || ''} />
          </div>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input className="form-input" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Phone Number</label>
            <input className="form-input" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Reading Bio / Preferences</label>
            <textarea className="form-textarea" rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>
    </div>
  );
}
