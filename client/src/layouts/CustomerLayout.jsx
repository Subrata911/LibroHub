import { NavLink, Outlet } from 'react-router-dom';
import { Heart, MapPin, Package, ShoppingCart, User } from 'lucide-react';
import { Navbar } from '../components/Navbar.jsx';

export function CustomerLayout() {
  return (
    <div>
      <Navbar />
      <div className="dashboard-shell">
        <aside className="dashboard-sidebar" aria-label="Customer Navigation">
          <div style={{ padding: '6px 14px 12px', fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
            Customer Account
          </div>
          <NavLink to="/customer" end className="sidebar-link">
            <User size={17} /> Overview &amp; Profile
          </NavLink>
          <NavLink to="/customer/orders" className="sidebar-link">
            <Package size={17} /> My Orders &amp; Tracking
          </NavLink>
          <NavLink to="/customer/wishlist" className="sidebar-link">
            <Heart size={17} /> Saved Wishlist
          </NavLink>
          <NavLink to="/customer/addresses" className="sidebar-link">
            <MapPin size={17} /> Delivery Addresses
          </NavLink>
          <NavLink to="/cart" className="sidebar-link">
            <ShoppingCart size={17} /> Shopping Cart
          </NavLink>
        </aside>
        <main className="dashboard-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
