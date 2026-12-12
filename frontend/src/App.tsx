import './App.css'
import './midnight.css'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { DashboardPage } from './pages/DashboardPage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { MyBookingsPage } from './pages/MyBookingsPage'
import { AdminPage } from './pages/AdminPage'
import { AccountPage } from './pages/AccountPage'
import { SiteNavigation } from './components/SiteNavigation'
import { FlashlightProvider } from './components/FlashlightOverlay'
import { GlassShatterTransition } from './components/GlassShatterTransition'
import { AdminRoute, ProtectedRoute } from './routing/route-guards'
import { ToastProvider } from './toast/ToastContext'

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <FlashlightProvider>
            <GlassShatterTransition>
              <SiteNavigation />
              <Routes>
                <Route path="/" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/bookings" element={<ProtectedRoute><MyBookingsPage /></ProtectedRoute>} />
                <Route path="/account" element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />
                <Route path="/admin" element={<AdminRoute><AdminPage /></AdminRoute>} />
                <Route path="/admin/events" element={<AdminRoute><AdminPage /></AdminRoute>} />
                <Route path="*" element={<DashboardPage />} />
              </Routes>
            </GlassShatterTransition>
          </FlashlightProvider>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  )
}

export default App
