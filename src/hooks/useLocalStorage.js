import { useState, useEffect } from 'react';

/**
 * Custom hook for persisting state to localStorage.
 * Ideal for draft saving form data between sessions.
 *
 * @param {string} key - localStorage key
 * @param {*} initialValue - fallback value if key doesn't exist
 */
export function useLocalStorage(key, initialValue) {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch {
      return initialValue;
    }
  });

  const setValue = (value) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      if (valueToStore === null || valueToStore === undefined) {
        window.localStorage.removeItem(key);
      } else {
        window.localStorage.setItem(key, JSON.stringify(valueToStore));
      }
    } catch (err) {
      console.warn(`useLocalStorage: Failed to set "${key}"`, err);
    }
  };

  const removeValue = () => {
    try {
      window.localStorage.removeItem(key);
      setStoredValue(initialValue);
    } catch (err) {
      console.warn(`useLocalStorage: Failed to remove "${key}"`, err);
    }
  };

  return [storedValue, setValue, removeValue];
}
