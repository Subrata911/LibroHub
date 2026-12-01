import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { apiRequest } from '../../api/http.js';
import { BookCard } from '../../components/BookCard.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export function HomePage() {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { showToast } = useToast();
  const [homeData, setHomeData] = useState({
    featured: [],
    trending: [],
    newest: [],
    bestselling: [],
    categories: [],
    offers: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/books/home')
      .then((data) => setHomeData(data))
      .catch((err) => setError(err.message || 'Unable to load bookstore catalog'))
      .finally(() => setLoading(false));
  }, []);

  const handleAddToCart = async (editionId) => {
    if (!user) {
      showToast('Please sign in to add books to your cart.', 'info');
      return;
    }
    try {
      await addToCart(editionId, 1);
      showToast('Added to cart!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div>
      {/* Hero Banner */}
      <section
        style={{
          background: 'linear-gradient(135deg, #171923 0%, #2a2438 65%, #3d281e 100%)',
          color: '#fff',
          padding: '56px 0',
        }}
      >
        <div
          className="container"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: 32,
            alignItems: 'center',
          }}
        >
          <div>
            <span className="badge" style={{ background: 'rgba(194,109,45,0.22)', color: '#fbbf24', marginBottom: 14 }}>
              <Sparkles size={14} /> Curated Editions · Verified Previews
            </span>
            <h1 className="heading-display" style={{ fontSize: 'clamp(2rem, 4vw, 3rem)', lineHeight: 1.12, marginBottom: 14 }}>
              Discover Books Worth Keeping on Every Shelf.
            </h1>
            <p style={{ color: '#d1d5db', fontSize: '1.02rem', maxWidth: 540, marginBottom: 24 }}>
              Explore Paperbacks, Hardcovers, and E-Books with publisher-approved page previews, real-time inventory, and fast delivery tracking.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link to="/books" className="btn btn-primary">
                Explore Catalog <ArrowRight size={17} />
              </Link>
              {!user && (
                <Link to="/register" className="btn btn-outline" style={{ background: 'rgba(255,255,255,0.08)', color: '#fff', borderColor: 'rgba(255,255,255,0.25)' }}>
                  Create Free Account
                </Link>
              )}
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 14,
            }}
          >
            <div className="card" style={{ background: 'rgba(255,255,255,0.07)', borderColor: 'rgba(255,255,255,0.12)', padding: 18, color: '#fff' }}>
              <BookOpen size={22} color="#fbbf24" />
              <h3 style={{ margin: '10px 0 4px', fontSize: '1rem' }}>Approved Previews</h3>
              <p style={{ margin: 0, fontSize: '0.84rem', color: '#cbd5e1' }}>Inspect covers, table of contents, and sample pages before buying.</p>
            </div>
            <div className="card" style={{ background: 'rgba(255,255,255,0.07)', borderColor: 'rgba(255,255,255,0.12)', padding: 18, color: '#fff' }}>
              <Truck size={22} color="#34d399" />
              <h3 style={{ margin: '10px 0 4px', fontSize: '1rem' }}>Live Shipment Tracking</h3>
              <p style={{ margin: 0, fontSize: '0.84rem', color: '#cbd5e1' }}>Track dispatch milestones, courier IDs, and ETA in real time.</p>
            </div>
            <div className="card" style={{ background: 'rgba(255,255,255,0.07)', borderColor: 'rgba(255,255,255,0.12)', padding: 18, color: '#fff', gridColumn: '1 / -1' }}>
              <ShieldCheck size={22} color="#60a5fa" />
              <h3 style={{ margin: '10px 0 4px', fontSize: '1rem' }}>Role-Governed Bookstore Architecture</h3>
              <p style={{ margin: 0, fontSize: '0.84rem', color: '#cbd5e1' }}>Dedicated Customer, Developer, and Admin Developer dashboards backed by server-side RBAC and audit logging.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Strip */}
      {homeData.categories?.length > 0 && (
        <section className="container" style={{ marginTop: 32 }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {homeData.categories.map((cat) => (
              <Link key={cat.id} to={`/books?category=${cat.id}`} className="btn btn-outline btn-sm" style={{ borderRadius: 'var(--radius-pill)' }}>
                {cat.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {loading ? (
        <div className="container empty-state">
          <div className="spinner" />
          <p>Loading bookstore shelves...</p>
        </div>
      ) : error ? (
        <div className="container empty-state">
          <p style={{ color: 'var(--danger)' }}>{error}</p>
        </div>
      ) : (
        <>
          <BookShelf title="Featured Books" subtitle="Hand-picked selections from our editorial catalog" books={homeData.featured} onAddToCart={handleAddToCart} link="/books?featured=true" />
          <BookShelf title="Trending Now" subtitle="Most viewed and top-rated by readers" books={homeData.trending} onAddToCart={handleAddToCart} link="/books?sort=rating" />
          <BookShelf title="Best Sellers" subtitle="Popular editions flying off the shelves" books={homeData.bestselling} onAddToCart={handleAddToCart} link="/books?sort=bestselling" />
          <BookShelf title="Recently Added" subtitle="Fresh arrivals across all categories" books={homeData.newest} onAddToCart={handleAddToCart} link="/books?sort=newest" />
          {homeData.offers?.length > 0 && (
            <BookShelf title="Special Offers" subtitle="Limited-time edition discounts" books={homeData.offers} onAddToCart={handleAddToCart} link="/books?onSale=true" />
          )}
        </>
      )}
    </div>
  );
}

function BookShelf({ title, subtitle, books, onAddToCart, link }) {
  if (!books?.length) return null;
  return (
    <section className="container" style={{ marginTop: 42 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 18, gap: 12 }}>
        <div>
          <h2 className="heading-display" style={{ fontSize: '1.55rem' }}>{title}</h2>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>{subtitle}</p>
        </div>
        <Link to={link} className="btn btn-outline btn-sm">
          View all <ArrowRight size={14} />
        </Link>
      </div>
      <div className="book-grid">
        {books.map((book) => (
          <BookCard key={book.id} book={book} onAddToCart={onAddToCart} />
        ))}
      </div>
    </section>
  );
}
