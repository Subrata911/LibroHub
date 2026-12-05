import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { ProtectedRoute } from './routes/ProtectedRoute.jsx';

import { PublicLayout } from './layouts/PublicLayout.jsx';
import { CustomerLayout } from './layouts/CustomerLayout.jsx';
import { DeveloperLayout } from './layouts/DeveloperLayout.jsx';
import { AdminLayout } from './layouts/AdminLayout.jsx';

import { HomePage } from './pages/customer/HomePage.jsx';
import { CatalogPage } from './pages/customer/CatalogPage.jsx';
import { BookDetailsPage } from './pages/customer/BookDetailsPage.jsx';
import { CartPage } from './pages/customer/CartPage.jsx';
import { CheckoutPage } from './pages/customer/CheckoutPage.jsx';
import { CustomerOverviewPage } from './pages/customer/CustomerOverviewPage.jsx';
import { OrdersPage } from './pages/customer/OrdersPage.jsx';
import { WishlistPage } from './pages/customer/WishlistPage.jsx';
import { AddressesPage } from './pages/customer/AddressesPage.jsx';

import { LoginPage } from './pages/auth/LoginPage.jsx';
import { RegisterPage } from './pages/auth/RegisterPage.jsx';
import { OtpVerifyPage } from './pages/auth/OtpVerifyPage.jsx';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage.jsx';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage.jsx';
import { AcceptInvitePage } from './pages/auth/AcceptInvitePage.jsx';

import { DeveloperDashboardPage } from './pages/developer/DeveloperDashboardPage.jsx';
import { DeveloperProfilePage } from './pages/developer/DeveloperProfilePage.jsx';
import { DeveloperTasksPage } from './pages/developer/DeveloperTasksPage.jsx';
import { DeveloperCatalogPage } from './pages/developer/DeveloperCatalogPage.jsx';

import { AdminOverviewPage } from './pages/admin/AdminOverviewPage.jsx';
import { ManageDevelopersPage } from './pages/admin/ManageDevelopersPage.jsx';
import { TransferOwnershipPage } from './pages/admin/TransferOwnershipPage.jsx';
import { AdminBooksPage } from './pages/admin/AdminBooksPage.jsx';
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage.jsx';
import { AdminCustomersPage } from './pages/admin/AdminCustomersPage.jsx';
import { AdminReportsPage } from './pages/admin/AdminReportsPage.jsx';

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <CartProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <Routes>
              {/* Public & Storefront */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/books" element={<CatalogPage />} />
                <Route path="/books/:id" element={<BookDetailsPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/verify-otp" element={<OtpVerifyPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/accept-invite" element={<AcceptInvitePage />} />
                <Route
                  path="/cart"
                  element={
                    <ProtectedRoute allowedRoles={['customer', 'developer', 'admin_developer']}>
                      <CartPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/checkout"
                  element={
                    <ProtectedRoute allowedRoles={['customer', 'developer', 'admin_developer']}>
                      <CheckoutPage />
                    </ProtectedRoute>
                  }
                />
              </Route>

              {/* Customer Dashboard */}
              <Route
                path="/customer"
                element={
                  <ProtectedRoute allowedRoles={['customer', 'developer', 'admin_developer']}>
                    <CustomerLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<CustomerOverviewPage />} />
                <Route path="orders" element={<OrdersPage />} />
                <Route path="wishlist" element={<WishlistPage />} />
                <Route path="addresses" element={<AddressesPage />} />
              </Route>

              {/* Normal Developer Dashboard */}
              <Route
                path="/developer"
                element={
                  <ProtectedRoute allowedRoles={['developer', 'admin_developer']}>
                    <DeveloperLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<DeveloperDashboardPage />} />
                <Route path="profile" element={<DeveloperProfilePage />} />
                <Route path="tasks" element={<DeveloperTasksPage />} />
                <Route path="catalog" element={<DeveloperCatalogPage />} />
              </Route>

              {/* Admin Developer Dashboard */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin_developer']}>
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminOverviewPage />} />
                <Route path="developers" element={<ManageDevelopersPage />} />
                <Route path="ownership" element={<TransferOwnershipPage />} />
                <Route path="books" element={<AdminBooksPage />} />
                <Route path="orders" element={<AdminOrdersPage />} />
                <Route path="customers" element={<AdminCustomersPage />} />
                <Route path="reports" element={<AdminReportsPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </CartProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
export default App;
