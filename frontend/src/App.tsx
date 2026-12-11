import './App.css'
import './midnight.css'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { DashboardPage } from './pages/DashboardPage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { MyBookingsPage } from './pages/MyBookingsPage'
import { AdminPage } from './pages/AdminPage'
import { AdminRoute, ProtectedRoute } from './routing/route-guards'
import { ToastProvider } from './toast/ToastContext'

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
          <Route path="/" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/bookings" element={<ProtectedRoute><MyBookingsPage /></ProtectedRoute>} />
          <Route path="/account" element={<ProtectedRoute><main className="ticket-office"><header className="masthead"><span>EVENT TICKET BOOKING</span><span>ACCOUNT</span></header><section className="opening-note"><p className="eyebrow">YOUR TICKETS</p><h1>Your plans, all in one place.</h1></section></main></ProtectedRoute>} />
          <Route path="/admin" element={<AdminRoute><AdminPage /></AdminRoute>} />
          <Route path="/admin/events" element={<AdminRoute><AdminPage /></AdminRoute>} />
          <Route path="*" element={<DashboardPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  )
}

export default App
