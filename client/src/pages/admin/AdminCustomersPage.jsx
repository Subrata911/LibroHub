import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/http.js';
import { useToast } from '../../context/ToastContext.jsx';

export function AdminCustomersPage() {
  const { showToast } = useToast();
  const [customers, setCustomers] = useState([]);
  const [query, setQuery] = useState('');

  const load = useCallback(() => {
    apiRequest(`/admin/customers?q=${encodeURIComponent(query)}`)
      .then((d) => setCustomers(d.customers || []))
      .catch((e) => showToast(e.message, 'error'));
  }, [query, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleStatus = async (c) => {
    const next = c.status === 'active' ? 'deactivated' : 'active';
    try {
      await apiRequest(`/admin/customers/${c.id}/status`, { method: 'PATCH', body: { status: next } });
      showToast(`Customer ${next}.`, 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 12 }}>
        <h1 className="heading-display" style={{ fontSize: '1.85rem' }}>Customer Management</h1>
        <input className="form-input" style={{ maxWidth: 280 }} placeholder="Search customers..." value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      <div className="card table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Orders</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.fullName}</strong></td>
                <td>{c.email}</td>
                <td>{c.phone}</td>
                <td>{c.orderCount ?? 0}</td>
                <td><span className={`badge ${c.status === 'active' ? 'badge-success' : 'badge-danger'}`}>{c.status}</span></td>
                <td>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => toggleStatus(c)}>
                    {c.status === 'active' ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
