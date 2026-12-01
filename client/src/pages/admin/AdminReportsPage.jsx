import { useEffect, useState } from 'react';
import { apiRequest } from '../../api/http.js';
import { useToast } from '../../context/ToastContext.jsx';

export function AdminReportsPage() {
  const { showToast } = useToast();
  const [reports, setReports] = useState(null);
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    Promise.all([apiRequest('/admin/reports'), apiRequest('/admin/audit-logs')])
      .then(([r, l]) => {
        setReports(r);
        setLogs(l.logs || []);
      })
      .catch((e) => showToast(e.message, 'error'));
  }, [showToast]);

  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.85rem', marginBottom: 18 }}>Sales Reports &amp; Audit Logs</h1>

      <div className="stats-grid" style={{ marginBottom: 24 }}>
        <div className="card panel">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Daily Sales (Today)</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: 6 }}>₹{Number(reports?.dailySales || 0).toFixed(2)}</div>
        </div>
        <div className="card panel">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Monthly Sales (This Month)</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: 6 }}>₹{Number(reports?.monthlySales || 0).toFixed(2)}</div>
        </div>
        <div className="card panel">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Total Revenue</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: 6 }}>₹{Number(reports?.totalRevenue || 0).toFixed(2)}</div>
        </div>
      </div>

      <div className="card panel" style={{ marginBottom: 24 }}>
        <h2 style={{ margin: '0 0 12px', fontSize: '1.15rem' }}>Best-Selling Books</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Author</th>
                <th>Units Sold</th>
                <th>Revenue (₹)</th>
              </tr>
            </thead>
            <tbody>
              {(reports?.bestSellingBooks || []).map((b) => (
                <tr key={b.id}>
                  <td><strong>{b.title}</strong></td>
                  <td>{b.author}</td>
                  <td>{b.unitsSold}</td>
                  <td>₹{Number(b.revenue || 0).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card panel">
        <h2 style={{ margin: '0 0 12px', fontSize: '1.15rem' }}>Immutable Admin Audit Trail</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Action</th>
                <th>Actor</th>
                <th>Target</th>
                <th>IP</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td><span className="badge badge-admin">{log.actionType}</span></td>
                  <td>{log.actorEmail || log.actorId}</td>
                  <td>{log.targetEmail || log.targetUserId || '—'}</td>
                  <td>{log.ipAddress || '—'}</td>
                  <td>{new Date(log.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
