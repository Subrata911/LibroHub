import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/http.js';
import { useCart } from '../../context/CartContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export function WishlistPage() {
  const { refreshCart } = useCart();
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadWishlist = useCallback(() => {
    setLoading(true);
    apiRequest('/wishlist')
      .then((d) => setItems(d.items || []))
      .catch((e) => showToast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist]);

  const handleMoveToCart = async (itemId) => {
    try {
      await apiRequest(`/wishlist/items/${itemId}/move-to-cart`, { method: 'POST' });
      await refreshCart();
      loadWishlist();
      showToast('Moved to cart!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRemove = async (itemId) => {
    try {
      await apiRequest(`/wishlist/items/${itemId}`, { method: 'DELETE' });
      await refreshCart();
      loadWishlist();
      showToast('Removed from wishlist.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.8rem', marginBottom: 18 }}>Saved Reading Wishlist</h1>
      {loading ? (
        <div className="empty-state"><div className="spinner" /></div>
      ) : !items.length ? (
        <div className="card empty-state">
          <h3>Your wishlist is empty</h3>
          <Link to="/books" className="btn btn-primary">Explore Books</Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          {items.map((item) => (
            <div key={item.id} className="card panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <Link to={`/books/${item.bookId}`} style={{ fontWeight: 700, fontSize: '1.05rem' }}>{item.title}</Link>
                <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>by {item.author}</div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {item.editionId && (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => handleMoveToCart(item.id)}>
                    Move to Cart
                  </button>
                )}
                <button type="button" className="btn btn-outline btn-sm" onClick={() => handleRemove(item.id)}>
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
