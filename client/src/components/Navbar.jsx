import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, Heart, Search, ShoppingCart, User, ShieldCheck, Code2, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';

export function Navbar() {
  const { user, logout } = useAuth();
  const { cart, wishlistCount } = useCart();
  const [query, setQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleSearch = (e) => {
    e.preventDefault();
    navigate(query.trim() ? `/books?q=${encodeURIComponent(query.trim())}` : '/books');
    setMobileOpen(false);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        background: 'rgba(255,255,255,0.95)',
        backdropFilter: 'blur(10px)',
        borderBottom: '1px solid var(--border-color)',
      }}
    >
      <div
        className="container"
        style={{
          height: 68,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <Link
          to="/"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: '1.25rem',
            whiteSpace: 'nowrap',
          }}
        >
          <span
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              background: 'var(--accent-primary)',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BookOpen size={19} />
          </span>
          LibroHub
        </Link>

        <form
          onSubmit={handleSearch}
          style={{
            flex: 1,
            maxWidth: 460,
            display: 'flex',
            alignItems: 'center',
            background: 'var(--bg-subtle)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-pill)',
            padding: '4px 6px 4px 14px',
          }}
        >
          <Search size={17} color="var(--text-muted)" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, author, ISBN, or keyword..."
            aria-label="Search books"
            style={{
              flex: 1,
              border: 'none',
              background: 'transparent',
              padding: '6px 10px',
              outline: 'none',
              fontSize: '0.9rem',
            }}
          />
          <button type="submit" className="btn btn-primary btn-sm" style={{ borderRadius: 'var(--radius-pill)' }}>
            Search
          </button>
        </form>

        <nav style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Link to="/books" className="btn btn-outline btn-sm">
            Catalog
          </Link>

          {user && (
            <>
              <Link to="/customer/wishlist" className="btn btn-outline btn-sm" title="Wishlist" aria-label="Wishlist">
                <Heart size={16} />
                <span>{wishlistCount}</span>
              </Link>
              <Link to="/cart" className="btn btn-outline btn-sm" title="Shopping Cart" aria-label="Shopping Cart">
                <ShoppingCart size={16} />
                <span>{cart.summary?.itemCount || 0}</span>
              </Link>
            </>
          )}

          {!user ? (
            <>
              <Link to="/login" className="btn btn-outline btn-sm">
                Login
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Register
              </Link>
            </>
          ) : (
            <>
              {user.role === 'admin_developer' && (
                <Link to="/admin" className="btn btn-sm" style={{ background: 'var(--accent-admin-soft)', color: 'var(--accent-admin)' }}>
                  <ShieldCheck size={16} />
                  Admin
                </Link>
              )}
              {(user.role === 'developer' || user.role === 'admin_developer') && (
                <Link to="/developer" className="btn btn-sm" style={{ background: 'var(--accent-dev-soft)', color: 'var(--accent-dev)' }}>
                  <Code2 size={16} />
                  Developer
                </Link>
              )}
              <Link to="/customer" className="btn btn-outline btn-sm">
                <User size={16} />
                {user.fullName?.split(' ')[0]}
              </Link>
              <button type="button" onClick={handleLogout} className="btn btn-outline btn-sm" title="Logout" aria-label="Logout">
                <LogOut size={16} />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="btn btn-outline btn-sm"
            aria-label="Toggle menu"
            style={{ display: 'none' }}
          >
            {mobileOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </nav>
      </div>
    </header>
  );
}
