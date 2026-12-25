import { useCallback, useEffect, useState } from 'react';

export type C3ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'c3_theme_mode';

function readInitialDarkMode(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark';
  } catch {
    return false;
  }
}

/**
 * Sincroniza el modo de tema (Sala Diurna / Sala Nocturna) con data-theme y localStorage.
 */
export const useThemeMode = () => {
  const [isDarkRoom, setIsDarkRoom] = useState<boolean>(readInitialDarkMode);

  useEffect(() => {
    document.documentElement.dataset.theme = isDarkRoom ? 'dark' : 'light';
    try {
      localStorage.setItem(STORAGE_KEY, isDarkRoom ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDarkRoom]);

  const toggleTheme = useCallback(() => {
    setIsDarkRoom(prev => !prev);
  }, []);

  const theme: C3ThemeMode = isDarkRoom ? 'dark' : 'light';

  return { isDarkRoom, theme, toggleTheme };
};
