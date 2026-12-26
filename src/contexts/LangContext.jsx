/**
 * LangContext.jsx
 * Provides app-wide language switching between English, Hindi, and Kannada.
 */
import React, { createContext, useContext, useState, useCallback } from 'react';
import { translations } from '../data/translations';

const LangContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useLang = () => useContext(LangContext);

const LANGS = ['en', 'hi', 'kn'];

export const LangProvider = ({ children }) => {
  const [lang, setLangState] = useState(() => {
    return localStorage.getItem('claimora_lang') || 'en';
  });

  const setLang = useCallback((newLang) => {
    setLangState(prev => {
      const targetLang = typeof newLang === 'function' ? newLang(prev) : newLang;
      if (LANGS.includes(targetLang)) {
        localStorage.setItem('claimora_lang', targetLang);
        return targetLang;
      }
      return prev;
    });
  }, []);

  const toggleLang = useCallback(() => {
    setLangState(prev => {
      const idx = LANGS.indexOf(prev);
      const nextLang = LANGS[(idx + 1) % LANGS.length];
      localStorage.setItem('claimora_lang', nextLang);
      return nextLang;
    });
  }, []);

  // Translation function — returns key string if not found
  const t = useCallback((key) => translations[lang]?.[key] || translations['en']?.[key] || key, [lang]);

  return (
    <LangContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LangContext.Provider>
  );
};
