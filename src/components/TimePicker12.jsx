import React from 'react';
import { Clock } from 'lucide-react';

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

/**
 * Parses time strings in 12h ("09:30 AM") or 24h ("18:30") format
 * into { hour: "09", minute: "30", period: "AM" }
 */
export function parse12HourTime(timeStr, defaultHour = '09', defaultMinute = '00', defaultPeriod = 'AM') {
  if (!timeStr) {
    return { hour: defaultHour, minute: defaultMinute, period: defaultPeriod };
  }

  // Check 12-hour format with AM/PM (e.g., "09:30 AM" or "9:30pm")
  const match12 = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (match12) {
    let h = parseInt(match12[1], 10);
    if (h < 1) h = 12;
    if (h > 12) h = 12;
    return {
      hour: String(h).padStart(2, '0'),
      minute: match12[2].padStart(2, '0'),
      period: match12[3].toUpperCase()
    };
  }

  // Check 24-hour format (e.g., "14:30" or "09:00")
  const match24 = timeStr.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    let h = parseInt(match24[1], 10);
    const m = match24[2].padStart(2, '0');
    const period = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return {
      hour: String(h).padStart(2, '0'),
      minute: m,
      period
    };
  }

  return { hour: defaultHour, minute: defaultMinute, period: defaultPeriod };
}

const TimePicker12 = ({ 
  label, 
  value, 
  onChange, 
  required = false,
  defaultHour = '09',
  defaultMinute = '00',
  defaultPeriod = 'AM'
}) => {
  const { hour, minute, period } = parse12HourTime(value, defaultHour, defaultMinute, defaultPeriod);

  const updateTime = (newHour, newMinute, newPeriod) => {
    onChange(`${newHour}:${newMinute} ${newPeriod}`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
      <label style={{ 
        display: 'flex', 
        alignItems: 'center', 
        gap: '0.35rem', 
        fontSize: '0.72rem', 
        fontWeight: '800', 
        color: 'var(--text-muted)', 
        textTransform: 'uppercase', 
        letterSpacing: '0.04em' 
      }}>
        <Clock size={13} color="var(--primary)" />
        {label} {required && <span style={{ color: 'var(--error)' }}>*</span>}
      </label>

      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        gap: '0.35rem', 
        background: 'var(--bg-dark)', 
        padding: '0.35rem 0.5rem', 
        borderRadius: '12px',
        border: '1px solid var(--border-soft)',
        boxShadow: 'var(--shadow-inset)'
      }}>
        {/* Hour Select (01 - 12) */}
        <select
          value={hour}
          onChange={e => updateTime(e.target.value, minute, period)}
          aria-label={`${label} Hour`}
          style={{
            flex: '1 1 0',
            minWidth: '40px',
            padding: '0.45rem 0.2rem',
            borderRadius: '8px',
            border: 'none',
            background: 'var(--surface)',
            color: 'var(--text-main)',
            fontWeight: '800',
            fontSize: '0.9rem',
            textAlign: 'center',
            cursor: 'pointer'
          }}
        >
          {HOURS.map(h => (
            <option key={h} value={h} style={{ background: 'var(--surface)', color: 'var(--text-main)' }}>
              {h}
            </option>
          ))}
        </select>

        <span style={{ fontWeight: '800', color: 'var(--text-muted)', fontSize: '1rem', userSelect: 'none' }}>:</span>

        {/* Minute Select (00 - 59) */}
        <select
          value={minute}
          onChange={e => updateTime(hour, e.target.value, period)}
          aria-label={`${label} Minute`}
          style={{
            flex: '1 1 0',
            minWidth: '40px',
            padding: '0.45rem 0.2rem',
            borderRadius: '8px',
            border: 'none',
            background: 'var(--surface)',
            color: 'var(--text-main)',
            fontWeight: '800',
            fontSize: '0.9rem',
            textAlign: 'center',
            cursor: 'pointer'
          }}
        >
          {MINUTES.map(m => (
            <option key={m} value={m} style={{ background: 'var(--surface)', color: 'var(--text-main)' }}>
              {m}
            </option>
          ))}
        </select>

        {/* AM / PM Segmented Control */}
        <div style={{ 
          display: 'flex', 
          background: 'var(--surface)', 
          padding: '2px', 
          borderRadius: '8px',
          gap: '2px'
        }}>
          <button
            type="button"
            onClick={() => updateTime(hour, minute, 'AM')}
            style={{
              border: 'none',
              padding: '0.4rem 0.55rem',
              borderRadius: '6px',
              fontWeight: '800',
              fontSize: '0.72rem',
              cursor: 'pointer',
              background: period === 'AM' ? 'var(--primary)' : 'transparent',
              color: period === 'AM' ? '#ffffff' : 'var(--text-muted)',
              transition: 'var(--transition)'
            }}
          >
            AM
          </button>
          <button
            type="button"
            onClick={() => updateTime(hour, minute, 'PM')}
            style={{
              border: 'none',
              padding: '0.4rem 0.55rem',
              borderRadius: '6px',
              fontWeight: '800',
              fontSize: '0.72rem',
              cursor: 'pointer',
              background: period === 'PM' ? 'var(--primary)' : 'transparent',
              color: period === 'PM' ? '#ffffff' : 'var(--text-muted)',
              transition: 'var(--transition)'
            }}
          >
            PM
          </button>
        </div>
      </div>
    </div>
  );
};

export default TimePicker12;
