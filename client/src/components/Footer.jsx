import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';

export function Footer() {
  return (
    <footer
      style={{
        background: 'var(--bg-ink)',
        color: '#e5e7eb',
        marginTop: 64,
        padding: '44px 0 28px',
      }}
    >
      <div
        className="container"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: 32,
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-display)', fontSize: '1.2rem', fontWeight: 700, color: '#fff', marginBottom: 10 }}>
            <BookOpen size={20} color="var(--accent-primary)" />
            LibroHub
          </div>
          <p style={{ fontSize: '0.88rem', color: '#9ca3af', margin: 0 }}>
            Online Book Shop Management System with verified customer shopping, previewable editions, and role-based Developer &amp; Admin governance.
          </p>
        </div>

        <div>
          <h4 style={{ margin: '0 0 10px', color: '#fff', fontSize: '0.95rem' }}>Shop</h4>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 6, fontSize: '0.88rem', color: '#9ca3af' }}>
            <li><Link to="/books">Browse All Books</Link></li>
            <li><Link to="/books?sort=bestselling">Best Sellers</Link></li>
            <li><Link to="/books?sort=newest">Recently Added</Link></li>
            <li><Link to="/cart">Shopping Cart</Link></li>
          </ul>
        </div>

        <div>
          <h4 style={{ margin: '0 0 10px', color: '#fff', fontSize: '0.95rem' }}>Portals</h4>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 6, fontSize: '0.88rem', color: '#9ca3af' }}>
            <li><Link to="/customer">Customer Dashboard</Link></li>
            <li><Link to="/developer">Developer Dashboard</Link></li>
            <li><Link to="/admin">Admin Developer Dashboard</Link></li>
          </ul>
        </div>

        <div>
          <h4 style={{ margin: '0 0 10px', color: '#fff', fontSize: '0.95rem' }}>Support</h4>
          <p style={{ fontSize: '0.86rem', color: '#9ca3af', margin: 0 }}>
            Support: support@librohub.local<br />
            Hours: Mon–Sat, 9:00 AM – 7:00 PM IST
          </p>
        </div>
      </div>

      <div
        className="container"
        style={{
          marginTop: 32,
          paddingTop: 18,
          borderTop: '1px solid rgba(255,255,255,0.1)',
          fontSize: '0.82rem',
          color: '#9ca3af',
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <span>&copy; {new Date().getFullYear()} LibroHub Online Book Shop Management System.</span>
        <span>Secure RBAC · Verified OTP · Transactional Orders</span>
      </div>
    </footer>
  );
}
