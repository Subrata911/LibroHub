import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/http.js';
import { useToast } from '../../context/ToastContext.jsx';

export function ManageDevelopersPage() {
  const { showToast } = useToast();
  const [developers, setDevelopers] = useState([]);
  const [permissionsCatalog, setPermissionsCatalog] = useState([]);
  const [search, setSearch] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRoleLabel, setInviteRoleLabel] = useState('Catalog & Backend Developer');
  const [directForm, setDirectForm] = useState({ fullName: '', email: '', phone: '', password: '', assignedRoleLabel: 'Developer' });

  const load = useCallback(() => {
    apiRequest(`/admin/developers?q=${encodeURIComponent(search)}`)
      .then((d) => {
        setDevelopers(d.developers || []);
        setPermissionsCatalog(d.permissionsCatalog || []);
      })
      .catch((e) => showToast(e.message, 'error'));
  }, [search, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleInvite = async (e) => {
    e.preventDefault();
    try {
      const data = await apiRequest('/admin/developers/invite', {
        method: 'POST',
        body: { email: inviteEmail, assignedRoleLabel: inviteRoleLabel },
      });
      setInviteEmail('');
      showToast(data.message || 'Invitation sent.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDirectCreate = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/developers', { method: 'POST', body: directForm });
      setDirectForm({ fullName: '', email: '', phone: '', password: '', assignedRoleLabel: 'Developer' });
      showToast('Developer account created.', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleStatusToggle = async (dev) => {
    const nextStatus = dev.status === 'active' ? 'deactivated' : 'active';
    try {
      await apiRequest(`/admin/developers/${dev.userId}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      showToast(`Developer ${nextStatus}.`, 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handlePromote = async (dev) => {
    if (!window.confirm(`Promote ${dev.fullName} to Admin Developer?`)) return;
    try {
      await apiRequest(`/admin/developers/${dev.userId}/promote`, { method: 'POST' });
      showToast(`${dev.fullName} promoted to Admin Developer.`, 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRemove = async (dev) => {
    if (!window.confirm(`Remove normal developer ${dev.fullName}?`)) return;
    try {
      await apiRequest(`/admin/developers/${dev.userId}`, { method: 'DELETE' });
      showToast('Normal developer removed.', 'info');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handlePermissionToggle = async (dev, permCode) => {
    const current = dev.permissions || [];
    const next = current.includes(permCode)
      ? current.filter((p) => p !== permCode)
      : [...current, permCode];
    try {
      await apiRequest(`/admin/developers/${dev.userId}/permissions`, {
        method: 'PUT',
        body: { permissions: next },
      });
      showToast('Developer permissions updated.', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.85rem', marginBottom: 18 }}>Developer &amp; Role Management</h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18, marginBottom: 24 }}>
        <div className="card panel">
          <h3 style={{ marginTop: 0 }}>Invite Developer by Email</h3>
          <form onSubmit={handleInvite}>
            <div className="form-group">
              <label className="form-label">Developer Email</label>
              <input type="email" className="form-input" required value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Role Label</label>
              <input className="form-input" required value={inviteRoleLabel} onChange={(e) => setInviteRoleLabel(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary btn-sm">Send Invitation</button>
          </form>
        </div>

        <div className="card panel">
          <h3 style={{ marginTop: 0 }}>Add Developer Directly</h3>
          <form onSubmit={handleDirectCreate}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input className="form-input" required placeholder="Full Name" value={directForm.fullName} onChange={(e) => setDirectForm({ ...directForm, fullName: e.target.value })} />
              <input className="form-input" required type="email" placeholder="Email" value={directForm.email} onChange={(e) => setDirectForm({ ...directForm, email: e.target.value })} />
              <input className="form-input" required placeholder="Phone" value={directForm.phone} onChange={(e) => setDirectForm({ ...directForm, phone: e.target.value })} />
              <input className="form-input" required type="password" minLength={8} placeholder="Temp Password" value={directForm.password} onChange={(e) => setDirectForm({ ...directForm, password: e.target.value })} />
            </div>
            <button type="submit" className="btn btn-secondary btn-sm" style={{ marginTop: 10 }}>Create Developer</button>
          </form>
        </div>
      </div>

      <div className="card panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 12, flexWrap: 'wrap' }}>
          <h3 style={{ margin: 0 }}>Developers Roster</h3>
          <input
            className="form-input"
            style={{ maxWidth: 280 }}
            placeholder="Search developers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Developer</th>
                <th>Role</th>
                <th>Status</th>
                <th>Permissions</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {developers.map((dev) => (
                <tr key={dev.userId}>
                  <td>
                    <strong>{dev.fullName}</strong>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {dev.email} · {dev.developerCode}
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${dev.role === 'admin_developer' ? 'badge-admin' : 'badge-dev'}`}>
                      {dev.role}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${dev.status === 'active' ? 'badge-success' : 'badge-danger'}`}>
                      {dev.status}
                    </span>
                  </td>
                  <td>
                    {dev.role === 'admin_developer' ? (
                      <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Full Administrative Access</span>
                    ) : (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {permissionsCatalog.map((perm) => {
                          const enabled = dev.permissions?.includes(perm.code);
                          return (
                            <button
                              key={perm.code}
                              type="button"
                              onClick={() => handlePermissionToggle(dev, perm.code)}
                              className={`btn btn-sm ${enabled ? 'btn-primary' : 'btn-outline'}`}
                              style={{ fontSize: '0.74rem', padding: '3px 8px' }}
                            >
                              {perm.code}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </td>
                  <td>
                    {dev.role === 'developer' ? (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => handleStatusToggle(dev)}>
                          {dev.status === 'active' ? 'Deactivate' : 'Activate'}
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => handlePromote(dev)}>
                          Promote Admin
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => handleRemove(dev)}>
                          Remove
                        </button>
                      </div>
                    ) : (
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Protected Admin</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
