import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { STAFF_THEME_STORAGE_KEY, readStaffDarkModePreference } from '../utils/staffTheme';

export { STAFF_THEME_STORAGE_KEY, readStaffDarkModePreference };

const StaffThemeContext = createContext({
  isDarkMode: false,
  toggleDarkMode: () => {},
  setDarkMode: () => {},
});

/**
 * Provides dark mode state and persistence for the Staff Portal.
 */
export function StaffThemeProvider({ children }) {
  const [isDarkMode, setIsDarkMode] = useState(() => readStaffDarkModePreference());

  const setDarkMode = useCallback((nextValue) => {
    setIsDarkMode((prev) => {
      const resolved = typeof nextValue === 'function' ? nextValue(prev) : Boolean(nextValue);
      try {
        window.localStorage.setItem(STAFF_THEME_STORAGE_KEY, String(resolved));
      } catch {
        // Ignore storage write errors (e.g. private browsing)
      }
      return resolved;
    });
  }, []);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => !prev);
  }, [setDarkMode]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.add('staff-portal-dark');
    } else {
      root.classList.remove('staff-portal-dark');
    }
    return () => {
      root.classList.remove('staff-portal-dark');
    };
  }, [isDarkMode]);

  return (
    <StaffThemeContext.Provider value={{ isDarkMode, toggleDarkMode, setDarkMode }}>
      {children}
    </StaffThemeContext.Provider>
  );
}

export function useStaffTheme() {
  return useContext(StaffThemeContext);
}
