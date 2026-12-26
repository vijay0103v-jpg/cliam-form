import React, { useState, useEffect } from 'react';
import { Download, X, Smartphone, Info, Share, PlusSquare, ArrowUp, MoreVertical } from 'lucide-react';

const InstallPrompt = () => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isStandalone, setIsStandalone] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('appInstalled') === 'true' || 
           window.matchMedia('(display-mode: standalone)').matches || 
           window.navigator.standalone === true;
  });
  const [platform] = useState(() => {
    if (typeof window === 'undefined') return 'other';
    const userAgent = window.navigator.userAgent.toLowerCase();
    if (/iphone|ipad|ipod/.test(userAgent)) return 'ios';
    if (/android/.test(userAgent)) return 'android';
    return 'other';
  });

  useEffect(() => {
    if (isStandalone) return;
    // Check if app is already dismissed in this session
    const isDismissed = sessionStorage.getItem('installPromptDismissed') === 'true';
    if (isDismissed) return;

    // 1. Automatic Install Prompt (Android/Chrome)
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handler);

    // 2. Manual Fallback: If event hasn't fired in 3 seconds, show manual instructions
    const timer = setTimeout(() => {
      setShowPrompt(true);
    }, 3000);

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      clearTimeout(timer);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      console.log(`User choice: ${outcome}`);
      if (outcome === 'accepted') {
        localStorage.setItem('appInstalled', 'true');
        setIsStandalone(true);
      }
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    sessionStorage.setItem('installPromptDismissed', 'true');
    setShowPrompt(false);
  };

  if (isStandalone || !showPrompt) return null;

  return (
    <div style={{
      position: 'fixed',
      top: '5.5rem',
      left: '1.25rem',
      right: '1.25rem',
      zIndex: 1000,
      animation: 'slideDown 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards',
    }}>
      <div className="neo-raised" style={{
        padding: '1.75rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.25rem',
        position: 'relative',
        borderRadius: '24px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <div className="neo-raised" style={{
            width: '56px',
            height: '56px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            borderRadius: '16px',
            overflow: 'hidden',
            padding: '2px',
            background: '#fff'
          }}>
            <img src="/logo.png" alt="Claimora" style={{ width: '100%', height: '100%', borderRadius: '14px', objectFit: 'cover' }} />
          </div>

          <div style={{ flex: 1 }}>
            <h4 style={{ margin: 0, color: 'var(--text-main)', fontWeight: '800', fontSize: '1.2rem', letterSpacing: '-0.3px' }}>CLAIMORA</h4>
            <p style={{ margin: '0.25rem 0 0', color: 'var(--text-muted)', fontSize: '0.85rem', lineHeight: '1.5', fontWeight: '500' }}>
              Add to home screen for real-time tracking and offline access.
            </p>
          </div>

          <button 
            onClick={handleDismiss}
            className="neo-raised"
            style={{ 
              padding: '8px', 
              border: 'none', 
              color: 'var(--text-muted)', 
              cursor: 'pointer',
              borderRadius: '12px',
              transition: 'var(--transition)'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Platform Specific Content */}
        {deferredPrompt ? (
          <button 
            onClick={handleInstallClick}
            className="btn-primary"
            style={{
              padding: '1.1rem',
              borderRadius: '18px',
              fontWeight: '800',
              fontSize: '1rem',
              width: '100%'
            }}
          >
            <Download size={22} />
            Install Application
          </button>
        ) : (
          <div className="neo-inset" style={{ 
            padding: '1.25rem', 
            borderRadius: '20px'
          }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem' }}>
              <div className="neo-raised" style={{ padding: '6px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Info size={16} color="var(--primary)" />
              </div>
              <div>
                <p style={{ margin: 0, color: 'var(--text-main)', fontWeight: '800', fontSize: '0.9rem' }}>Setup Guide</p>
                <div style={{ marginTop: '0.5rem', color: 'var(--text-muted)', fontSize: '0.8rem', lineHeight: '1.6', fontWeight: '500' }}>
                  {platform === 'ios' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>1. Tap the Share icon <Share size={14} color="var(--primary)" /></div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>2. Select "Add to Home Screen" <PlusSquare size={14} color="var(--primary)" /></div>
                    </div>
                  ) : (
                    <p style={{ margin: 0 }}>Open your browser menu and select <span style={{ color: 'var(--primary)', fontWeight: '700' }}>"Install App"</span> or <span style={{ color: 'var(--primary)', fontWeight: '700' }}>"Add to Home Screen"</span>.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes slideDown {
          from { transform: translateY(-30%); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        .neo-btn-hover:active {
          box-shadow: var(--shadow-inset) !important;
          transform: scale(0.98);
        }
      `}} />
    </div>
  );
};

export default InstallPrompt;
