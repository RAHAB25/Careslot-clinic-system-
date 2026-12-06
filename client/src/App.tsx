import { Link, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'
import AdminAppointmentsPage from './pages/AdminAppointmentsPage'
import AdminDashboardPage from './pages/AdminDashboardPage'
import AvailabilityPage from './pages/AvailabilityPage'
import LoginPage from './pages/LoginPage'
import MyAppointmentsPage from './pages/MyAppointmentsPage'
import ProviderDetailPage from './pages/ProviderDetailPage'
import ProviderSchedulePage from './pages/ProviderSchedulePage'
import ProvidersPage from './pages/ProvidersPage'
import RegisterPage from './pages/RegisterPage'

export default function App() {
  return (
    <AuthProvider>
      <Navbar />
      <Routes>
        <Route path="/" element={<ProvidersPage />} />
        <Route path="/providers/:id" element={<ProviderDetailPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/appointments"
          element={
            <ProtectedRoute roles={['PATIENT']}>
              <MyAppointmentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/schedule"
          element={
            <ProtectedRoute roles={['PROVIDER']}>
              <ProviderSchedulePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/availability"
          element={
            <ProtectedRoute roles={['PROVIDER']}>
              <AvailabilityPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/appointments"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <AdminAppointmentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="*"
          element={
            <main className="container">
              <h1>Page not found</h1>
              <Link to="/">Back to the home page</Link>
            </main>
          }
        />
      </Routes>
    </AuthProvider>
  )
}
