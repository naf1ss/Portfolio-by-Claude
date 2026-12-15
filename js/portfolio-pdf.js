/**
 * The portfolio PDF is offered in two sizes under one link: the full-quality file (about 53 MB) for computers,
 * and a lighter copy (about 18 MB) for phones and for visitors who ask their browser to save data.
 *
 *   <a href="documents/Nafis_Portfolio_2026.pdf" data-portfolio-pdf>Portfolio (PDF)</a>
 *
 * Without JavaScript the link simply serves the full file. Exposes PortfolioPdf.chooseFile for the tests.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PortfolioPdf = factory();
    const start = () => root.PortfolioPdf.init(document, root);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FULL = 'documents/Nafis_Portfolio_2026.pdf';
  const COMPACT = 'documents/Nafis_Portfolio_2026_compact.pdf';

  /** The lighter file for a phone-sized or touch-first screen, or when the browser asks to save data. */
  function chooseFile({ narrow, touchFirst, saveData }) {
    return narrow || touchFirst || saveData ? COMPACT : FULL;
  }

  function init(doc, win) {
    const connection = win.navigator && win.navigator.connection;
    const file = chooseFile({
      narrow: win.matchMedia('(max-width: 700px)').matches,
      touchFirst: win.matchMedia('(pointer: coarse)').matches,
      saveData: Boolean(connection && connection.saveData),
    });
    doc.querySelectorAll('a[data-portfolio-pdf]').forEach((link) => {
      link.setAttribute('href', file);
    });
  }

  return { FULL, COMPACT, chooseFile, init };
});
