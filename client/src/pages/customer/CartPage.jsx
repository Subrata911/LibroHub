import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2, Heart } from 'lucide-react';
import { useCart } from '../../context/CartContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { apiRequest } from '../../api/http.js';

export function CartPage() {
  const { cart, updateItemQuantity, removeItem, refreshCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleMoveToWishlist = async (item) => {
    try {
      await apiRequest('/wishlist/items', {
        method: 'POST',
        body: { bookId: item.bookId, editionId: item.editionId },
      });
      await removeItem(item.id);
      await refreshCart();
      showToast('Moved to wishlist.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="container" style={{ padding: '36px 20px' }}>
      <h1 className="heading-display" style={{ fontSize: '1.9rem', marginBottom: 20 }}>
        Shopping Cart
      </h1>

      {!cart.items?.length ? (
        <div className="card empty-state">
          <h3>Your cart is empty</h3>
          <p>Browse our bookstore catalog to add books to your cart.</p>
          <Link to="/books" className="btn btn-primary">
            Browse Books
          </Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 24, alignItems: 'start' }}>
          <div className="card panel" style={{ display: 'grid', gap: 16 }}>
            {cart.items.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 16,
                  paddingBottom: 16,
                  borderBottom: '1px solid var(--border-color)',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: 220 }}>
                  <Link to={`/books/${item.bookId}`} style={{ fontWeight: 700, fontSize: '1.02rem' }}>
                    {item.title}
                  </Link>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {item.author} · {item.format?.toUpperCase()}
                  </div>
                  <div style={{ marginTop: 4, fontWeight: 600 }}>
                    ₹{Number(item.effectivePrice).toFixed(2)} each
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => updateItemQuantity(item.id, item.quantity - 1).catch((e) => showToast(e.message, 'error'))}
                    aria-label="Decrease quantity"
                  >
                    <Minus size={14} />
                  </button>
                  <span style={{ minWidth: 24, textAlign: 'center', fontWeight: 600 }}>{item.quantity}</span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => updateItemQuantity(item.id, item.quantity + 1).catch((e) => showToast(e.message, 'error'))}
                    aria-label="Increase quantity"
                  >
                    <Plus size={14} />
                  </button>
                </div>

                <div style={{ fontWeight: 700, minWidth: 90, textAlign: 'right' }}>
                  ₹{(Number(item.effectivePrice) * item.quantity).toFixed(2)}
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => handleMoveToWishlist(item)} title="Move to wishlist">
                    <Heart size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => removeItem(item.id).catch((e) => showToast(e.message, 'error'))}
                    title="Remove"
                  >
                    <Trash2 size={14} color="var(--danger)" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <aside className="card panel">
            <h2 style={{ margin: '0 0 16px', fontSize: '1.2rem' }}>Order Summary</h2>
            <div style={{ display: 'grid', gap: 10, fontSize: '0.94rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Subtotal</span>
                <span>₹{Number(cart.summary.subtotal).toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--success)' }}>
                <span>Discount</span>
                <span>-₹{Number(cart.summary.discountTotal).toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Estimated Tax</span>
                <span>₹{Number(cart.summary.taxTotal).toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Delivery</span>
                <span>{Number(cart.summary.shippingFee) === 0 ? 'Free' : `₹${Number(cart.summary.shippingFee).toFixed(2)}`}</span>
              </div>
              <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', width: '100%' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '1.12rem' }}>
                <span>Total</span>
                <span>₹{Number(cart.summary.grandTotal).toFixed(2)}</span>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: 18 }}
              onClick={() => navigate('/checkout')}
            >
              Proceed to Checkout
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
