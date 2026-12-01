import { useEffect, useState } from 'react';
import { apiRequest } from '../../api/http.js';
import { useToast } from '../../context/ToastContext.jsx';

export function AddressesPage() {
  const { showToast } = useToast();
  const [addresses, setAddresses] = useState([]);
  const [form, setForm] = useState({
    recipientName: '',
    phone: '',
    line1: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
    isDefault: false,
  });

  const load = () => {
    apiRequest('/users/addresses')
      .then((d) => setAddresses(d.addresses || []))
      .catch((e) => showToast(e.message, 'error'));
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/users/addresses', { method: 'POST', body: form });
      setForm({ recipientName: '', phone: '', line1: '', city: '', state: '', postalCode: '', country: 'India', isDefault: false });
      showToast('Address added!', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/users/addresses/${id}`, { method: 'DELETE' });
      showToast('Address removed.', 'info');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.8rem', marginBottom: 18 }}>Delivery Addresses</h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 22 }}>
        <div className="card panel">
          <h3 style={{ marginTop: 0 }}>Add New Address</h3>
          <form onSubmit={handleAdd}>
            <div className="form-group">
              <label className="form-label">Recipient Name</label>
              <input className="form-input" required value={form.recipientName} onChange={(e) => setForm({ ...form, recipientName: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Phone</label>
              <input className="form-input" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Street / House / Landmark</label>
              <input className="form-input" required value={form.line1} onChange={(e) => setForm({ ...form, line1: e.target.value })} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <input className="form-input" required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              <input className="form-input" required placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginTop: 12 }}>
              <input className="form-input" required placeholder="Postal Code" value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} />
            </div>
            <button type="submit" className="btn btn-primary">Save Address</button>
          </form>
        </div>

        <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
          {addresses.map((a) => (
            <div key={a.id} className="card panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>{a.recipientName}</strong>
                {a.isDefault ? <span className="badge badge-success">Default</span> : null}
              </div>
              <p style={{ margin: '6px 0', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                {a.line1}, {a.city}, {a.state} - {a.postalCode} ({a.country})<br />
                Phone: {a.phone}
              </p>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDelete(a.id)}>
                Delete
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
