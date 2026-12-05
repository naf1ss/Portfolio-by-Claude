/**
 * The film on the Film page: a poster with a play button that swaps itself for the video host's player
 * when pressed, so the page loads nothing from YouTube or Vimeo until a visitor asks for the film.
 *
 *   <figure data-film-player data-provider="youtube" data-id="VIDEO_ID" data-title="…">
 *     <img …><button data-film-play>…<span data-film-label>…</span></button>
 *   </figure>
 *
 * `data-provider` is "youtube" or "vimeo". An unlisted Vimeo film also needs `data-hash`, the second part of
 * its private link. Without a valid `data-id` the button says the film is not online yet and does nothing.
 * Exposes FilmPlayer.embedUrl for the tests.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FilmPlayer = factory();
    const start = () => root.FilmPlayer.init(document);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PROVIDERS = {
    // The no-cookie host sets nothing on the visitor until the film is played.
    youtube: {
      idPattern: /^[\w-]{11}$/,
      url: (id) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`,
    },
    vimeo: {
      idPattern: /^\d+$/,
      hashPattern: /^[0-9a-f]+$/i,
      url: (id, hash) => `https://player.vimeo.com/video/${id}?autoplay=1&dnt=1${hash ? `&h=${hash}` : ''}`,
    },
  };

  /** The address of the host's player for this film, or null when the provider or id is not valid. */
  function embedUrl(provider, id, hash) {
    const host = PROVIDERS[provider];
    if (!host || !host.idPattern.test(id || '')) return null;
    if (hash && !(host.hashPattern && host.hashPattern.test(hash))) return null;
    return host.url(id, hash);
  }

  function mount(stage) {
    const { provider, id, hash, title } = stage.dataset;
    const button = stage.querySelector('[data-film-play]');
    const label = stage.querySelector('[data-film-label]');
    const url = embedUrl(provider, id, hash);

    if (!url) {
      button.disabled = true;
      stage.classList.add('is-pending');
      label.textContent = 'Film coming online soon';
      return;
    }

    button.addEventListener('click', () => {
      const frame = document.createElement('iframe');
      frame.className = 'film__frame';
      frame.src = url;
      frame.title = title || 'Film';
      frame.allow = 'autoplay; fullscreen; picture-in-picture';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      stage.append(frame);
      stage.classList.add('is-playing');
      button.remove();
      frame.focus();
    });
  }

  function init(scope) {
    scope.querySelectorAll('[data-film-player]').forEach(mount);
  }

  return { embedUrl, init };
});
