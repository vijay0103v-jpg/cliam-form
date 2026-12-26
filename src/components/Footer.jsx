import React from 'react';

const Footer = ({ style = {} }) => {
  return (
    <footer style={{ 
      marginTop: '6rem', 
      paddingTop: '2rem', 
      paddingBottom: '2rem', 
      borderTop: '1px solid rgba(120, 130, 150, 0.2)',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      fontSize: '0.8rem',
      color: 'var(--text-muted)',
      fontWeight: '500',
      width: '100%',
      maxWidth: '1200px',
      margin: '6rem auto 0 auto',
      gap: '1.5rem',
      ...style
    }} className="flex-stack-mobile">
      <div style={{ textAlign: 'center' }}>
        © 2026 Developed by <span style={{ color: 'var(--primary)', fontWeight: '700' }}>Vijay V</span>. All Rights Reserved.
      </div>
      <div style={{ display: 'flex', gap: '2rem', justifyContent: 'center' }}>
        <span style={{ cursor: 'pointer', transition: 'var(--transition)' }} onMouseOver={(e) => e.target.style.color = 'var(--primary)'} onMouseOut={(e) => e.target.style.color = 'inherit'}>Privacy Policy</span>
        <span style={{ cursor: 'pointer', transition: 'var(--transition)' }} onMouseOver={(e) => e.target.style.color = 'var(--primary)'} onMouseOut={(e) => e.target.style.color = 'inherit'}>Terms of Service</span>
      </div>
    </footer>
  );
};

export default Footer;
