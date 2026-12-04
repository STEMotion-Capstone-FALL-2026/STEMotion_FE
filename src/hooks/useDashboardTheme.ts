import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'stemotion-dashboard-theme';

function readInitialDark(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // Ignore storage access failures in restricted environments
  }
  return document.documentElement.classList.contains('dark');
}

export function useDashboardTheme() {
  const [isDark, setIsDark] = useState<boolean>(readInitialDark);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem(STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage write failures
    }
  }, [isDark]);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => !prev);
  }, []);

  return { isDark, toggleTheme };
}
