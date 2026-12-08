/** The About page's live details: the chess streak, counted from the day set in site-config.js. */
(function () {
  'use strict';

  // Deferred scripts run in page order, so wait until site-config.js and contact-utils.js have both loaded.
  document.addEventListener('DOMContentLoaded', () => {
    const card = document.querySelector('[data-chess-card]');
    if (!card || !window.ContactUtils || !window.SITE_CONFIG) return;

    const days = window.ContactUtils.streakDays(window.SITE_CONFIG.chessStreakSince);
    if (!days) return;
    card.querySelector('[data-chess-days]').textContent = days.toLocaleString('en-US');
    card.hidden = false;
  });
})();
