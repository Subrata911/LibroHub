import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/http.js';
import { useToast } from '../../context/ToastContext.jsx';

const ORDER_STATUSES = ['Pending', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled', 'Refunded'];

export function AdminOrdersPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);

  const load = useCallback(() => {
    apiRequest('/admin/orders')
      .then((d) => setOrders(d.orders || []))
      .catch((e) => showToast(e.message, 'error'));
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatusChange = async (orderId, orderStatus) => {
    try {
      await apiRequest(`/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: { orderStatus },
      });
      showToast('Order status updated.', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.85rem', marginBottom: 18 }}>Order &amp; Delivery Management</h1>
      <div className="card table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Order #</th>
              <th>Customer</th>
              <th>Total</th>
              <th>Payment</th>
              <th>Order Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td><strong>{o.orderNumber}</strong></td>
                <td>{o.customerName} ({o.customerEmail})</td>
                <td>₹{Number(o.grandTotal).toFixed(2)}</td>
                <td><span className="badge badge-neutral">{o.paymentStatus}</span></td>
                <td>
                  <select
                    className="form-select"
                    style={{ width: 'auto' }}
                    value={o.orderStatus}
                    onChange={(e) => handleStatusChange(o.id, e.target.value)}
                  >
                    {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
