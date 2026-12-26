import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { auth, confirmPasswordReset, sendPasswordResetEmail } from '../services/firebase';
import { useToast } from '../contexts/ToastContext';
import { Key, ShieldCheck, RefreshCw, Mail } from 'lucide-react';
import Footer from '../components/Footer';

const ResetPassword = () => {
  const [oobCode, setOobCode] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  useEffect(() => {
    // Check if we arrived via a Firebase password reset email link
    const queryParams = new URLSearchParams(location.search);
    const code = queryParams.get('oobCode');
    const mode = queryParams.get('mode');
    
    if (code && mode === 'resetPassword') {
      setOobCode(code);
    }
  }, [location]);

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      toast.error('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    try {
      await confirmPasswordReset(auth, oobCode, newPassword);
      toast.success('Password has been successfully reset! You can now log in.', { duration: 5000 });
      setSuccess(true);
    } catch (err) {
      console.error(err);
      toast.error(err.message || 'Failed to reset password. The link might be expired or invalid.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e) => {
    e.preventDefault();
    if (!email) {
      toast.warning('Please enter your email address.');
      return;
    }
    setLoading(true);
    try {
      try {
        const actionCodeSettings = {
          url: `${window.location.origin}/reset-password`,
          handleCodeInApp: false,
        };
        await sendPasswordResetEmail(auth, email, actionCodeSettings);
      } catch (settingsErr) {
        console.warn('Failed with actionCodeSettings, falling back to standard reset:', settingsErr);
        await sendPasswordResetEmail(auth, email);
      }
      toast.success(`Password reset email sent to ${email}.`, { duration: 7000 });
      setSuccess(true);
    } catch (err) {
      if (err.code === 'auth/user-not-found') {
        // Gracefully resolve for security and convenience
        toast.success(`If this email is registered, a password reset link has been sent.`, { duration: 7000 });
        setSuccess(true);
      } else {
        toast.error(err.message || 'Failed to send reset email.');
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
            {oobCode ? 'Set New Password' : 'Password Recovery'}
          </p>
        </div>

        {success ? (
          <div style={{ textAlign: 'center' }}>
            <p style={{ color: 'var(--text-main)', marginBottom: '2rem', fontWeight: '600' }}>
              {oobCode 
                ? 'Your password has been successfully updated.' 
                : 'A password reset link has been sent to your email.'}
            </p>
            <button 
              onClick={() => navigate('/login')} 
              className="btn-primary" 
              style={{ width: '100%', padding: '1.1rem' }}
            >
              Back to Login
            </button>
          </div>
        ) : oobCode ? (
          /* ── Set New Password Form ── */
          <form onSubmit={handleConfirmReset} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', marginLeft: '0.5rem' }}>New Password</label>
              <div style={{ position: 'relative' }}>
                <Key size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--primary)', opacity: 0.8 }} />
                <input
                  type="password"
                  className="input-field"
                  placeholder="••••••••"
                  style={{ paddingLeft: '3.25rem' }}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                  minLength={6}
                />
              </div>
              <small style={{ color: 'var(--text-muted)', marginLeft: '0.5rem', fontSize: '0.75rem' }}>Minimum 6 characters.</small>
            </div>

            <button type="submit" className="btn-primary" style={{ padding: '1.1rem', marginTop: '1rem' }} disabled={loading}>
              {loading ? 'Resetting...' : <><RefreshCw size={20} /> Update Password</>}
            </button>
          </form>
        ) : (
          /* ── Request Reset Link Form ── */
          <form onSubmit={handleRequestReset} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', marginLeft: '0.5rem' }}>Account Email</label>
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
                />
              </div>
            </div>

            <button type="submit" className="btn-primary" style={{ padding: '1.1rem', marginTop: '1rem' }} disabled={loading}>
              {loading ? 'Sending...' : <><RefreshCw size={20} /> Send Reset Link</>}
            </button>
            <div style={{ textAlign: 'center', marginTop: '1rem' }}>
              <Link to="/login" style={{ color: 'var(--text-muted)', fontSize: '0.9rem', fontWeight: '700', textDecoration: 'none' }}>
                &larr; Back to Login
              </Link>
            </div>
          </form>
        )}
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

export default ResetPassword;
