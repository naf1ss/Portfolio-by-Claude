/**
 * About has two parts: "About me" (shown first) and the artist statement, behind a button at the top.
 * #artist-statement in the address opens the statement. Without JavaScript both parts are simply shown,
 * one after the other, and the buttons do nothing.
 */
(function () {
  'use strict';

  const page = document.querySelector('[data-about-tabs]');
  if (!page) return;
  const tabs = Array.from(page.querySelectorAll('[data-tab]'));
  const panels = new Map(tabs.map((tab) => [tab.dataset.tab, document.getElementById(tab.dataset.tab)]));
  const initial = location.hash === '#artist-statement' ? 'artist-statement' : 'me';

  page.classList.add('has-tabs');

  function show(name, { focus = false, update = true } = {}) {
    tabs.forEach((tab) => {
      const on = tab.dataset.tab === name;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      panels.get(tab.dataset.tab).hidden = !on;
      if (on && focus) tab.focus();
    });
    if (update) history.replaceState(null, '', name === 'me' ? location.pathname + location.search : `#${name}`);
    window.dispatchEvent(new Event('resize')); // the revealed panel's scroll effects measure themselves again
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => show(tab.dataset.tab));
    tab.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      show(tabs[(index + step + tabs.length) % tabs.length].dataset.tab, { focus: true });
    });
  });
  window.addEventListener('hashchange', () => show(location.hash === '#artist-statement' ? 'artist-statement' : 'me', { update: false }));

  show(initial, { update: false });
})();
