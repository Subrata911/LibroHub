import { Link } from 'react-router-dom';
import { Star, ShoppingCart, Eye } from 'lucide-react';

export function BookCard({ book, onAddToCart }) {
  const defaultEdition = book.defaultEdition || book.editions?.[0];
  const price = Number(defaultEdition?.price ?? book.minPrice ?? 0);
  const discountPrice = defaultEdition?.discountPrice ? Number(defaultEdition.discountPrice) : null;
  const effectivePrice = discountPrice && discountPrice < price ? discountPrice : price;
  const discountPct = discountPrice && discountPrice < price ? Math.round(((price - discountPrice) / price) * 100) : 0;
  const inStock = (defaultEdition?.availableQty ?? book.totalStock ?? 0) > 0;

  return (
    <article
      className="card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        transition: 'transform 0.16s ease, box-shadow 0.16s ease',
      }}
    >
      <Link
        to={`/books/${book.id}`}
        style={{
          position: 'relative',
          aspectRatio: '3 / 4',
          background: 'var(--bg-subtle)',
          overflow: 'hidden',
        }}
      >
        {book.coverUrl ? (
          <img
            src={book.coverUrl}
            alt={book.title}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 18,
              textAlign: 'center',
              fontFamily: 'var(--font-display)',
              color: 'var(--text-secondary)',
              fontSize: '1.05rem',
            }}
          >
            {book.title}
          </div>
        )}

        {discountPct > 0 && (
          <span
            className="badge badge-danger"
            style={{ position: 'absolute', top: 10, left: 10, background: 'var(--accent-primary)', color: '#fff' }}
          >
            -{discountPct}%
          </span>
        )}
      </Link>

      <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          {book.categoryName || 'General'}
        </div>

        <Link to={`/books/${book.id}`} style={{ fontWeight: 700, fontSize: '1rem', lineHeight: 1.3 }}>
          {book.title}
        </Link>

        <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>by {book.author}</div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem' }}>
          <Star size={14} fill="#f59e0b" color="#f59e0b" />
          <span style={{ fontWeight: 600 }}>{Number(book.avgRating || 0).toFixed(1)}</span>
          <span style={{ color: 'var(--text-muted)' }}>({book.reviewCount || 0})</span>
        </div>

        <div style={{ marginTop: 'auto', paddingTop: 8, display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontWeight: 700, fontSize: '1.1rem' }}>₹{effectivePrice.toFixed(2)}</span>
          {discountPrice && discountPrice < price && (
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textDecoration: 'line-through' }}>
              ₹{price.toFixed(2)}
            </span>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 6 }}>
          <Link to={`/books/${book.id}`} className="btn btn-outline btn-sm">
            <Eye size={14} />
            Details
          </Link>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!inStock || !defaultEdition}
            onClick={() => onAddToCart?.(defaultEdition.id)}
          >
            <ShoppingCart size={14} />
            {inStock ? 'Add' : 'Out'}
          </button>
        </div>
      </div>
    </article>
  );
}
