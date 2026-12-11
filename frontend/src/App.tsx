import './App.css'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { AdminRoute, ProtectedRoute } from './routing/route-guards'

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/account" element={<ProtectedRoute><main className="ticket-office"><header className="masthead"><span>EVENT TICKET BOOKING</span><span>ACCOUNT</span></header><section className="opening-note"><p className="eyebrow">YOUR TICKETS</p><h1>Your plans, all in one place.</h1></section></main></ProtectedRoute>} />
          <Route path="/admin" element={<AdminRoute><main className="ticket-office"><header className="masthead"><span>EVENT TICKET BOOKING</span><span>ADMINISTRATION</span></header><section className="opening-note"><p className="eyebrow">TICKET OFFICE</p><h1>Manage the next big night.</h1></section></main></AdminRoute>} />
          <Route path="*" element={<main className="ticket-office"><header className="masthead"><span>EVENT TICKET BOOKING</span><span>EST. 2026</span></header><section className="opening-note"><p className="eyebrow">THE TICKET OFFICE</p><h1>Make room for a good night.</h1><nav className="home-links" aria-label="Account"><Link to="/login">Sign in</Link><Link to="/register">Create account</Link><Link to="/account">Your account</Link></nav></section></main>} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
