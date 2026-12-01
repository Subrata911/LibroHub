import { useEffect, useState } from 'react';
import { apiRequest } from '../../api/http.js';
import { useToast } from '../../context/ToastContext.jsx';

export function DeveloperProfilePage() {
  const { showToast } = useToast();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ fullName: '', phone: '', bio: '', avatarUrl: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiRequest('/developers/profile')
      .then((d) => {
        setProfile(d.profile);
        setForm({
          fullName: d.profile.fullName || '',
          phone: d.profile.phone || '',
          bio: d.profile.bio || '',
          avatarUrl: d.profile.avatarUrl || '',
        });
      })
      .catch((e) => showToast(e.message, 'error'));
  }, [showToast]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await apiRequest('/developers/profile', { method: 'PATCH', body: form });
      setProfile(data.profile);
      showToast('Developer profile updated.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!profile) {
    return <div className="empty-state"><div className="spinner" /></div>;
  }

  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.8rem', marginBottom: 18 }}>Developer Profile</h1>
      <div className="card panel" style={{ maxWidth: 620 }}>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 20 }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--accent-dev-soft)', color: 'var(--accent-dev)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '1.4rem', overflow: 'hidden' }}>
            {profile.avatarUrl ? <img src={profile.avatarUrl} alt={profile.fullName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : profile.fullName?.[0]}
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>{profile.fullName}</div>
            <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              ID: {profile.developerCode} · Joined {new Date(profile.createdAt).toLocaleDateString()}
            </div>
            <div style={{ marginTop: 4 }}>
              <span className="badge badge-dev">{profile.assignedRoleLabel}</span>{' '}
              <span className="badge badge-success">{profile.status}</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Email Address (Read-only)</label>
            <input className="form-input" disabled value={profile.email} />
          </div>
          <div className="form-group">
            <label className="form-label">Developer Name</label>
            <input className="form-input" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Phone Number</label>
            <input className="form-input" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Profile Picture URL</label>
            <input className="form-input" value={form.avatarUrl} onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })} placeholder="https://..." />
          </div>
          <div className="form-group">
            <label className="form-label">Bio / Technical Focus</label>
            <textarea className="form-textarea" rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Update Permitted Profile Fields'}
          </button>
        </form>
      </div>
    </div>
  );
}
