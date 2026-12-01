import { useEffect, useState } from 'react';
import { apiRequest } from '../../api/http.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export function DeveloperDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [dashboard, setDashboard] = useState(null);

  useEffect(() => {
    apiRequest('/developers/dashboard')
      .then((d) => setDashboard(d))
      .catch((e) => showToast(e.message, 'error'));
  }, [showToast]);

  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.85rem', marginBottom: 6 }}>
        Developer Dashboard
      </h1>
      <p style={{ color: 'var(--text-secondary)', marginTop: 0, marginBottom: 22 }}>
        View your developer profile ID, assigned permissions, and system status. Administrative actions remain restricted to Admin Developers.
      </p>

      <div className="stats-grid" style={{ marginBottom: 24 }}>
        <div className="card panel">
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Developer ID</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: 4 }}>
            {dashboard?.developer?.developerCode || 'Pending'}
          </div>
        </div>
        <div className="card panel">
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Assigned Role</div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: 4 }}>
            {user?.role === 'admin_developer' ? 'Admin Developer' : dashboard?.developer?.assignedRoleLabel || 'Normal Developer'}
          </div>
        </div>
        <div className="card panel">
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Account Status</div>
          <div style={{ marginTop: 8 }}>
            <span className="badge badge-success">{dashboard?.developer?.status || user?.status}</span>
          </div>
        </div>
        <div className="card panel">
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Granted Permissions</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: 4 }}>
            {dashboard?.permissions?.length || user?.permissions?.length || 0}
          </div>
        </div>
      </div>

      <div className="card panel">
        <h2 style={{ margin: '0 0 12px', fontSize: '1.15rem' }}>Active Permissions (Enforced Server-Side)</h2>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(dashboard?.permissions || user?.permissions || []).map((perm) => (
            <span key={perm} className="badge badge-dev">{perm}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
