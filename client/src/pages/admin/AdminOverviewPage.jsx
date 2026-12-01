import { useEffect, useState } from 'react';
import { apiRequest } from '../../api/http.js';
import { useToast } from '../../context/ToastContext.jsx';

export function AdminOverviewPage() {
  const { showToast } = useToast();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/admin/overview')
      .then((d) => setOverview(d))
      .catch((e) => showToast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading) return <div className="empty-state"><div className="spinner" /></div>;

  const stats = overview?.metrics || {};

  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.85rem', marginBottom: 6 }}>Admin Developer Overview</h1>
      <p style={{ color: 'var(--text-secondary)', marginTop: 0, marginBottom: 22 }}>
        Real-time store metrics, developer governance, and recent administrative activity.
      </p>

      <div className="stats-grid" style={{ marginBottom: 26 }}>
        {[
          { label: 'Total Customers', value: stats.totalCustomers ?? 0 },
          { label: 'Total Developers', value: stats.totalDevelopers ?? 0 },
          { label: 'Total Books', value: stats.totalBooks ?? 0 },
          { label: 'Total Orders', value: stats.totalOrders ?? 0 },
          { label: 'Pending Orders', value: stats.pendingOrders ?? 0 },
          { label: 'Completed Orders', value: stats.completedOrders ?? 0 },
          { label: 'Total Sales (₹)', value: `₹${Number(stats.totalSales || 0).toFixed(2)}` },
        ].map((card) => (
          <div key={card.label} className="card panel">
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{card.label}</div>
            <div style={{ fontSize: '1.55rem', fontWeight: 700, marginTop: 6 }}>{card.value}</div>
          </div>
        ))}
      </div>

      <div className="card panel">
        <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>Recent Administrative Activities</h2>
        {!overview?.recentActivities?.length ? (
          <p style={{ color: 'var(--text-muted)' }}>No audit entries recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Actor</th>
                  <th>Target</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {overview.recentActivities.map((act) => (
                  <tr key={act.id}>
                    <td><span className="badge badge-admin">{act.actionType}</span></td>
                    <td>{act.actorEmail || act.actorId}</td>
                    <td>{act.targetEmail || act.targetUserId || '—'}</td>
                    <td>{new Date(act.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
