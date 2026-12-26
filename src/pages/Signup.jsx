import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { 
  auth, 
  db, 
  createUserWithEmailAndPassword, 
  doc, 
  setDoc 
} from '../services/firebase';
import { UserPlus, Mail, Key, User, Shield } from 'lucide-react';
import Footer from '../components/Footer';

// ── Domain allowlist (set to [] to disable restriction) ──────────────────────
// Example: ['@yourcompany.com', '@subsidiary.com']
const ALLOWED_DOMAINS = [];

const validateDomain = (email) => {
  if (ALLOWED_DOMAINS.length === 0) return { valid: true };
  const match = ALLOWED_DOMAINS.some(domain => email.toLowerCase().endsWith(domain));
  return {
    valid: match,
    reason: `Only email addresses from ${ALLOWED_DOMAINS.join(', ')} are permitted to register.`,
  };
};

const Signup = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (currentUser) navigate('/');
  }, [currentUser, navigate]);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    employeeId: '',
    department: '',
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (field) => (e) =>
    setFormData(prev => ({ ...prev, [field]: e.target.value }));

  const handleSignup = async (e) => {
    e.preventDefault();

    if (!navigator.onLine) {
      toast.error('You are offline. Please check your internet connection.');
      return;
    }

    // Validation
    if (formData.name.trim().length < 2) {
      toast.warning('Full name must be at least 2 characters.'); return;
    }
    if (formData.password.length < 8) {
      toast.warning('Password must be at least 8 characters.'); return;
    }
    if (formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match.'); return;
    }
    const domainCheck = validateDomain(formData.email);
    if (!domainCheck.valid) {
      toast.error(domainCheck.reason, { title: 'Domain Restricted', duration: 7000 }); return;
    }

    setLoading(true);
    try {
      const { user } = await createUserWithEmailAndPassword(auth, formData.email, formData.password);

      await setDoc(doc(db, 'users', user.uid), {
        uid:           user.uid,
        name:          formData.name.trim(),
        email:         formData.email.trim().toLowerCase(),
        role:          'employee', // always locked to employee on self-register
        employeeId:    formData.employeeId || `EMP-${Math.floor(Math.random() * 90000) + 10000}`,
        department:    formData.department.trim() || 'General',
        ratePerKm:     10,
        dailyFoodLimit: 500,
        createdAt:     new Date().toISOString(),
      });

      toast.success('Account created successfully! Welcome to Claimora.', { title: 'Welcome!' });
      // Auth state change will redirect automatically
    } catch (err) {
      console.error(err);
      if (err.code === 'auth/network-request-failed') {
        toast.error('Network error. Please check your connection and try again.');
      } else if (err.code === 'auth/email-already-in-use') {
        toast.error('An account with this email already exists. Try logging in instead.', { title: 'Email In Use' });
      } else if (err.code === 'auth/weak-password') {
        toast.warning('Password is too weak. Use at least 8 characters with a mix of letters and numbers.');
      } else {
        toast.error(err.message || 'Failed to create account.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ position: 'relative', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem 1.5rem' }}>
      <div className="neo-raised animate-slide-up" style={{ 
        width: '100%', 
        maxWidth: '480px', 
        padding: '3rem 2.5rem', 
        borderRadius: '32px'
      }}>

        {/* ── Branding ── */}
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <div className="neo-inset" style={{ 
            width: '84px', 
            height: '84px', 
            borderRadius: '20px', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            margin: '0 auto 1.5rem',
            padding: '6px'
          }}>
            <img src="/logo.png" alt="Claimora" style={{ width: '100%', height: '100%', borderRadius: '16px', objectFit: 'cover' }} />
          </div>
          <h1 style={{ fontSize: '1.8rem', fontWeight: '900', color: 'var(--text-main)', letterSpacing: '-0.5px', marginBottom: '0.25rem' }}>JOIN CLAIMORA</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '1px' }}>Elevate your workflow</p>
        </div>

        <form onSubmit={handleSignup} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Full Name */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <label style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', marginLeft: '0.5rem' }}>Full Name</label>
            <div style={{ position: 'relative' }}>
              <User size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--primary)', opacity: 0.8 }} />
              <input 
                type="text" 
                className="input-field"
                placeholder="John Doe"
                style={{ paddingLeft: '3.25rem' }}
                value={formData.name} 
                onChange={handleChange('name')} 
                required 
                autoComplete="name" 
              />
            </div>
          </div>

          {/* Email */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <label style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', marginLeft: '0.5rem' }}>Email Address</label>
            <div style={{ position: 'relative' }}>
              <Mail size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--primary)', opacity: 0.8 }} />
              <input 
                type="email" 
                className="input-field"
                placeholder="john@domain.com"
                style={{ paddingLeft: '3.25rem' }}
                value={formData.email} 
                onChange={handleChange('email')} 
                required 
                autoComplete="email" 
              />
            </div>
            {ALLOWED_DOMAINS.length > 0 && (
              <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: '700', paddingLeft: '0.5rem' }}>
                Only {ALLOWED_DOMAINS.join(', ')} emails accepted.
              </p>
            )}
          </div>

          {/* Password Row */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }} className="stack-mobile">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', marginLeft: '0.5rem' }}>Password</label>
              <div style={{ position: 'relative' }}>
                <Key size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--primary)', opacity: 0.8 }} />
                <input 
                  type="password" 
                  className="input-field"
                  placeholder="••••••••"
                  style={{ paddingLeft: '3.25rem' }}
                  value={formData.password} 
                  onChange={handleChange('password')} 
                  required 
                  autoComplete="new-password" 
                />
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', marginLeft: '0.5rem' }}>Confirm</label>
              <input 
                type="password" 
                className="input-field"
                placeholder="••••••••"
                value={formData.confirmPassword} 
                onChange={handleChange('confirmPassword')} 
                required 
                autoComplete="new-password" 
              />
            </div>
          </div>

          {/* Department */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <label style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', marginLeft: '0.5rem' }}>Department</label>
            <input 
              type="text" 
              className="input-field"
              placeholder="e.g. Sales, Marketing"
              value={formData.department} 
              onChange={handleChange('department')} 
              required 
            />
          </div>

          <button type="submit" className="btn-primary" style={{ padding: '1.1rem', marginTop: '1rem', fontSize: '1rem' }} disabled={loading}>
            {loading ? 'Creating Account...' : <><UserPlus size={20} /> Register Now</>}
          </button>
        </form>

        <div style={{ marginTop: '2.5rem', textAlign: 'center', borderTop: '1px solid var(--border-light)', paddingTop: '2rem' }}>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', fontWeight: '600' }}>
            Already a member? {' '}
            <Link to="/login" style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: '900', transition: 'var(--transition)' }}>
              Sign In
            </Link>
          </p>
        </div>
      </div>
      <Footer style={{ marginTop: '4rem', padding: '0 2rem' }} />
    </div>
  );
};

export default Signup;
