import './App.css'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { DashboardPage } from './pages/DashboardPage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { AdminRoute, ProtectedRoute } from './routing/route-guards'

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/account" element={<ProtectedRoute><main className="ticket-office"><header className="masthead"><span>EVENT TICKET BOOKING</span><span>ACCOUNT</span></header><section className="opening-note"><p className="eyebrow">YOUR TICKETS</p><h1>Your plans, all in one place.</h1></section></main></ProtectedRoute>} />
          <Route path="/admin" element={<AdminRoute><main className="ticket-office"><header className="masthead"><span>EVENT TICKET BOOKING</span><span>ADMINISTRATION</span></header><section className="opening-note"><p className="eyebrow">TICKET OFFICE</p><h1>Manage the next big night.</h1></section></main></AdminRoute>} />
          <Route path="*" element={<DashboardPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
