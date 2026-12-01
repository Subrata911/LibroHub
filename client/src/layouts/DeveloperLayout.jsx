import { NavLink, Outlet } from 'react-router-dom';
import { BookPlus, CheckSquare, Code2, Package, ShoppingBag, User } from 'lucide-react';
import { Navbar } from '../components/Navbar.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function DeveloperLayout() {
  const { hasPermission } = useAuth();

  return (
    <div>
      <Navbar />
      <div className="dashboard-shell">
        <aside className="dashboard-sidebar" aria-label="Developer Navigation">
          <div style={{ padding: '6px 14px 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="badge badge-dev">
              <Code2 size={14} /> Developer Portal
            </span>
          </div>
          <NavLink to="/developer" end className="sidebar-link">
            <Code2 size={17} /> Dashboard &amp; Permissions
          </NavLink>
          <NavLink to="/developer/profile" className="sidebar-link">
            <User size={17} /> Developer Profile
          </NavLink>
          <NavLink to="/developer/tasks" className="sidebar-link">
            <CheckSquare size={17} /> Assigned Tasks
          </NavLink>
          {hasPermission('books:manage') && (
            <NavLink to="/developer/catalog" className="sidebar-link">
              <BookPlus size={17} /> Permitted Catalog Tools
            </NavLink>
          )}
          <NavLink to="/books" className="sidebar-link">
            <ShoppingBag size={17} /> Browse &amp; Buy Books
          </NavLink>
          <NavLink to="/customer/orders" className="sidebar-link">
            <Package size={17} /> Personal Orders
          </NavLink>
        </aside>
        <main className="dashboard-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
