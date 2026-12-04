import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Navbar } from './components/Navbar';
import { RoyalVioletBackdrop } from './components/RoyalVioletSky';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { CashierPage } from './pages/CashierPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminProductsPage } from './pages/AdminProductsPage';
import { AdminCorrectionsPage } from './pages/AdminCorrectionsPage';
import { GuideHubPage } from './pages/GuideHubPage';
import { NotFoundPage } from './pages/NotFoundPage';

const AuthenticatedShell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="relative min-h-screen bg-black text-[#f7f7f8] flex flex-col overflow-x-hidden">
    <RoyalVioletBackdrop subtleRim={true} />
    <Navbar />
    <main className="relative z-10 flex-1">{children}</main>
  </div>
);

export const AppContent: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />

      {/* Cashier Station (Accessible to Cashier and Admin) */}
      <Route
        path="/cashier"
        element={
          <ProtectedRoute allowedRoles={['ADMIN', 'CASHIER']}>
            <AuthenticatedShell>
              <CashierPage />
            </AuthenticatedShell>
          </ProtectedRoute>
        }
      />

      {/* Admin Analytics Dashboard */}
      <Route
        path="/admin/dashboard"
        element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <AuthenticatedShell>
              <AdminDashboardPage />
            </AuthenticatedShell>
          </ProtectedRoute>
        }
      />

      {/* Admin Product Management */}
      <Route
        path="/admin/products"
        element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <AuthenticatedShell>
              <AdminProductsPage />
            </AuthenticatedShell>
          </ProtectedRoute>
        }
      />

      {/* Admin Corrections Management */}
      <Route
        path="/admin/corrections"
        element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <AuthenticatedShell>
              <AdminCorrectionsPage />
            </AuthenticatedShell>
          </ProtectedRoute>
        }
      />

      {/* Guide Hub (Accessible to both Cashier and Admin) */}
      <Route
        path="/guide"
        element={
          <ProtectedRoute allowedRoles={['ADMIN', 'CASHIER']}>
            <AuthenticatedShell>
              <GuideHubPage />
            </AuthenticatedShell>
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
