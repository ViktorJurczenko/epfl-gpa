import { useEffect, useState } from 'react';

export type Theme = 'light' | 'dark';

/**
 * The light/dark theme, remembered across visits in localStorage. Bootstrap
 * 5.3 switches the colours from the data-bs-theme attribute on <html> (see
 * the [data-bs-theme] blocks in global.css); this hook only sets it.
 */
export function useTheme(): { theme: Theme; toggleTheme: () => void } {
  const [theme, setTheme] = useState<Theme>(() =>
    localStorage.getItem('theme') === 'dark' ? 'dark' : 'light',
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  return { theme, toggleTheme };
}
