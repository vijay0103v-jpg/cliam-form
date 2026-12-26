import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useLang } from '../contexts/LangContext';
import { MapPin, Utensils, History, Shield, User, Sun, Moon, HelpCircle } from 'lucide-react';
import Footer from './Footer';
import HelpDrawer from './HelpDrawer';

const Layout = ({ children }) => {
  const { userData } = useAuth();
  const { toggleTheme, isDarkMode } = useTheme();
  const { lang, toggleLang, t } = useLang();
  const [showHelp, setShowHelp] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 600);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 600);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* Neomorphic Header */}
      <header className="neo-nav" style={{ 
        padding: isMobile ? '0.75rem 0.85rem' : '1.25rem 2rem', 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        position: 'sticky',
        top: 0,
        zIndex: 50
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '0.4rem' : '0.75rem' }}>
          <div className="neo-raised" style={{ 
            width: isMobile ? '34px' : '40px', 
            height: isMobile ? '34px' : '40px', 
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: isMobile ? '10px' : '12px',
            flexShrink: 0,
            overflow: 'hidden',
            padding: '2px',
            background: '#fff'
          }}>
            <img src="/logo.png" alt="Claimora" style={{ width: '100%', height: '100%', borderRadius: isMobile ? '8px' : '10px', objectFit: 'cover' }} />
          </div>
          <span style={{ fontWeight: '800', fontSize: isMobile ? '1rem' : '1.2rem', letterSpacing: '-0.5px', color: 'var(--text-main)', whiteSpace: 'nowrap' }}>CLAIMORA</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '0.35rem' : '0.85rem' }}>
          
          {/* Quick Language Toggle Button */}
          <button
            onClick={toggleLang}
            className="neo-raised"
            style={{
              border: 'none',
              color: 'var(--primary)',
              padding: isMobile ? '6px 8px' : '8px 12px',
              borderRadius: isMobile ? '10px' : '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: isMobile ? '0.72rem' : '0.8rem',
              fontWeight: '800',
              transition: 'var(--transition)',
            }}
            title="Switch Language (English / Hindi / Kannada)"
          >
            <span>🌐</span>
            <span>{lang === 'en' ? 'EN' : lang === 'hi' ? 'हिंदी' : 'ಕನ್ನಡ'}</span>
          </button>

          {/* Help Button */}
          <button
            onClick={() => setShowHelp(true)}
            className="neo-raised"
            style={{
              border: 'none',
              color: 'var(--primary)',
              padding: isMobile ? '6px 8px' : '10px',
              borderRadius: isMobile ? '10px' : '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'var(--transition)'
            }}
            title="Help & Support"
          >
            <HelpCircle size={isMobile ? 17 : 18} />
          </button>

          {/* Theme Toggle Button */}
          <button
            onClick={toggleTheme}
            className="neo-raised"
            style={{
              border: 'none',
              color: isDarkMode ? '#f59e0b' : 'var(--primary)',
              padding: isMobile ? '6px 8px' : '10px',
              borderRadius: isMobile ? '10px' : '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'var(--transition)'
            }}
            title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {isDarkMode ? <Sun size={isMobile ? 17 : 18} /> : <Moon size={isMobile ? 17 : 18} />}
          </button>

        </div>
      </header>

      {/* Main Content Area */}
      <main style={{ minHeight: 'calc(100vh - 140px)' }}>
        {children}
      </main>

      {/* Help Drawer Overlay */}
      {showHelp && <HelpDrawer onClose={() => setShowHelp(false)} />}

      {/* Bottom Navigation for Mobile Devices */}
      {isMobile && (
        <nav style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          background: 'var(--surface)',
          boxShadow: '0 -4px 16px rgba(0, 0, 0, 0.1)',
          display: 'flex',
          justifyContent: 'space-around',
          alignItems: 'center',
          padding: '0.45rem 0.2rem',
          zIndex: 40,
          borderTop: '1px solid var(--border-soft)'
        }}>
          <NavLink to="/" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
            <MapPin size={19} />
            <span>{t('nav_trip')}</span>
          </NavLink>
          <NavLink to="/expenses" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
            <Utensils size={19} />
            <span>{t('nav_food')}</span>
          </NavLink>
          <NavLink to="/claims" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
            <History size={19} />
            <span>{t('nav_claims')}</span>
          </NavLink>
          <NavLink to="/profile" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
            <User size={19} />
            <span>{t('nav_profile')}</span>
          </NavLink>
          {userData?.role === 'admin' && (
            <NavLink to="/admin" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
              <Shield size={19} />
              <span>Admin</span>
            </NavLink>
          )}
        </nav>
      )}

      <Footer />
    </div>
  );
};

export default Layout;
