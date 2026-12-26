import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { GeoProvider } from './contexts/GeoContext';
import { ToastProvider } from './contexts/ToastContext';
import { LangProvider } from './contexts/LangContext';

import Login from './pages/Login';
import Signup from './pages/Signup';
import TripTracker from './pages/TripTracker';
import Expenses from './pages/Expenses';
import Claims from './pages/Claims';
import AdminDashboard from './pages/AdminDashboard';
import Analytics from './pages/Analytics';
import Profile from './pages/Profile';
import ResetPassword from './pages/ResetPassword';
import Layout from './components/Layout';
import InstallPrompt from './components/InstallPrompt';
import SplashScreen from './components/SplashScreen';
import './styles/tokens.css';

// Protected Route Component
const ProtectedRoute = ({ children, adminOnly = false }) => {
  const { currentUser, loading, isAdmin } = useAuth();
  const location = useLocation();
  
  if (loading) return (
    <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-dark)', color: 'var(--text-main)' }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ width: '40px', height: '40px', border: '4px solid var(--border)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 1rem' }} />
        <p style={{ fontWeight: '600' }}>Loading Claimora...</p>
      </div>
    </div>
  );

  if (!currentUser) return <Navigate to="/login" />;
  
  if (adminOnly && !isAdmin) {
    return <Navigate to="/" />;
  }

  // Redirect admin users from standard pages (Home, Expenses, Claims) to /admin
  const standardPages = ['/', '/expenses', '/claims'];
  if (isAdmin && !adminOnly && standardPages.includes(location.pathname)) {
    return <Navigate to="/admin" />;
  }

  return (
    <Layout>
      {children}
    </Layout>
  );
};

function App() {
  const [showSplash, setShowSplash] = useState(true);

  return (
    <>
      {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}
      <LangProvider>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <GeoProvider>
              <InstallPrompt />
              <Router>
                <Routes>
                  <Route path="/login" element={<Login />} />
                  <Route path="/signup" element={<Signup />} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  
                  {/* All Authenticated Routes share one ProtectedRoute wrapper structure logic */}
                  <Route path="/" element={<ProtectedRoute><TripTracker /></ProtectedRoute>} />
                  <Route path="/expenses" element={<ProtectedRoute><Expenses /></ProtectedRoute>} />
                  <Route path="/claims" element={<ProtectedRoute><Claims /></ProtectedRoute>} />
                  <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
                  <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
                  <Route path="/admin" element={<ProtectedRoute adminOnly><AdminDashboard /></ProtectedRoute>} />
                  
                  {/* Catch-all redirect */}
                  <Route path="*" element={<Navigate to="/" />} />
                </Routes>
              </Router>
            </GeoProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
      </LangProvider>
    </>
  );
}

export default App;

