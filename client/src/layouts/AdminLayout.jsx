import { NavLink, Outlet } from 'react-router-dom';
import { BarChart3, BookOpen, ClipboardList, LayoutDashboard, ShieldAlert, ShieldCheck, Users, UserCog } from 'lucide-react';
import { Navbar } from '../components/Navbar.jsx';

export function AdminLayout() {
  return (
    <div>
      <Navbar />
      <div className="dashboard-shell">
        <aside className="dashboard-sidebar" aria-label="Admin Developer Navigation">
          <div style={{ padding: '6px 14px 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="badge badge-admin">
              <ShieldCheck size={14} /> Admin Developer
            </span>
          </div>
          <NavLink to="/admin" end className="sidebar-link">
            <LayoutDashboard size={17} /> Overview
          </NavLink>
          <NavLink to="/admin/developers" className="sidebar-link">
            <UserCog size={17} /> Developers &amp; Roles
          </NavLink>
          <NavLink to="/admin/ownership" className="sidebar-link">
            <ShieldAlert size={17} /> Transfer Ownership
          </NavLink>
          <NavLink to="/admin/books" className="sidebar-link">
            <BookOpen size={17} /> Books &amp; Previews
          </NavLink>
          <NavLink to="/admin/orders" className="sidebar-link">
            <ClipboardList size={17} /> Orders &amp; Delivery
          </NavLink>
          <NavLink to="/admin/customers" className="sidebar-link">
            <Users size={17} /> Customers
          </NavLink>
          <NavLink to="/admin/reports" className="sidebar-link">
            <BarChart3 size={17} /> Sales &amp; Audit Logs
          </NavLink>
        </aside>
        <main className="dashboard-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
