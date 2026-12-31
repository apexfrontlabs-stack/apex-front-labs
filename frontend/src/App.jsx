import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { StoreProvider } from './context/StoreContext';
import StorefrontLayout from './components/StorefrontLayout';
import AdminLayout from './components/AdminLayout';
import { RequireAdmin, RequireAuth } from './components/ProtectedRoute';

import HomePage from './pages/HomePage';
import CatalogPage from './pages/CatalogPage';
import TemplateDetailPage from './pages/TemplateDetailPage';
import BundlesPage from './pages/BundlesPage';
import ServicesPage from './pages/ServicesPage';
import DownloadsPage from './pages/DownloadsPage';
import ProfilePage from './pages/ProfilePage';
import LegalPage from './pages/LegalPage';
import LicensePage from './pages/LicensePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import NotFoundPage from './pages/NotFoundPage';

import AdminOverviewPage from './pages/admin/AdminOverviewPage';
import AdminOfferBannerPage from './pages/admin/AdminOfferBannerPage';
import AdminTemplatesPage from './pages/admin/AdminTemplatesPage';
import AdminBundlesPage from './pages/admin/AdminBundlesPage';
import AdminOrdersPage from './pages/admin/AdminOrdersPage';
import AdminLeadsPage from './pages/admin/AdminLeadsPage';
import AdminCouponsPage from './pages/admin/AdminCouponsPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function StorefrontRoute({ children }) {
  return <StorefrontLayout>{children}</StorefrontLayout>;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <StoreProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Routes>
              {/* Public Storefront Routes */}
              <Route path="/" element={<StorefrontRoute><HomePage /></StorefrontRoute>} />
              <Route path="/templates" element={<StorefrontRoute><CatalogPage /></StorefrontRoute>} />
              <Route path="/templates/:slug" element={<StorefrontRoute><TemplateDetailPage /></StorefrontRoute>} />
              <Route path="/bundles" element={<StorefrontRoute><BundlesPage /></StorefrontRoute>} />
              <Route path="/services" element={<StorefrontRoute><ServicesPage /></StorefrontRoute>} />

              {/* Legal Draft Pages */}
              <Route path="/terms" element={<StorefrontRoute><LegalPage docKey="terms" /></StorefrontRoute>} />
              <Route path="/privacy" element={<StorefrontRoute><LegalPage docKey="privacy" /></StorefrontRoute>} />
              <Route path="/refund-policy" element={<StorefrontRoute><LegalPage docKey="refund" /></StorefrontRoute>} />
              <Route path="/license" element={<StorefrontRoute><LicensePage /></StorefrontRoute>} />

              {/* Auth & Buyer Account */}
              <Route path="/login" element={<StorefrontRoute><LoginPage /></StorefrontRoute>} />
              <Route path='/register' element={<StorefrontRoute><RegisterPage/></StorefrontRoute>}/>
              <Route
                path="/account/downloads"
                element={<StorefrontRoute><RequireAuth><DownloadsPage /></RequireAuth></StorefrontRoute>}
              />
              <Route
                path="/account/profile"
                element={<StorefrontRoute><RequireAuth><ProfilePage /></RequireAuth></StorefrontRoute>}
              />

              {/* Private Admin Routes (ADMIN role only) */}
              <Route path="/admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
                <Route index element={<AdminOverviewPage />} />
                <Route path="offer-banner" element={<AdminOfferBannerPage />} />
                <Route path="templates" element={<AdminTemplatesPage />} />
                <Route path="bundles" element={<AdminBundlesPage />} />
                <Route path="orders" element={<AdminOrdersPage />} />
                <Route path="leads" element={<AdminLeadsPage />} />
                <Route path="coupons" element={<AdminCouponsPage />} />
              </Route>

              {/* 404 */}
              <Route path="*" element={<StorefrontRoute><NotFoundPage /></StorefrontRoute>} />
            </Routes>
          </BrowserRouter>
        </StoreProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}