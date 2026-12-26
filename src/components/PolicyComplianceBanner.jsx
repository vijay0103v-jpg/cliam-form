import React, { useState } from 'react';
import { 
  ShieldCheck, ShieldAlert, AlertTriangle, Info, 
  Receipt, ChevronDown, ChevronUp, CheckCircle2, 
  XCircle, Sparkles, Paperclip, AlertCircle
} from 'lucide-react';

const PolicyComplianceBanner = ({
  compliance,
  onAttachReceipt,
  hasReceipt = false
}) => {
  const [showRulesDrawer, setShowRulesDrawer] = useState(false);

  if (!compliance) return null;

  const {
    status = 'info',
    badgeText = 'Policy Check',
    primaryMessage = '',
    actionRequired = null,
    rules = [],
    dailyBudget = null,
  } = compliance;

  // Theme palettes based on status
  const configMap = {
    compliant: {
      bg: 'rgba(16, 185, 129, 0.08)',
      border: 'rgba(16, 185, 129, 0.3)',
      text: 'var(--success, #10b981)',
      icon: <ShieldCheck size={20} className="shrink-0" />,
      badgeBg: 'rgba(16, 185, 129, 0.18)',
    },
    warning: {
      bg: 'rgba(245, 158, 11, 0.08)',
      border: 'rgba(245, 158, 11, 0.35)',
      text: 'var(--warning, #f59e0b)',
      icon: <AlertTriangle size={20} className="shrink-0" />,
      badgeBg: 'rgba(245, 158, 11, 0.18)',
    },
    blocked: {
      bg: 'rgba(239, 68, 68, 0.08)',
      border: 'rgba(239, 68, 68, 0.35)',
      text: 'var(--error, #ef4444)',
      icon: <ShieldAlert size={20} className="shrink-0" />,
      badgeBg: 'rgba(239, 68, 68, 0.18)',
    },
    info: {
      bg: 'rgba(99, 102, 241, 0.06)',
      border: 'rgba(99, 102, 241, 0.2)',
      text: 'var(--primary, #6366f1)',
      icon: <Sparkles size={20} className="shrink-0" />,
      badgeBg: 'rgba(99, 102, 241, 0.15)',
    }
  };

  const theme = configMap[status] || configMap.info;

  return (
    <div 
      className="neo-inset"
      style={{
        borderRadius: '16px',
        padding: '1.1rem 1.25rem',
        background: theme.bg,
        border: `1.5px solid ${theme.border}`,
        transition: 'var(--transition)',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      {/* Header Bar */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <div style={{ color: theme.text, display: 'flex', alignItems: 'center' }}>
            {theme.icon}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: '800', letterSpacing: '0.05em', textTransform: 'uppercase', color: theme.text, background: theme.badgeBg, padding: '2px 8px', borderRadius: '6px' }}>
                {badgeText}
              </span>
              {dailyBudget && (
                <span style={{ fontSize: '0.7rem', fontWeight: '700', color: dailyBudget.isExceeded ? 'var(--warning)' : 'var(--text-muted)' }}>
                  Food: ₹{dailyBudget.newTotal.toLocaleString('en-IN')} / ₹{dailyBudget.limit.toLocaleString('en-IN')}
                </span>
              )}
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-main)', lineHeight: 1.4 }}>
              {primaryMessage}
            </p>
          </div>
        </div>

        {/* Action button if receipt is missing or exception needed */}
        {actionRequired === 'attach_receipt' && !hasReceipt && onAttachReceipt && (
          <button
            type="button"
            onClick={onAttachReceipt}
            className="btn-primary"
            style={{
              padding: '0.4rem 0.85rem',
              fontSize: '0.75rem',
              fontWeight: '800',
              background: 'var(--primary)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              boxShadow: '0 4px 12px rgba(99,102,241,0.3)',
              cursor: 'pointer'
            }}
          >
            <Paperclip size={14} /> Attach Receipt Now
          </button>
        )}
      </div>

      {/* Daily Budget Utilization Meter (for Food) */}
      {dailyBudget && (
        <div style={{ marginTop: '0.85rem', paddingTop: '0.75rem', borderTop: `1px solid ${theme.border}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px' }}>
            <span>Daily Lunch Allowance Utilization</span>
            <span style={{ color: dailyBudget.isExceeded ? 'var(--warning)' : 'var(--text-main)' }}>
              {dailyBudget.percent}% {dailyBudget.isExceeded ? '(Over Allowance)' : ''}
            </span>
          </div>
          <div style={{ width: '100%', height: '6px', background: 'rgba(0,0,0,0.06)', borderRadius: '999px', overflow: 'hidden' }}>
            <div 
              style={{ 
                width: `${Math.min(100, dailyBudget.percent)}%`, 
                height: '100%', 
                background: dailyBudget.isExceeded 
                  ? 'linear-gradient(90deg, #f59e0b, #ef4444)' 
                  : 'linear-gradient(90deg, #10b981, #6366f1)',
                borderRadius: '999px',
                transition: 'width 0.4s ease'
              }} 
            />
          </div>
        </div>
      )}

      {/* Checklist Pills */}
      {rules.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.85rem' }}>
          {rules.map((rule) => {
            const isPass = rule.passed;
            const isError = rule.severity === 'error';
            const isWarning = rule.severity === 'warning';
            
            let pillColor = 'var(--text-muted)';
            let pillBorder = 'rgba(0,0,0,0.08)';
            let pillBg = 'var(--surface)';

            if (isError) {
              pillColor = 'var(--error)';
              pillBorder = 'rgba(239, 68, 68, 0.3)';
              pillBg = 'rgba(239, 68, 68, 0.08)';
            } else if (isWarning) {
              pillColor = 'var(--warning)';
              pillBorder = 'rgba(245, 158, 11, 0.3)';
              pillBg = 'rgba(245, 158, 11, 0.08)';
            } else if (isPass && rule.severity === 'success') {
              pillColor = 'var(--success)';
              pillBorder = 'rgba(16, 185, 129, 0.3)';
              pillBg = 'rgba(16, 185, 129, 0.08)';
            }

            return (
              <div
                key={rule.id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  fontSize: '0.7rem',
                  fontWeight: '700',
                  color: pillColor,
                  background: pillBg,
                  border: `1px solid ${pillBorder}`,
                }}
              >
                {isError ? (
                  <XCircle size={12} color="var(--error)" />
                ) : isWarning ? (
                  <AlertCircle size={12} color="var(--warning)" />
                ) : (
                  <CheckCircle2 size={12} color="var(--success)" />
                )}
                <span>{rule.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Drawer Toggle */}
      {rules.length > 0 && (
        <div style={{ marginTop: '0.6rem', textAlign: 'right' }}>
          <button
            type="button"
            onClick={() => setShowRulesDrawer(prev => !prev)}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '0.72rem',
              fontWeight: '700',
              color: 'var(--primary)',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
              padding: '2px 6px'
            }}
          >
            {showRulesDrawer ? 'Hide policy rule breakdown' : 'View policy rule breakdown'}
            {showRulesDrawer ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
      )}

      {/* Detailed Rules Inspector */}
      {showRulesDrawer && (
        <div 
          className="neo-raised"
          style={{
            marginTop: '0.75rem',
            padding: '1rem',
            borderRadius: '12px',
            background: 'var(--surface)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem'
          }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)', marginBottom: '2px' }}>
            Company Expense Policy Evaluation
          </div>
          {rules.map(rule => (
            <div 
              key={rule.id}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.6rem',
                padding: '0.5rem 0',
                borderBottom: '1px solid var(--border-soft, rgba(0,0,0,0.05))',
                fontSize: '0.78rem'
              }}
            >
              <div style={{ marginTop: '2px' }}>
                {rule.severity === 'error' ? (
                  <XCircle size={15} color="var(--error)" />
                ) : rule.severity === 'warning' ? (
                  <AlertTriangle size={15} color="var(--warning)" />
                ) : (
                  <CheckCircle2 size={15} color="var(--success)" />
                )}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: '700', color: 'var(--text-main)' }}>
                  {rule.message}
                </div>
                {rule.detail && (
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px', lineHeight: 1.35 }}>
                    {rule.detail}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PolicyComplianceBanner;
