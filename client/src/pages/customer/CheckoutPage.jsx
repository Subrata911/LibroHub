import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/http.js';
import { useCart } from '../../context/CartContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export function CheckoutPage() {
  const { cart, refreshCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [newAddress, setNewAddress] = useState({
    recipientName: '',
    phone: '',
    line1: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    apiRequest('/users/addresses')
      .then((d) => {
        setAddresses(d.addresses || []);
        const def = d.addresses?.find((a) => a.isDefault) || d.addresses?.[0];
        if (def) setSelectedAddressId(String(def.id));
        else setShowAddAddress(true);
      })
      .catch(() => {});
  }, []);

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    try {
      const data = await apiRequest('/users/addresses', { method: 'POST', body: { ...newAddress, isDefault: true } });
      setAddresses((prev) => [data.address, ...prev]);
      setSelectedAddressId(String(data.address.id));
      setShowAddAddress(false);
      showToast('Delivery address saved.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handlePlaceOrder = async () => {
    if (!selectedAddressId) {
      showToast('Please select or add a delivery address.', 'error');
      return;
    }
    setPlacing(true);
    try {
      const orderRes = await apiRequest('/orders', {
        method: 'POST',
        body: { addressId: Number(selectedAddressId), paymentMethod },
      });

      if (paymentMethod !== 'cod') {
        const payInit = await apiRequest('/payments/initiate', {
          method: 'POST',
          body: { orderId: orderRes.order.id, method: paymentMethod },
        });
        showToast(
          `Order ${orderRes.order.orderNumber} created. Payment gateway reference: ${payInit.gatewayOrderId}.`,
          'info'
        );
      } else {
        showToast(`Order ${orderRes.order.orderNumber} placed successfully!`, 'success');
      }

      await refreshCart();
      navigate('/customer/orders');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="container" style={{ padding: '36px 20px' }}>
      <h1 className="heading-display" style={{ fontSize: '1.9rem', marginBottom: 20 }}>Checkout</h1>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 24, alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 20 }}>
          <div className="card panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: '1.15rem' }}>1. Delivery Address</h2>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowAddAddress((v) => !v)}>
                {showAddAddress ? 'Cancel' : '+ New Address'}
              </button>
            </div>

            {showAddAddress && (
              <form onSubmit={handleSaveAddress} style={{ marginBottom: 16, padding: 14, background: 'var(--bg-subtle)', borderRadius: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <input className="form-input" required placeholder="Recipient Name" value={newAddress.recipientName} onChange={(e) => setNewAddress({ ...newAddress, recipientName: e.target.value })} />
                  <input className="form-input" required placeholder="Phone" value={newAddress.phone} onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })} />
                  <input className="form-input" required placeholder="Street Address" style={{ gridColumn: '1 / -1' }} value={newAddress.line1} onChange={(e) => setNewAddress({ ...newAddress, line1: e.target.value })} />
                  <input className="form-input" required placeholder="City" value={newAddress.city} onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })} />
                  <input className="form-input" required placeholder="State" value={newAddress.state} onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })} />
                  <input className="form-input" required placeholder="Postal Code" value={newAddress.postalCode} onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-primary btn-sm" style={{ marginTop: 10 }}>Save Address</button>
              </form>
            )}

            <div style={{ display: 'grid', gap: 10 }}>
              {addresses.map((addr) => (
                <label
                  key={addr.id}
                  style={{
                    border: `2px solid ${selectedAddressId === String(addr.id) ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                    borderRadius: 10,
                    padding: 12,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="radio"
                    name="address"
                    value={addr.id}
                    checked={selectedAddressId === String(addr.id)}
                    onChange={(e) => setSelectedAddressId(e.target.value)}
                  />{' '}
                  <strong>{addr.recipientName}</strong> ({addr.phone})
                  <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginLeft: 20 }}>
                    {addr.line1}, {addr.city}, {addr.state} - {addr.postalCode}
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="card panel">
            <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>2. Payment Method</h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 0 }}>
              Card and UPI details are tokenized by the payment gateway. Raw card numbers and CVVs are never stored.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
              {[
                { id: 'upi', label: 'UPI (Razorpay)' },
                { id: 'card', label: 'Credit / Debit Card' },
                { id: 'netbanking', label: 'Net Banking' },
                { id: 'cod', label: 'Cash on Delivery' },
              ].map((m) => (
                <label
                  key={m.id}
                  style={{
                    border: `2px solid ${paymentMethod === m.id ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                    borderRadius: 10,
                    padding: 12,
                    cursor: 'pointer',
                  }}
                >
                  <input type="radio" name="payMethod" value={m.id} checked={paymentMethod === m.id} onChange={(e) => setPaymentMethod(e.target.value)} />{' '}
                  <strong>{m.label}</strong>
                </label>
              ))}
            </div>
          </div>
        </div>

        <aside className="card panel">
          <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>Order Summary</h2>
          <div style={{ display: 'grid', gap: 8, fontSize: '0.9rem', marginBottom: 14 }}>
            {cart.items?.map((i) => (
              <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>{i.title} × {i.quantity}</span>
                <span>₹{(Number(i.effectivePrice) * i.quantity).toFixed(2)}</span>
              </div>
            ))}
          </div>
          <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '1.15rem', marginTop: 12 }}>
            <span>Grand Total</span>
            <span>₹{Number(cart.summary?.grandTotal || 0).toFixed(2)}</span>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: 18 }}
            disabled={placing || !cart.items?.length}
            onClick={handlePlaceOrder}
          >
            {placing ? 'Placing Order...' : 'Confirm & Place Order'}
          </button>
        </aside>
      </div>
    </div>
  );
}
