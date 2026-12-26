import React from 'react';

/**
 * Skeleton pulse placeholder for loading states.
 * Usage: <SkeletonLoader type="card" /> <SkeletonLoader type="list" count={3} />
 */

const SkeletonLine = ({ width = '100%', height = '14px', style = {} }) => (
  <div style={{
    width, height,
    borderRadius: '6px',
    background: 'linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.09) 50%, rgba(255,255,255,0.04) 75%)',
    backgroundSize: '200% 100%',
    animation: 'skeleton 1.6s ease-in-out infinite',
    ...style,
  }} />
);

const SkeletonCard = () => (
  <div style={{
    background: 'var(--glass-bg)',
    backdropFilter: 'blur(8px)',
    border: '1px solid var(--glass-border)',
    borderRadius: 'var(--radius-md)',
    padding: '1.25rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1 }}>
        <SkeletonLine width="55%" height="16px" />
        <SkeletonLine width="35%" height="12px" />
      </div>
      <SkeletonLine width="80px" height="28px" style={{ borderRadius: '20px' }} />
    </div>
    <SkeletonLine width="100%" height="1px" style={{ background: 'var(--border)', animation: 'none' }} />
    <div style={{ display: 'flex', gap: '1rem' }}>
      <SkeletonLine width="30%" height="12px" />
      <SkeletonLine width="40%" height="12px" />
    </div>
  </div>
);

const SkeletonKPI = () => (
  <div style={{
    background: 'var(--glass-bg)',
    backdropFilter: 'blur(8px)',
    border: '1px solid var(--glass-border)',
    borderRadius: 'var(--radius-md)',
    padding: '1.25rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  }}>
    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
      <SkeletonLine width="60%" height="13px" />
      <SkeletonLine width="36px" height="36px" style={{ borderRadius: '10px' }} />
    </div>
    <SkeletonLine width="50%" height="28px" />
    <SkeletonLine width="80px" height="11px" />
  </div>
);

const SkeletonLoader = ({ type = 'card', count = 1 }) => {
  const items = Array.from({ length: count });

  if (type === 'kpi') {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem' }}>
        {items.map((_, i) => <SkeletonKPI key={i} />)}
      </div>
    );
  }

  if (type === 'list') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {items.map((_, i) => <SkeletonCard key={i} />)}
      </div>
    );
  }

  return <SkeletonCard />;
};

export default SkeletonLoader;
