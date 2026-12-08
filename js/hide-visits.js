/**
 * The owner's switch on /hide-my-visits: Umami's tracking script skips any browser whose local storage holds
 * `umami.disabled`, so setting it once per browser keeps the owner's own visits out of the numbers.
 *
 *   <section data-hide-visits>
 *     <p data-hide-visits-status></p> <button data-hide-visits-toggle></button>
 *   </section>
 *
 * Exposes HideVisits.isHidden / toggle for the tests. Storage can throw (private browsing), so every call guards.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.HideVisits = factory();
    const start = () => root.HideVisits.init(document);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const KEY = 'umami.disabled';

  /** True when this browser is already excluded; null when its storage cannot be used. */
  function isHidden(storage) {
    try {
      return storage.getItem(KEY) === '1';
    } catch (error) {
      return null;
    }
  }

  /** Flips the setting and returns the new state, or null when the browser refuses to store it. */
  function toggle(storage) {
    const hidden = isHidden(storage);
    if (hidden === null) return null;
    try {
      if (hidden) storage.removeItem(KEY);
      else storage.setItem(KEY, '1');
    } catch (error) {
      return null;
    }
    return !hidden;
  }

  const COPY = {
    hidden: { status: 'This browser is not counted.', button: 'Count my visits again' },
    counted: { status: 'This browser is counted like any visitor.', button: 'Stop counting my visits' },
    blocked: { status: 'This browser will not save the setting (private windows often block it).', button: 'Try again' },
  };

  function render(scope, state) {
    const copy = COPY[state];
    scope.querySelector('[data-hide-visits-status]').textContent = copy.status;
    scope.querySelector('[data-hide-visits-toggle]').textContent = copy.button;
  }

  function stateOf(hidden) {
    if (hidden === null) return 'blocked';
    return hidden ? 'hidden' : 'counted';
  }

  function init(doc) {
    const scope = doc.querySelector('[data-hide-visits]');
    if (!scope) return;
    render(scope, stateOf(isHidden(window.localStorage)));
    scope.querySelector('[data-hide-visits-toggle]').addEventListener('click', () => {
      render(scope, stateOf(toggle(window.localStorage)));
    });
  }

  return { isHidden, toggle, init };
});
