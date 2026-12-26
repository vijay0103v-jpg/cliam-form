import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';
import { useLang } from '../contexts/LangContext';
import { db, doc, updateDoc, auth, sendPasswordResetEmail, storage, ref, uploadBytes, getDownloadURL } from '../services/firebase';
import { compressImage, compressImageToBase64 } from '../services/imageService';
import { 
  User, Mail, Briefcase, Shield, Calendar, Edit3, Save, X, 
  UserCircle, TrendingUp, MapPin, Clock, CheckCircle2, AlertCircle, LogOut, Timer, Utensils,
  Moon, Sun, Palette, Key, Camera, Bell, Smartphone
} from 'lucide-react';

const Profile = () => {
  const { userData, currentUser, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const { lang, setLang, toggleLang, t } = useLang();
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({ name: '', employeeId: '', department: '' });
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'settings'
  const [uploading, setUploading] = useState(false);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.warning('Image size should be less than 5MB.');
      return;
    }

    setUploading(true);
    try {
      let downloadURL = null;
      try {
        // Compress avatar to smaller dimensions (e.g. 512x512)
        const compressed = await compressImage(file, { maxWidth: 512, maxHeight: 512, quality: 0.85 });
        const fileExtension = compressed.name ? compressed.name.split('.').pop() : 'jpg';
        const storageRef = ref(storage, `profiles/${currentUser.uid}/avatar_${Date.now()}.${fileExtension}`);
        await uploadBytes(storageRef, compressed);
        downloadURL = await getDownloadURL(storageRef);
      } catch (storageErr) {
        console.warn('Profile photo storage upload failed, using fallback:', storageErr);
        if (
          storageErr.code === 'storage/quota-exceeded' || 
          storageErr.code === 'storage/unauthorized' ||
          storageErr.message?.includes('quota') ||
          storageErr.message?.includes('exceeded')
        ) {
          downloadURL = await compressImageToBase64(file, { maxWidth: 256, maxHeight: 256, quality: 0.70 });
          toast.info('Profile picture saved directly to profile (Storage quota reached).', { title: 'Storage Fallback' });
        } else {
          throw storageErr;
        }
      }
      
      await updateDoc(doc(db, 'users', currentUser.uid), {
        photoURL: downloadURL
      });
      
      toast.success('Profile picture updated successfully!');
    } catch (err) {
      console.error('Error uploading photo:', err);
      if (err.code === 'storage/quota-exceeded') {
        toast.error('Firebase Storage quota exceeded. Please upgrade your Firebase plan or delete older files.', { title: 'Storage Limit Reached' });
      } else if (err.code === 'storage/unauthorized') {
        toast.error('Storage permission denied. Please log in again.');
      } else {
        toast.error('Failed to upload profile picture. Please try again.');
      }
    } finally {
      setUploading(false);
    }
  };

  const handleProfilePasswordReset = async () => {
    if (!currentUser?.email) {
      toast.error('No email address associated with this account.');
      return;
    }
    setResetLoading(true);
    try {
      try {
        const actionCodeSettings = {
          url: `${window.location.origin}/reset-password`,
          handleCodeInApp: false,
        };
        await sendPasswordResetEmail(auth, currentUser.email, actionCodeSettings);
      } catch (settingsErr) {
        console.warn('Failed with actionCodeSettings, falling back to standard reset:', settingsErr);
        await sendPasswordResetEmail(auth, currentUser.email);
      }
      toast.success(`A password reset link has been sent to ${currentUser.email}!`, { duration: 6000 });
    } catch (err) {
      console.error('Password reset error:', err);
      toast.error(err.message || 'Failed to send password reset email.');
    } finally {
      setResetLoading(false);
    }
  };

  // Session age
  const [sessionAge, setSessionAge] = useState('');
  useEffect(() => {
    if (!currentUser?.metadata?.lastSignInTime) return;
    const updateAge = () => {
      const lastSignIn = new Date(currentUser.metadata.lastSignInTime);
      const diffMs = Date.now() - lastSignIn.getTime();
      const mins = Math.floor(diffMs / 60000);
      if (mins < 60) setSessionAge(`${mins} min ago`);
      else setSessionAge(`${Math.floor(mins / 60)}h ${mins % 60}m ago`);
    };
    updateAge();
    const interval = setInterval(updateAge, 60000);
    return () => clearInterval(interval);
  }, [currentUser]);

  useEffect(() => {
    if (userData) {
      setFormData({ 
        name: userData.name || '', 
        employeeId: userData.employeeId || '',
        department: userData.department || ''
      });
    }
  }, [userData]);

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (formData.name.trim().length < 2) {
      toast.warning('Name must be at least 2 characters.'); return;
    }
    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        name: formData.name.trim(),
        employeeId: formData.employeeId.trim(),
        department: formData.department.trim(),
      });
      toast.success('Profile updated successfully!');
      setIsEditing(false);
    } catch (err) {
      console.error('Update error:', err);
      toast.error('Failed to update profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (err) {
      toast.error('Sign-out failed. Please try again.');
    }
  };

  const infoTileStyle = {
    display: 'flex', flexDirection: 'column', gap: '0.25rem',
    padding: '1rem',
    background: 'rgba(255,255,255,0.03)',
    borderRadius: '12px',
    border: '1px solid rgba(255,255,255,0.05)',
  };

  const roleColor = {
    admin: 'var(--secondary)',
    manager: 'var(--warning)',
    employee: 'var(--primary)',
  }[userData?.role] || 'var(--primary)';

  return (
    <div style={{ minHeight: '100vh', paddingBottom: '6rem' }}>
      <div style={{ maxWidth: '600px', margin: '0 auto', padding: '1.5rem', color: 'var(--text-main)' }}>

        {/* ── Avatar & Name ── */}
        <header className="animate-slide-up delay-100" style={{ marginBottom: '3rem', textAlign: 'center' }}>
          <div style={{ position: 'relative', display: 'inline-block', marginBottom: '1.5rem' }}>
            <div className="neo-inset" style={{ 
              width: '120px', 
              height: '120px', 
              borderRadius: '50%', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              margin: '0 auto',
              padding: '8px'
            }}>
              <div className="neo-raised" style={{ 
                width: '100%', 
                height: '100%', 
                borderRadius: '50%', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                background: 'linear-gradient(135deg, var(--primary), var(--tertiary))',
                overflow: 'hidden',
                position: 'relative'
              }}>
                {userData?.photoURL ? (
                  <img 
                    src={userData.photoURL} 
                    alt="Avatar" 
                    style={{ 
                      width: '100%', 
                      height: '100%', 
                      borderRadius: '50%', 
                      objectFit: 'cover' 
                    }} 
                  />
                ) : (
                  <UserCircle size={72} color="white" />
                )}
                {uploading && (
                  <div style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: 'rgba(0,0,0,0.5)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backdropFilter: 'blur(2px)'
                  }}>
                    <div style={{
                      width: '24px',
                      height: '24px',
                      border: '3px solid var(--primary)',
                      borderTopColor: 'transparent',
                      borderRadius: '50%',
                      animation: 'spin 1s linear infinite'
                    }} />
                  </div>
                )}
              </div>
            </div>
            <div className="neo-raised" style={{ 
              position: 'absolute', 
              bottom: '5px', 
              right: '5px', 
              background: roleColor, 
              borderRadius: '50%', 
              padding: '6px', 
              border: '4px solid var(--bg-dark)',
              color: 'white',
              boxShadow: 'var(--shadow-raised)'
            }}>
              <Shield size={16} />
            </div>
            <label 
              htmlFor="avatar-upload" 
              className="neo-raised" 
              style={{ 
                position: 'absolute', 
                bottom: '5px', 
                left: '5px', 
                background: 'var(--surface)', 
                borderRadius: '50%', 
                padding: '8px', 
                border: '4px solid var(--bg-dark)',
                color: 'var(--primary)',
                boxShadow: 'var(--shadow-raised)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.1)'}
              onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
              title="Upload photo"
            >
              <Camera size={16} />
            </label>
            <input 
              type="file" 
              id="avatar-upload" 
              accept="image/*" 
              onChange={handlePhotoUpload} 
              disabled={uploading}
              style={{ display: 'none' }} 
            />
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: '900', marginBottom: '0.25rem', letterSpacing: '-0.5px' }}>{userData?.name || 'User Profile'}</h1>
          <div className="neo-inset" style={{ 
            display: 'inline-flex', 
            padding: '4px 16px', 
            borderRadius: '20px', 
            color: roleColor, 
            textTransform: 'uppercase', 
            fontSize: '0.7rem', 
            letterSpacing: '1.5px', 
            fontWeight: '800' 
          }}>
            {userData?.role || 'Employee'}
          </div>
        </header>

        <div className="neo-inset" style={{ display: 'flex', gap: '8px', padding: '6px', borderRadius: '16px', marginBottom: '2rem' }}>
          <button
            onClick={() => setActiveTab('overview')}
            className={activeTab === 'overview' ? 'neo-raised' : ''}
            style={{
              flex: 1,
              padding: '0.75rem',
              borderRadius: '12px',
              border: 'none',
              background: activeTab === 'overview' ? 'var(--surface)' : 'transparent',
              color: activeTab === 'overview' ? 'var(--primary)' : 'var(--text-muted)',
              fontWeight: '800',
              fontSize: '0.9rem',
              cursor: 'pointer',
              transition: 'var(--transition)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem'
            }}
          >
            <User size={16} /> Overview
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={activeTab === 'settings' ? 'neo-raised' : ''}
            style={{
              flex: 1,
              padding: '0.75rem',
              borderRadius: '12px',
              border: 'none',
              background: activeTab === 'settings' ? 'var(--surface)' : 'transparent',
              color: activeTab === 'settings' ? 'var(--primary)' : 'var(--text-muted)',
              fontWeight: '800',
              fontSize: '0.9rem',
              cursor: 'pointer',
              transition: 'var(--transition)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem'
            }}
          >
            <Palette size={16} /> Settings
          </button>
        </div>

        {activeTab === 'overview' && (
          <div className="animate-slide-up">
            <section className="neo-raised" style={{ padding: '2rem', marginBottom: '2rem' }}>
              <h2 style={{ fontSize: '1.2rem', fontWeight: '900', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div className="neo-inset" style={{ padding: '8px', borderRadius: '10px', color: 'var(--primary)' }}>
                  <UserCircle size={18} />
                </div> 
                Personal Details
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div className="neo-inset" style={{ padding: '1.25rem', borderRadius: '16px' }}>
                  <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', marginBottom: '4px' }}>Full Name</span>
                  <span style={{ fontWeight: '800', fontSize: '1.05rem' }}>{userData?.name}</span>
                </div>
                <div className="neo-inset" style={{ padding: '1.25rem', borderRadius: '16px' }}>
                  <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', marginBottom: '4px' }}>Email Address</span>
                  <span style={{ fontWeight: '800', fontSize: '1.05rem' }}>{userData?.email}</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="neo-inset" style={{ padding: '1.25rem', borderRadius: '16px' }}>
                    <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', marginBottom: '4px' }}>Employee ID</span>
                    <span style={{ fontWeight: '800', fontSize: '0.95rem' }}>{userData?.employeeId || '—'}</span>
                  </div>
                  <div className="neo-inset" style={{ padding: '1.25rem', borderRadius: '16px' }}>
                    <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', marginBottom: '4px' }}>Department</span>
                    <span style={{ fontWeight: '800', fontSize: '0.95rem' }}>{userData?.department || '—'}</span>
                  </div>
                </div>
              </div>
            </section>

            <section className="neo-raised" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
                <div className="neo-inset" style={{ padding: '8px', borderRadius: '10px', color: 'var(--primary)' }}>
                  <Timer size={20} />
                </div>
                <h2 style={{ fontSize: '1.1rem', fontWeight: '800' }}>Session Activity</h2>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="neo-inset" style={{ padding: '1.25rem', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase' }}>Last Sign In</span>
                  <span style={{ fontWeight: '800', fontSize: '1rem', color: 'var(--primary)' }}>{sessionAge || 'Just now'}</span>
                </div>
                <div className="neo-inset" style={{ padding: '1.25rem', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase' }}>Status</span>
                  <span style={{ fontWeight: '800', fontSize: '1rem', color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <CheckCircle2 size={16} /> Active
                  </span>
                </div>
              </div>
            </section>

            <section className="neo-raised" style={{ padding: '1.5rem', display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '2rem' }}>
              <div className="neo-raised" style={{ width: '48px', height: '48px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
                <Calendar size={24} />
              </div>
              <div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', margin: 0 }}>Member Since</p>
                <p style={{ fontWeight: '850', fontSize: '1rem', margin: '2px 0 0', color: 'var(--text-main)' }}>
                  {userData?.createdAt?.toDate ? userData.createdAt.toDate().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}
                </p>
              </div>
            </section>

            <button
              onClick={handleSignOut}
              className="neo-raised"
              style={{ 
                width: '100%', 
                padding: '1rem', 
                borderRadius: '16px', 
                background: 'var(--surface)', 
                color: 'var(--error)', 
                cursor: 'pointer', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                gap: '0.75rem', 
                fontSize: '0.95rem', 
                fontWeight: '800', 
                transition: 'var(--transition)',
                border: 'none'
              }}
            >
              <LogOut size={20} /> Sign Out
            </button>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="animate-slide-up">
            <section className="neo-raised" style={{ padding: '2rem', marginBottom: '2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <h2 style={{ fontSize: '1.2rem', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div className="neo-inset" style={{ padding: '8px', borderRadius: '10px', color: 'var(--primary)' }}>
                    <Edit3 size={18} />
                  </div> 
                  {t('profile_edit')}
                </h2>
                {!isEditing ? (
                  <button className="neo-raised" onClick={() => setIsEditing(true)} style={{ background: 'var(--surface)', border: 'none', padding: '8px 16px', borderRadius: '12px', color: 'var(--primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', fontWeight: '700' }}>
                    <Edit3 size={16} /> Edit
                  </button>
                ) : (
                  <button className="neo-raised" onClick={() => setIsEditing(false)} style={{ background: 'var(--surface)', border: 'none', padding: '8px 16px', borderRadius: '12px', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', fontWeight: '700' }}>
                    <X size={16} /> Cancel
                  </button>
                )}
              </div>

              {isEditing ? (
                <form onSubmit={handleUpdate} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  <FormField label="Full Name" value={formData.name} onChange={e => setFormData(p => ({ ...p, name: e.target.value }))} icon={<User size={18} />} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                    <FormField label="Employee ID" value={formData.employeeId} onChange={e => setFormData(p => ({ ...p, employeeId: e.target.value }))} icon={<Shield size={18} />} />
                    <FormField label="Department" value={formData.department} onChange={e => setFormData(p => ({ ...p, department: e.target.value }))} icon={<Briefcase size={18} />} />
                  </div>
                  <button type="submit" className="btn-primary" disabled={loading} style={{ marginTop: '0.5rem', padding: '1.1rem' }}>
                    {loading ? 'Updating...' : <><Save size={20} /> {t('profile_save')}</>}
                  </button>
                </form>
              ) : (
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
                  Click the Edit button to modify your name, employee ID, or department settings.
                </p>
              )}
            </section>

            <section className="neo-raised" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
                <div className="neo-inset" style={{ padding: '8px', borderRadius: '10px', color: 'var(--primary)' }}>
                  <Palette size={20} />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.1rem', fontWeight: '800' }}>{t('profile_appearance')}</h2>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '600', textTransform: 'capitalize' }}>
                    {theme} theme active
                  </p>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                {[
                  { key: 'light',     label: t('profile_theme_light'),     bg: '#e8eaf0', color: '#6366f1', dot: '#6366f1' },
                  { key: 'dark',      label: t('profile_theme_dark'),      bg: '#1e1e24', color: '#a5b4fc', dot: '#6366f1' },
                  { key: 'blue',      label: t('profile_theme_blue'),      bg: '#0f2044', color: '#60a5fa', dot: '#3b82f6' },
                  { key: 'corporate', label: t('profile_theme_corporate'), bg: '#1c1c1c', color: '#e5e7eb', dot: '#f59e0b' },
                ].map(th => (
                  <button
                    key={th.key}
                    onClick={() => setTheme(th.key)}
                    style={{
                      padding: '0.85rem',
                      borderRadius: '14px',
                      border: theme === th.key ? `2px solid ${th.dot}` : '2px solid transparent',
                      background: th.bg,
                      cursor: 'pointer',
                      display: 'flex', alignItems: 'center', gap: '0.6rem',
                      boxShadow: theme === th.key ? `0 0 0 3px ${th.dot}33` : 'var(--shadow-raised)',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: th.dot, flexShrink: 0 }} />
                    <span style={{ color: th.color, fontWeight: '800', fontSize: '0.82rem' }}>{th.label}</span>
                    {theme === th.key && <span style={{ marginLeft: 'auto', color: th.dot, fontSize: '0.7rem' }}>✓</span>}
                  </button>
                ))}
              </div>
            </section>

            <section className="neo-raised" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div className="neo-inset" style={{ padding: '8px', borderRadius: '10px', color: 'var(--primary)', fontSize: '1rem' }}>
                    🌐
                  </div>
                  <div>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800' }}>{t('profile_language')}</h2>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '600' }}>
                      {lang === 'en' ? 'English' : lang === 'hi' ? 'हिंदी (Hindi)' : 'ಕನ್ನಡ (Kannada)'}
                    </p>
                  </div>
                </div>
                <div className="neo-inset" style={{ display: 'flex', gap: '4px', padding: '4px', borderRadius: '12px' }}>
                  {[
                    { code: 'en', label: 'EN' },
                    { code: 'hi', label: 'हिंदी' },
                    { code: 'kn', label: 'ಕನ್ನಡ' },
                  ].map(l => (
                    <button
                      key={l.code}
                      onClick={() => { if (lang !== l.code) setLang(l.code); }}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        border: 'none',
                        background: lang === l.code ? 'var(--primary)' : 'transparent',
                        color: lang === l.code ? '#fff' : 'var(--text-muted)',
                        fontWeight: '800', fontSize: '0.78rem',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>



            <section className="neo-raised" style={{ padding: '2rem', marginBottom: '2rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
                <div className="neo-inset" style={{ padding: '8px', borderRadius: '10px', color: 'var(--primary)' }}>
                  <Key size={20} />
                </div>
                <h2 style={{ fontSize: '1.1rem', fontWeight: '800' }}>{t('profile_password')}</h2>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.5rem', lineHeight: '1.4' }}>
                Need to change your password? Click below to send a secure password reset link to your registered email address: <strong style={{ color: 'var(--text-main)' }}>{currentUser?.email}</strong>.
              </p>
              <button 
                onClick={handleProfilePasswordReset}
                disabled={resetLoading}
                className="neo-raised"
                style={{ 
                  width: '100%', 
                  padding: '1rem', 
                  borderRadius: '16px', 
                  background: 'var(--surface)', 
                  color: 'var(--primary)', 
                  cursor: resetLoading ? 'not-allowed' : 'pointer', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center', 
                  gap: '0.75rem', 
                  fontSize: '0.95rem', 
                  fontWeight: '800', 
                  border: 'none',
                  transition: 'var(--transition)',
                  opacity: resetLoading ? 0.6 : 1
                }}
              >
                {resetLoading ? (
                  <div style={{ width: '20px', height: '20px', border: '2px solid var(--primary)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                ) : (
                  <Mail size={20} />
                )}
                Send Reset Email
              </button>
            </section>
          </div>
        )}

      </div>
    </div>
  );
};

const FormField = ({ label, value, onChange, icon }) => (
  <div style={{ position: 'relative' }}>
    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.75rem', marginLeft: '0.5rem' }}>{label}</label>
    <div style={{ position: 'relative' }}>
      {icon && <div style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--primary)', opacity: 0.8 }}>{icon}</div>}
      <input 
        type="text" 
        className="input-field" 
        style={{ paddingLeft: icon ? '3rem' : '1.25rem' }} 
        value={value} 
        onChange={onChange} 
        required 
      />
    </div>
  </div>
);


export default Profile;
