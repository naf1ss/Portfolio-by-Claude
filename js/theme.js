/**
 * Light / dark theme. The site opens in dark for everyone; the visitor can switch to light with the ring in
 * the header, and that choice is remembered in this browser. Holding the toggle down
 * (or Shift + click) forgets the choice and goes back to dark.
 *
 * Loaded synchronously in <head> so a saved choice is applied before the first
 * paint (no flash of the wrong theme). The CSS does the rest: it reads
 * color-scheme, which this script sets through <html data-theme>, always set to light or dark.
 */
(function () {
  'use strict';

  const { parseTheme, resolveTheme, oppositeTheme, DEFAULT_THEME } = window.ThemeUtils;
  const STORAGE_KEY = 'theme';
  const HOLD_TO_RESET_MS = 650;
  const STATUS_VISIBLE_MS = 2200;

  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Storage can throw (private windows, blocked site data); the theme still works without it.
  function readChoice() {
    try {
      return parseTheme(localStorage.getItem(STORAGE_KEY));
    } catch (error) {
      return null;
    }
  }

  function saveChoice(theme) {
    try {
      if (theme) localStorage.setItem(STORAGE_KEY, theme);
      else localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      /* not remembered, still applied */
    }
  }

  const currentTheme = () => resolveTheme({ chosen: root.dataset.theme });

  const savedChoice = readChoice();
  root.dataset.theme = savedChoice || DEFAULT_THEME;

  // The switch is a hairline ring with one half filled (the contrast mark), and a small dot of the accent colour
  // like the one in the logo. The filled half turns over as the theme changes. Drawn in SVG, 30 x 30 units.
  const ICON =
    '<svg class="theme-icon" viewBox="0 0 30 30" aria-hidden="true" focusable="false">' +
    '<circle cx="14" cy="14" r="10" fill="none" stroke="currentColor" stroke-width="1.3"/>' +
    '<path class="theme-icon__half" d="M14 4 A10 10 0 0 1 14 24 Z" fill="currentColor"/>' +
    '<circle class="theme-icon__dot" cx="26.6" cy="26.2" r="2.3"/>' +
    '</svg>';

  function createToggle() {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'theme-toggle';
    button.setAttribute('aria-label', 'Dark mode');
    button.title = 'Switch between light and dark. Hold to go back to dark.';
    button.innerHTML = ICON;
    return button;
  }

  function reflect(button) {
    button.setAttribute('aria-pressed', String(currentTheme() === 'dark'));
  }

  /**
   * Sets the theme (null = back to the default). Going light, the new theme grows out of the window as a circle;
   * going dark, the light theme shrinks back into the window. Falls back to an instant change without view
   * transitions or with reduced motion.
   */
  function applyTheme(theme, origin) {
    const apply = () => {
      root.dataset.theme = theme || DEFAULT_THEME;
    };
    if (!document.startViewTransition || reducedMotion.matches) {
      apply();
      return;
    }

    // The reveal itself is CSS keyframes on the view-transition snapshots (see "theme reveal" in styles.css):
    // they apply from the transition's very first frame, so the new theme can never flash in whole first.
    const goingDark = resolveTheme({ chosen: theme }) === 'dark';
    const radius = Math.hypot(Math.max(origin.x, innerWidth - origin.x), Math.max(origin.y, innerHeight - origin.y));
    root.style.setProperty('--theme-x', `${origin.x}px`);
    root.style.setProperty('--theme-y', `${origin.y}px`);
    root.style.setProperty('--theme-r', `${Math.ceil(radius)}px`);
    root.classList.add('is-theme-switching');
    root.classList.toggle('is-theme-closing', goingDark);
    const transition = document.startViewTransition(apply);
    transition.finished.finally(() => root.classList.remove('is-theme-switching', 'is-theme-closing'));
  }

  document.addEventListener('DOMContentLoaded', () => {
    const header = document.querySelector('.site-header');
    if (!header) return;

    const button = createToggle();
    reflect(button);
    // The header keeps an empty slot of the switch's size (header.html), so putting it in moves nothing.
    const slot = header.querySelector('.theme-toggle--slot');
    if (slot) slot.replaceWith(button);
    else header.append(button);

    const status = document.createElement('p');
    status.className = 'theme-status';
    status.setAttribute('role', 'status');
    document.body.append(status);
    let statusTimer = null;
    function announce(message) {
      status.textContent = message;
      status.classList.add('is-shown');
      clearTimeout(statusTimer);
      statusTimer = setTimeout(() => status.classList.remove('is-shown'), STATUS_VISIBLE_MS);
    }

    const originOf = () => {
      const rect = button.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    };

    function chooseTheme(theme) {
      saveChoice(theme);
      applyTheme(theme, originOf());
      button.setAttribute('aria-pressed', String(resolveTheme({ chosen: theme }) === 'dark'));
    }

    function resetTheme() {
      chooseTheme(null);
      announce('Back to dark');
    }

    // A long press resets; the click that ends it must not also toggle.
    let holdTimer = null;
    let holdFired = false;
    button.addEventListener('pointerdown', () => {
      holdFired = false;
      holdTimer = setTimeout(() => {
        holdFired = true;
        resetTheme();
      }, HOLD_TO_RESET_MS);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((type) =>
      button.addEventListener(type, () => clearTimeout(holdTimer))
    );
    button.addEventListener('contextmenu', (event) => event.preventDefault());

    button.addEventListener('click', (event) => {
      if (holdFired) {
        holdFired = false;
        return;
      }
      if (event.shiftKey) resetTheme();
      else chooseTheme(oppositeTheme(currentTheme()));
    });

  });
})();
