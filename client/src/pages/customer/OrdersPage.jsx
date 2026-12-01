import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/http.js';
import { useToast } from '../../context/ToastContext.jsx';

export function OrdersPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [trackingOrder, setTrackingOrder] = useState(null);

  const loadOrders = useCallback(() => {
    setLoading(true);
    apiRequest('/orders/my')
      .then((d) => setOrders(d.orders || []))
      .catch((e) => showToast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleCancel = async (orderId) => {
    try {
      await apiRequest(`/orders/${orderId}/cancel`, {
        method: 'POST',
        body: { reason: 'Customer requested cancellation before dispatch' },
      });
      showToast('Order cancelled and stock replenished.', 'success');
      loadOrders();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleTrack = async (orderId) => {
    try {
      const data = await apiRequest(`/shipments/order/${orderId}`);
      setTrackingOrder(data.shipment);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.8rem', marginBottom: 18 }}>My Orders &amp; Tracking</h1>

      {loading ? (
        <div className="empty-state"><div className="spinner" /></div>
      ) : !orders.length ? (
        <div className="card empty-state">
          <h3>No orders placed yet</h3>
          <p>When you place an order, you can track shipments and manage cancellations here.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          {orders.map((order) => (
            <div key={order.id} className="card panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 10 }}>
                <div>
                  <strong>Order #{order.orderNumber}</strong>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                    Placed on {new Date(order.createdAt).toLocaleString()}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className="badge badge-neutral">Order: {order.orderStatus}</span>
                  <span className="badge badge-success">Payment: {order.paymentStatus}</span>
                  <strong>₹{Number(order.grandTotal).toFixed(2)}</strong>
                </div>
              </div>

              <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: 12 }}>
                {order.items?.map((i) => `${i.titleSnapshot} (${i.format}) × ${i.quantity}`).join(', ')}
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => handleTrack(order.id)}>
                  Track Shipment
                </button>
                {['Pending', 'Confirmed', 'Processing'].includes(order.orderStatus) && (
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => handleCancel(order.id)}>
                    Cancel Order
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {trackingOrder && (
        <div className="card panel" style={{ marginTop: 22, borderColor: 'var(--accent-primary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>Shipment Tracking — {trackingOrder.trackingId}</h3>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setTrackingOrder(null)}>Close</button>
          </div>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Carrier: {trackingOrder.courierName} · Status: <strong>{trackingOrder.deliveryStatus}</strong> · ETA: {trackingOrder.eta || 'Pending'}
          </p>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.88rem' }}>
            {(trackingOrder.events || []).map((ev) => (
              <li key={ev.id}>
                <strong>{ev.status}</strong> — {ev.location} ({new Date(ev.eventTime).toLocaleString()})
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
