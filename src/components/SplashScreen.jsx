import React, { useEffect, useState } from 'react';

const SplashScreen = ({ onFinish }) => {
  const [phase, setPhase] = useState('enter'); // enter → hold → exit

  useEffect(() => {
    // Phase 1: animate in (0–600ms)
    // Phase 2: hold (600ms–2400ms)
    // Phase 3: animate out (2400ms–3000ms)
    const holdTimer = setTimeout(() => setPhase('exit'), 2400);
    const exitTimer = setTimeout(() => onFinish(), 3000);
    return () => {
      clearTimeout(holdTimer);
      clearTimeout(exitTimer);
    };
  }, [onFinish]);

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      zIndex: 99999,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 40%, #0f3460 100%)',
      opacity: phase === 'exit' ? 0 : 1,
      transition: phase === 'exit' ? 'opacity 0.6s cubic-bezier(0.4, 0, 0.2, 1)' : 'opacity 0.4s ease',
      pointerEvents: phase === 'exit' ? 'none' : 'all',
    }}>

      {/* Animated background rings */}
      <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
        {[300, 500, 700, 900].map((size, i) => (
          <div key={i} style={{
            position: 'absolute',
            width: `${size}px`,
            height: `${size}px`,
            border: '1px solid rgba(99,102,241,0.12)',
            borderRadius: '50%',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            animation: `splashRing 3s ease-out ${i * 0.2}s infinite`,
          }} />
        ))}
      </div>

      {/* Main logo container */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '1.5rem',
        animation: 'splashLogoIn 0.7s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards',
      }}>

        {/* Claimora App Icon with glowing effect */}
        <div style={{
          width: '104px',
          height: '104px',
          borderRadius: '26px',
          overflow: 'hidden',
          boxShadow: '0 0 60px rgba(99,102,241,0.5), 0 0 120px rgba(99,102,241,0.2), 0 24px 48px rgba(0,0,0,0.4)',
          animation: 'splashPulse 2s ease-in-out 0.6s infinite',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#fff'
        }}>
          <img src="/logo.png" alt="Claimora" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>

        {/* App name */}
        <div style={{ textAlign: 'center' }}>
          <h1 style={{
            fontSize: '2.75rem',
            fontWeight: '900',
            letterSpacing: '-1.5px',
            color: '#fff',
            margin: 0,
            lineHeight: 1,
            animation: 'splashTextIn 0.6s ease 0.2s both',
          }}>
            CLAIMORA
          </h1>
          <p style={{
            fontSize: '0.85rem',
            color: 'rgba(255,255,255,0.5)',
            fontWeight: '600',
            letterSpacing: '3px',
            textTransform: 'uppercase',
            marginTop: '0.5rem',
            animation: 'splashTextIn 0.6s ease 0.4s both',
          }}>
            Expense Management
          </p>
        </div>

        {/* Loading bar */}
        <div style={{
          width: '160px',
          height: '3px',
          background: 'rgba(255,255,255,0.1)',
          borderRadius: '99px',
          overflow: 'hidden',
          marginTop: '0.5rem',
          animation: 'splashTextIn 0.6s ease 0.5s both',
        }}>
          <div style={{
            height: '100%',
            background: 'linear-gradient(90deg, #6366f1, #a78bfa)',
            borderRadius: '99px',
            animation: 'splashBar 2s ease 0.5s forwards',
          }} />
        </div>
      </div>

      {/* Version tag */}
      <p style={{
        position: 'absolute',
        bottom: '2rem',
        color: 'rgba(255,255,255,0.2)',
        fontSize: '0.7rem',
        fontWeight: '600',
        letterSpacing: '1px',
        animation: 'splashTextIn 0.6s ease 0.6s both',
      }}>
        v2.0 · Powered by Firebase
      </p>

      <style>{`
        @keyframes splashLogoIn {
          from { opacity: 0; transform: scale(0.7) translateY(30px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes splashTextIn {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes splashPulse {
          0%, 100% { box-shadow: 0 0 60px rgba(99,102,241,0.5), 0 0 120px rgba(99,102,241,0.2), 0 24px 48px rgba(0,0,0,0.4); }
          50%       { box-shadow: 0 0 80px rgba(99,102,241,0.7), 0 0 160px rgba(99,102,241,0.3), 0 24px 48px rgba(0,0,0,0.4); }
        }
        @keyframes splashBar {
          from { width: 0%; }
          to   { width: 100%; }
        }
        @keyframes splashRing {
          0%   { opacity: 0.4; transform: translate(-50%, -50%) scale(0.95); }
          50%  { opacity: 0.1; transform: translate(-50%, -50%) scale(1.05); }
          100% { opacity: 0.4; transform: translate(-50%, -50%) scale(0.95); }
        }
      `}</style>
    </div>
  );
};

export default SplashScreen;
