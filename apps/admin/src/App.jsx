import { Navigate, Route, Routes } from 'react-router-dom'
import AdminLayout from './components/AdminLayout.jsx'
import ProtectedAdminRoute from './components/ProtectedAdminRoute.jsx'
import { useAuth } from './auth/auth-context.js'
import AccessDeniedPage from './pages/AccessDeniedPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import ProductsPage from './pages/ProductsPage.jsx'
import InventoryPage from './pages/InventoryPage.jsx'
import OrdersPage from './pages/OrdersPage.jsx'
import SetupRequiredPage from './pages/SetupRequiredPage.jsx'
import CategoriesPage from './pages/CategoriesPage.jsx'
import DiscountsPage from './pages/DiscountsPage.jsx'
import ShippingRulesPage from './pages/ShippingRulesPage.jsx'
import TaxRulesPage from './pages/TaxRulesPage.jsx'
import TeamPage from './pages/TeamPage.jsx'

export default function App() {
  const { status } = useAuth()

  if (status === 'configuration-required') {
    return <SetupRequiredPage />
  }

  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route path="access-denied" element={<AccessDeniedPage />} />
      <Route element={<ProtectedAdminRoute />}>
        <Route element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="discounts" element={<DiscountsPage />} />
          <Route path="shipping" element={<ShippingRulesPage />} />
          <Route path="taxes" element={<TaxRulesPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="team" element={<TeamPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate replace to="/" />} />
    </Routes>
  )
}
