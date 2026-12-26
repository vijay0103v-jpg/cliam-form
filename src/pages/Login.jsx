import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { 
  auth, 
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
} from '../services/firebase';
import { LogIn, Key, Mail, ShieldCheck, RefreshCw } from 'lucide-react';
import Footer from '../components/Footer';

const Login = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (currentUser) navigate('/');
  }, [currentUser, navigate]);

  const [email,          setEmail]          = useState('');
  const [password,       setPassword]       = useState('');
  const [loading,        setLoading]        = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!navigator.onLine) {
      toast.error('You are offline. Please check your internet connection.');
      return;
    }
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      console.error(err);
      if (err.code === 'auth/network-request-failed') {
        toast.error('Network error. Please check your connection and try again.');
      } else if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password') {
        toast.error('Invalid email or password. Please try again.');
      } else if (err.code === 'auth/too-many-requests') {
        toast.error('Too many failed attempts. Please try again later or reset your password.', { duration: 7000 });
      } else {
        toast.error(err.message || 'Failed to sign in.');
      }
    } finally {
      setLoading(false);
    }
  };


  return (
    <div style={{ position: 'relative', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
      <div className="neo-raised animate-slide-up" style={{ 
        width: '100%', 
        maxWidth: '420px', 
        padding: '3rem 2.5rem', 
        borderRadius: '32px'
      }}>

        {/* ── Branding ── */}
        <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <div className="neo-inset" style={{ 
            width: '92px', 
            height: '92px', 
            borderRadius: '24px', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            margin: '0 auto 1.5rem',
            padding: '6px'
          }}>
            <img src="/logo.png" alt="Claimora" style={{ width: '100%', height: '100%', borderRadius: '18px', objectFit: 'cover' }} />
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: '900', color: 'var(--text-main)', letterSpacing: '-1px', marginBottom: '0.25rem' }}>CLAIMORA</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '2px' }}>
            Premium Expense OS
          </p>
        </div>

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', marginLeft: '0.5rem' }}>Email Address</label>
              <div style={{ position: 'relative' }}>
                <Mail size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--primary)', opacity: 0.8 }} />
                <input
                  type="email"
                  className="input-field"
                  placeholder="name@domain.com"
                  style={{ paddingLeft: '3.25rem' }}
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', marginLeft: '0.5rem' }}>Password</label>
                <Link to="/reset-password" style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '0.7rem', cursor: 'pointer', fontWeight: '800', textTransform: 'uppercase', textDecoration: 'none' }}>
                  Forgot?
                </Link>
              </div>
              <div style={{ position: 'relative' }}>
                <Key size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--primary)', opacity: 0.8 }} />
                <input
                  type="password"
                  className="input-field"
                  placeholder="••••••••"
                  style={{ paddingLeft: '3.25rem' }}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>
            </div>

            <button type="submit" className="btn-primary" style={{ padding: '1.1rem', marginTop: '1rem', fontSize: '1rem' }} disabled={loading}>
              {loading ? 'Authenticating...' : <><LogIn size={20} /> Sign In</>}
            </button>
          </form>

          <div style={{ marginTop: '2.5rem', textAlign: 'center', borderTop: '1px solid var(--border-light)', paddingTop: '2rem' }}>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', fontWeight: '600' }}>
              New member? {' '}
              <Link to="/signup" style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: '900', transition: 'var(--transition)' }} onMouseEnter={e => e.target.style.opacity = '0.8'} onMouseLeave={e => e.target.style.opacity = '1'}>
                Create Account
              </Link>
            </p>
          </div>
      </div>
      <Footer style={{ marginTop: '4rem', padding: '0 2rem' }} />
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes slideUp {
          from { transform: translateY(40px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        .neo-btn:active {
          box-shadow: var(--shadow-inset) !important;
          transform: scale(0.98);
        }
        input:focus {
           box-shadow: var(--shadow-inset), 0 0 0 2px rgba(99, 102, 241, 0.1) !important;
        }
      `}} />
    </div>
  );
};

export default Login;
