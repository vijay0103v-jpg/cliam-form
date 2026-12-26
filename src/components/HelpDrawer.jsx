import React, { useState, useRef } from 'react';
import { ChevronDown, ChevronUp, X, HelpCircle, BookOpen } from 'lucide-react';
import { helpContent } from '../data/helpContent';
import { useLang } from '../contexts/LangContext';

const HelpDrawer = ({ pageKey, onClose }) => {
  const { lang } = useLang();
  const [openFaq, setOpenFaq] = useState(null);
  const content = helpContent[pageKey]?.[lang] || helpContent[pageKey]?.['en'];

  if (!content) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.5)',
          backdropFilter: 'blur(4px)',
          zIndex: 9998,
          animation: 'fadeIn 0.2s ease',
        }}
      />

      {/* Drawer Panel */}
      <div style={{
        position: 'fixed',
        top: 0, right: 0, bottom: 0,
        width: 'min(420px, 100vw)',
        background: 'var(--surface)',
        boxShadow: '-8px 0 40px rgba(0,0,0,0.2)',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        animation: 'slideInRight 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
        overflowY: 'auto',
      }}>

        {/* Header */}
        <div style={{
          padding: '1.5rem',
          background: 'linear-gradient(135deg, #1a1a2e, #0f3460)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: '40px', height: '40px',
              background: 'rgba(99,102,241,0.3)',
              borderRadius: '12px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <BookOpen size={20} color="#a5b4fc" />
            </div>
            <div>
              <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.7rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '1px', margin: 0 }}>
                User Manual
              </p>
              <h2 style={{ color: '#fff', fontSize: '1rem', fontWeight: '800', margin: 0, lineHeight: 1.3 }}>
                {content.title}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.1)',
              border: 'none', color: '#fff',
              borderRadius: '10px', padding: '8px',
              cursor: 'pointer', display: 'flex', alignItems: 'center',
              flexShrink: 0,
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Intro */}
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', lineHeight: 1.6, margin: 0 }}>
            {content.intro}
          </p>
        </div>

        {/* Steps */}
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <h3 style={{ fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--primary)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <HelpCircle size={14} /> How to use
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {content.steps.map((s) => (
              <div key={s.step} style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                <div style={{
                  flexShrink: 0,
                  width: '28px', height: '28px',
                  background: 'linear-gradient(135deg, var(--primary), var(--tertiary))',
                  borderRadius: '8px',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#fff', fontWeight: '800', fontSize: '0.75rem',
                }}>
                  {s.step}
                </div>
                <div>
                  <p style={{ fontWeight: '700', fontSize: '0.85rem', margin: '0 0 2px', color: 'var(--text-main)' }}>
                    {s.title}
                  </p>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.5 }}>
                    {s.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ */}
        <div style={{ padding: '1.25rem 1.5rem', flex: 1 }}>
          <h3 style={{ fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--primary)', marginBottom: '1rem' }}>
            Frequently Asked Questions
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {content.faq.map((item, i) => (
              <div key={i}
                className="neo-raised"
                style={{ borderRadius: '12px', overflow: 'hidden' }}
              >
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  style={{
                    width: '100%', padding: '0.85rem 1rem',
                    background: 'none', border: 'none',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    cursor: 'pointer', textAlign: 'left',
                  }}
                >
                  <span style={{ fontSize: '0.82rem', fontWeight: '700', color: 'var(--text-main)', flex: 1, paddingRight: '0.5rem' }}>
                    {item.q}
                  </span>
                  {openFaq === i
                    ? <ChevronUp size={16} color="var(--primary)" />
                    : <ChevronDown size={16} color="var(--text-muted)" />
                  }
                </button>
                {openFaq === i && (
                  <div style={{ padding: '0 1rem 0.85rem', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.6, margin: '0.75rem 0 0' }}>
                      {item.a}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div style={{
          padding: '1rem 1.5rem',
          borderTop: '1px solid rgba(255,255,255,0.06)',
          textAlign: 'center',
          flexShrink: 0,
        }}>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            Need more help? Contact your system administrator.
          </p>
        </div>
      </div>

      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(100%); opacity: 0; }
          to   { transform: translateX(0); opacity: 1; }
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
      `}</style>
    </>
  );
};

export default HelpDrawer;
