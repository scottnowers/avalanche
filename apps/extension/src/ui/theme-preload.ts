/**
 * Applies the saved theme before first paint, so the dark theme does not flash
 * light. Reads the localStorage mirror written by components/theme.ts.
 */
try {
  if (localStorage.getItem('avalanche-theme') === 'glados') {
    document.documentElement.setAttribute('data-theme', 'glados');
  }
} catch {
  // storage unavailable: the app applies the theme once settings load
}
