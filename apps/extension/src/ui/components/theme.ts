/** Applies the theme and mirrors it to localStorage for pre-paint reads. */
export function applyTheme(theme: 'standard' | 'glados'): void {
  if (theme === 'glados') {
    document.documentElement.setAttribute('data-theme', 'glados');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
  try {
    localStorage.setItem('avalanche-theme', theme);
  } catch {
    // pre-paint convenience only
  }
}
