import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import { apiRequest } from '../../api/http.js';
import { BookCard } from '../../components/BookCard.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { showToast } = useToast();

  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    q: searchParams.get('q') || '',
    category: searchParams.get('category') || '',
    publisher: searchParams.get('publisher') || '',
    minPrice: searchParams.get('minPrice') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    minRating: searchParams.get('minRating') || '',
    sort: searchParams.get('sort') || 'newest',
    page: Number(searchParams.get('page') || 1),
  });

  useEffect(() => {
    apiRequest('/books/categories')
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const qParam = searchParams.get('q') || '';
    const catParam = searchParams.get('category') || '';
    const sortParam = searchParams.get('sort') || 'newest';
    setFilters((prev) => ({ ...prev, q: qParam, category: catParam, sort: sortParam }));
  }, [searchParams]);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== '' && v !== null && v !== undefined) params.set(k, String(v));
    });

    apiRequest(`/books?${params.toString()}`)
      .then((data) => {
        setBooks(data.books || []);
        setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
      })
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [filters, showToast]);

  const applyFilter = (key, value) => {
    const next = { ...filters, [key]: value, page: 1 };
    setFilters(next);
    const sp = new URLSearchParams();
    Object.entries(next).forEach(([k, v]) => {
      if (v) sp.set(k, String(v));
    });
    setSearchParams(sp);
  };

  const handleAddToCart = async (editionId) => {
    if (!user) {
      showToast('Sign in to add books to your cart.', 'info');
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
    <div className="container" style={{ padding: '32px 20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 22 }}>
        <div>
          <h1 className="heading-display" style={{ fontSize: '1.9rem' }}>Book Catalog</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            {pagination.total} {pagination.total === 1 ? 'title' : 'titles'} matching your filters
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <label htmlFor="catalog-sort" style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>Sort by:</label>
          <select
            id="catalog-sort"
            className="form-select"
            style={{ width: 'auto' }}
            value={filters.sort}
            onChange={(e) => applyFilter('sort', e.target.value)}
          >
            <option value="newest">Recently Added</option>
            <option value="bestselling">Best Selling</option>
            <option value="rating">Highest Rated</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 24, alignItems: 'start' }}>
        <aside className="card panel" style={{ position: 'sticky', top: 84 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, marginBottom: 16 }}>
            <SlidersHorizontal size={17} /> Filters
          </div>

          <div className="form-group">
            <label className="form-label">Search Keyword</label>
            <input
              className="form-input"
              placeholder="Title, author, ISBN..."
              value={filters.q}
              onChange={(e) => applyFilter('q', e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Category</label>
            <select
              className="form-select"
              value={filters.category}
              onChange={(e) => applyFilter('category', e.target.value)}
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Publication / Publisher</label>
            <input
              className="form-input"
              placeholder="e.g. O'Reilly, Penguin"
              value={filters.publisher}
              onChange={(e) => applyFilter('publisher', e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div className="form-group">
              <label className="form-label">Min ₹</label>
              <input
                type="number"
                className="form-input"
                min={0}
                value={filters.minPrice}
                onChange={(e) => applyFilter('minPrice', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Max ₹</label>
              <input
                type="number"
                className="form-input"
                min={0}
                value={filters.maxPrice}
                onChange={(e) => applyFilter('maxPrice', e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Minimum Rating</label>
            <select
              className="form-select"
              value={filters.minRating}
              onChange={(e) => applyFilter('minRating', e.target.value)}
            >
              <option value="">Any Rating</option>
              <option value="4">4★ &amp; above</option>
              <option value="3">3★ &amp; above</option>
              <option value="2">2★ &amp; above</option>
            </select>
          </div>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ width: '100%' }}
            onClick={() => {
              const clean = { q: '', category: '', publisher: '', minPrice: '', maxPrice: '', minRating: '', sort: 'newest', page: 1 };
              setFilters(clean);
              setSearchParams({});
            }}
          >
            Reset Filters
          </button>
        </aside>

        <div>
          {loading ? (
            <div className="empty-state">
              <div className="spinner" />
              <p>Searching catalog...</p>
            </div>
          ) : books.length === 0 ? (
            <div className="card empty-state">
              <h3>No books matched your search</h3>
              <p>Try clearing some filters or searching with another keyword.</p>
            </div>
          ) : (
            <>
              <div className="book-grid">
                {books.map((b) => (
                  <BookCard key={b.id} book={b} onAddToCart={handleAddToCart} />
                ))}
              </div>

              {pagination.totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 28 }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={pagination.page <= 1}
                    onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
                  >
                    Previous
                  </button>
                  <span style={{ alignSelf: 'center', fontSize: '0.9rem' }}>
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
