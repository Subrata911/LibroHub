import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { BookOpen, Heart, ShoppingCart, Star, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../../api/http.js';
import { BookPreviewModal } from '../../components/BookPreviewModal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export function BookDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { addToCart, refreshCart } = useCart();
  const { showToast } = useToast();

  const [book, setBook] = useState(null);
  const [selectedEdition, setSelectedEdition] = useState(null);
  const [activePhotoUrl, setActivePhotoUrl] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [showPreview, setShowPreview] = useState(false);
  const [loading, setLoading] = useState(true);

  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadBook = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest(`/books/${id}`);
      setBook(data.book);
      setActivePhotoUrl(data.book?.coverUrl || data.book?.photos?.[0]?.imageUrl || '');
      if (data.book?.editions?.length) {
        setSelectedEdition((prev) => prev || data.book.editions[0]);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadBook();
  }, [loadBook]);

  const handleAddToCart = async () => {
    if (!user) return showToast('Please sign in to add items to cart.', 'info');
    try {
      await addToCart(selectedEdition.id, quantity);
      showToast('Added to shopping cart!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddToWishlist = async () => {
    if (!user) return showToast('Please sign in to save to wishlist.', 'info');
    try {
      await apiRequest('/wishlist/items', {
        method: 'POST',
        body: { bookId: book.id, editionId: selectedEdition?.id },
      });
      await refreshCart();
      showToast('Saved to wishlist!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      await apiRequest(`/books/${book.id}/reviews`, {
        method: 'POST',
        body: reviewForm,
      });
      showToast('Review submitted!', 'success');
      setReviewForm({ rating: 5, comment: '' });
      await loadBook();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="container empty-state">
        <div className="spinner" />
        <p>Loading book details...</p>
      </div>
    );
  }

  if (!book) {
    return (
      <div className="container empty-state">
        <h2>Book not found</h2>
      </div>
    );
  }

  const price = Number(selectedEdition?.price || 0);
  const discountPrice = selectedEdition?.discountPrice ? Number(selectedEdition.discountPrice) : null;
  const effectivePrice = discountPrice && discountPrice < price ? discountPrice : price;
  const stock = selectedEdition?.availableQty ?? 0;

  return (
    <div className="container" style={{ padding: '36px 20px' }}>
      <div
        className="card panel"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
          gap: 32,
        }}
      >
        <div>
          <div style={{ aspectRatio: '3 / 4', background: 'var(--bg-subtle)', borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border-color)' }}>
            {activePhotoUrl || book.coverUrl ? (
              <img src={activePhotoUrl || book.coverUrl} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, fontFamily: 'var(--font-display)', fontSize: '1.4rem', textAlign: 'center' }}>
                {book.title}
              </div>
            )}
          </div>

          {((book.coverUrl ? 1 : 0) + (book.photos?.length || 0)) > 1 && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              {[...(book.coverUrl ? [{ id: 'cover', imageUrl: book.coverUrl }] : []), ...(book.photos || [])].map((photo) => {
                const selected = (activePhotoUrl || book.coverUrl) === photo.imageUrl;
                return (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setActivePhotoUrl(photo.imageUrl)}
                    style={{
                      padding: 0,
                      border: `2px solid ${selected ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                      borderRadius: 8,
                      overflow: 'hidden',
                      width: 54,
                      height: 70,
                      cursor: 'pointer',
                      background: 'var(--bg-subtle)',
                    }}
                  >
                    <img src={photo.imageUrl} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            className="btn btn-secondary"
            style={{ width: '100%', marginTop: 14 }}
            onClick={() => setShowPreview(true)}
          >
            <BookOpen size={17} />
            Preview Book Pages ({book.previews?.length || 0})
          </button>
        </div>

        <div>
          <div style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--accent-primary)', fontWeight: 700 }}>
            {book.categoryName}
          </div>
          <h1 className="heading-display" style={{ fontSize: '2.1rem', marginTop: 6, marginBottom: 6 }}>
            {book.title}
          </h1>
          <p style={{ margin: '0 0 14px', fontSize: '1.05rem', color: 'var(--text-secondary)' }}>
            by <strong>{book.author}</strong> · Published by {book.publisher}
          </p>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
            <span className="badge badge-warning">
              <Star size={14} fill="#d97706" color="#d97706" />
              {Number(book.avgRating || 0).toFixed(1)} ({book.reviewCount || 0} reviews)
            </span>
            <span className={`badge ${stock > 0 ? 'badge-success' : 'badge-danger'}`}>
              {stock > 0 ? `In Stock (${stock} available)` : 'Out of Stock'}
            </span>
          </div>

          {/* Edition Selector */}
          <div style={{ marginBottom: 18 }}>
            <div className="form-label" style={{ marginBottom: 8 }}>Select Edition</div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {(book.editions || []).map((ed) => {
                const active = selectedEdition?.id === ed.id;
                return (
                  <button
                    key={ed.id}
                    type="button"
                    onClick={() => {
                      setSelectedEdition(ed);
                      setQuantity(1);
                    }}
                    className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline'}`}
                  >
                    {ed.format.toUpperCase()} — ₹{Number(ed.discountPrice || ed.price).toFixed(2)}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 20 }}>
            <span style={{ fontSize: '2rem', fontWeight: 700 }}>₹{effectivePrice.toFixed(2)}</span>
            {discountPrice && discountPrice < price && (
              <span style={{ fontSize: '1.1rem', color: 'var(--text-muted)', textDecoration: 'line-through' }}>
                ₹{price.toFixed(2)}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 24 }}>
            <input
              type="number"
              className="form-input"
              style={{ width: 90 }}
              min={1}
              max={Math.min(stock || 1, selectedEdition?.maxPerOrder || 10)}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
              aria-label="Quantity"
            />
            <button
              type="button"
              className="btn btn-primary"
              disabled={stock <= 0}
              onClick={handleAddToCart}
            >
              <ShoppingCart size={17} />
              Add to Cart
            </button>
            <button type="button" className="btn btn-outline" onClick={handleAddToWishlist}>
              <Heart size={17} />
              Save to Wishlist
            </button>
          </div>

          <p style={{ color: 'var(--text-primary)', lineHeight: 1.7 }}>{book.description}</p>

          <div
            style={{
              marginTop: 22,
              paddingTop: 18,
              borderTop: '1px solid var(--border-color)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 12,
              fontSize: '0.88rem',
            }}
          >
            <div><strong>Format:</strong> {selectedEdition?.format?.toUpperCase() || 'N/A'}</div>
            <div><strong>Language:</strong> {book.language}</div>
            <div><strong>Pages:</strong> {book.pages || 'N/A'}</div>
            <div><strong>Published:</strong> {book.publicationDate ? String(book.publicationDate).slice(0, 10) : 'N/A'}</div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="card panel" style={{ marginTop: 28 }}>
        <h2 className="heading-display" style={{ fontSize: '1.5rem', marginBottom: 16 }}>
          Verified Reader Reviews
        </h2>

        {user && (
          <form onSubmit={handleReviewSubmit} style={{ marginBottom: 24, paddingBottom: 20, borderBottom: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 10 }}>
              <label className="form-label" style={{ margin: 0 }}>Your Rating:</label>
              <select
                className="form-select"
                style={{ width: 130 }}
                value={reviewForm.rating}
                onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
              >
                <option value={5}>5 Stars</option>
                <option value={4}>4 Stars</option>
                <option value={3}>3 Stars</option>
                <option value={2}>2 Stars</option>
                <option value={1}>1 Star</option>
              </select>
            </div>
            <div className="form-group">
              <textarea
                className="form-textarea"
                rows={3}
                required
                placeholder="Share your review (verified buyers only)..."
                value={reviewForm.comment}
                onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={submittingReview}>
              {submittingReview ? 'Submitting...' : 'Submit Review'}
            </button>
          </form>
        )}

        {!book.reviews?.length ? (
          <p style={{ color: 'var(--text-muted)' }}>No reviews yet for this title.</p>
        ) : (
          <div style={{ display: 'grid', gap: 14 }}>
            {book.reviews.map((rev) => (
              <div key={rev.id} style={{ padding: 14, background: 'var(--bg-subtle)', borderRadius: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong>{rev.reviewerName}</strong>
                    <span className="badge badge-success">
                      <CheckCircle2 size={12} /> Verified Buyer
                    </span>
                  </div>
                  <span style={{ fontWeight: 700 }}>{rev.rating} ★</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.92rem' }}>{rev.comment}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {showPreview && (
        <BookPreviewModal
          bookTitle={book.title}
          previews={book.previews || []}
          onClose={() => setShowPreview(false)}
        />
      )}
    </div>
  );
}
