import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

/**
 * Animated enterprise KPI card.
 *
 * @param {string} label - Card title
 * @param {string|number} value - Primary value displayed
 * @param {string} subtitle - Small text below value
 * @param {React.ReactNode} icon - Lucide icon component
 * @param {string} iconColor - Icon/gradient color (hex or CSS var)
 * @param {string} iconBg - Icon background gradient
 * @param {number} trend - Positive = up, negative = down, 0 = flat (optional)
 * @param {string} trendLabel - Text next to trend arrow (e.g. "vs last month")
 * @param {boolean} danger - Highlight card red (for warnings/flags)
 */
const KPICard = ({
  label,
  value,
  subtitle,
  icon,
  iconBg = 'linear-gradient(135deg, var(--primary), var(--accent))',
  trend,
  trendLabel,
  danger = false,
  onClick,
}) => {
  const hasTrend = trend !== undefined && trend !== null;
  const trendColor = trend > 0 ? 'var(--success)' : trend < 0 ? 'var(--error)' : 'var(--text-muted)';
  const TrendIcon = trend > 0 ? TrendingUp : trend < 0 ? TrendingDown : Minus;

  return (
    <div
      onClick={onClick}
      className={`neo-raised ${onClick ? 'neo-raised-hover' : ''}`}
      style={{
        padding: '1.5rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        transition: 'var(--transition)',
        cursor: onClick ? 'pointer' : 'default',
        border: danger ? '2px solid var(--error)' : 'none',
        position: 'relative',
        overflow: 'hidden',
        boxShadow: danger ? '0 0 15px rgba(220, 38, 38, 0.15), var(--shadow-raised)' : 'var(--shadow-raised)'
      }}
    >
      {/* Top row: label + icon */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <p style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          {label}
        </p>
        {icon && (
          <div className="neo-raised" style={{
            width: '38px', height: '38px',
            borderRadius: '10px',
            background: danger ? 'rgba(239,68,68,0.1)' : 'var(--surface)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
            boxShadow: 'var(--shadow-raised)'
          }}>
            {React.cloneElement(icon, {
              size: 20,
              color: danger ? 'var(--error)' : 'var(--primary)',
            })}
          </div>
        )}
      </div>

      {/* Value */}
      <p style={{
        fontSize: '1.85rem',
        fontWeight: '900',
        lineHeight: 1,
        color: danger ? 'var(--error)' : 'var(--text-main)',
        letterSpacing: '-0.03em',
        margin: '0.25rem 0'
      }}>
        {value}
      </p>

      {/* Bottom: subtitle + trend */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto' }}>
        {subtitle && (
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '600', lineHeight: '1.4' }}>{subtitle}</p>
        )}
        {hasTrend && (
          <div className="neo-inset" style={{ 
            display: 'flex', alignItems: 'center', gap: '4px', 
            color: trendColor, fontSize: '0.75rem', fontWeight: '800',
            padding: '4px 8px', borderRadius: '8px'
          }}>
            <TrendIcon size={12} strokeWidth={3} />
            <span>{Math.abs(trend)}%</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default KPICard;
