import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

export const useTheme = () => useContext(ThemeContext);

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(() => {
    // Check local storage or system preference on initial load
    const savedTheme = localStorage.getItem('claimora_theme_v2');
    if (savedTheme) {
      return savedTheme;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    // Remove all previous theme classes
    root.classList.remove('dark-theme', 'blue-theme', 'corporate-theme');
    
    if (theme === 'dark') {
      root.classList.add('dark-theme');
      root.style.colorScheme = 'dark';
    } else if (theme === 'blue') {
      root.classList.add('blue-theme');
      root.style.colorScheme = 'dark';
    } else if (theme === 'corporate') {
      root.classList.add('corporate-theme');
      root.style.colorScheme = 'dark';
    } else {
      root.style.colorScheme = 'light'; // Light theme has no extra class
    }
    
    // Fallback variable bindings (for backwards compatibility across components reading isDarkMode)
    localStorage.setItem('claimora_theme_v2', theme);
  }, [theme]);

  // Backward-compatible for toggleTheme usage in simple places
  const toggleTheme = () => {
    const cycle = ['light', 'dark', 'blue', 'corporate'];
    setTheme(prev => {
      const idx = cycle.indexOf(prev);
      return cycle[(idx + 1) % cycle.length];
    });
  };

  const isDarkMode = theme !== 'light';

  return (
    <ThemeContext.Provider value={{ theme, setTheme, isDarkMode, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};
