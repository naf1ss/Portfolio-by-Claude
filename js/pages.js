/**
 * Page bootstrapping. Each HTML page declares itself with <body data-page="...">
 * and this file wires up only what that page needs.
 */
(function () {
  'use strict';

  const config = window.SITE_CONFIG || {};

  /**
   * Every work (artwork + photography) in display order, plus a lookup by id.
   * `all` is what the gallery lists; works marked `hidden` stay in `catalogue` (so a series can still
   * include them) but are left out of the gallery, its filters and its counts.
   */
  function loadWorks() {
    const U = window.WorksUtils;
    const catalogue = U.applyCuratedOrder(
      U.sortWorks(window.PORTFOLIO_WORKS.concat(window.PORTFOLIO_PHOTOS || [])),
      config.galleryOrder
    );
    const all = catalogue.filter((work) => !work.hidden);
    return { U, all, catalogue, byId: new Map(catalogue.map((work) => [work.id, work])) };
  }

  /** The gallery <img> for a work, so the viewer can glide to and from it. */
  function findTileImage(workId) {
    return document.querySelector(`a[data-work-id="${workId}"] .tile__image`);
  }

  /** Opens the viewer when a work's link inside `host` is clicked (modified clicks keep their usual meaning). */
  function openOnClick(host, lightbox) {
    host.addEventListener('click', (event) => {
      const link = event.target.closest('a[data-work-id]');
      const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
      if (!link || event.defaultPrevented || event.button !== 0 || modified) return;
      event.preventDefault();
      lightbox.open(link.dataset.workId, 'user');
    });
  }

  /** Creates the viewer for a gallery list and opens it when a tile is clicked. */
  function mountViewer(list, options = {}) {
    const lightbox = window.Lightbox.create(document.getElementById('viewer'), { findOrigin: findTileImage, ...options });
    openOnClick(list, lightbox);
    return lightbox;
  }

  /**
   * True the first time the home page is shown in a browser session, so a visitor opens on the best works;
   * later visits (a refresh, coming back from another page) get a fresh random pick. Without storage
   * (private windows) it is always true, which simply keeps the best works showing.
   */
  function isFirstHomeVisit() {
    const key = 'nuances.homeSeen';
    try {
      if (sessionStorage.getItem(key)) return false;
      sessionStorage.setItem(key, '1');
    } catch (error) {
      // storage unavailable: treat every visit as the first
    }
    return true;
  }

  /**
   * What the museum on the home page shows (js/museum.js), from the works chosen in site-config.js: each
   * exhibit with its label and framing as the gallery page gives them, and the wall text at the start of the row.
   */
  function museumSettings(settings, byId, U) {
    const R = window.GalleryRoomUtils;
    const categories = new Map(U.CATEGORIES.map((category) => [category.id, category.label]));
    const hung = (settings.exhibitIds || []).map((id) => byId.get(id)).filter(Boolean);
    const exhibits = hung.map((work) => {
      const { picture, framing } = R.framedInches(work);
      // A work with a `bare` picture (a file with a transparent ground) hangs straight on the wall, unframed.
      return {
        src: work.bare || U.imageUrl(work, 1200),
        bare: Boolean(work.bare),
        kicker: categories.get(work.category) || 'Work',
        title: work.title || work.medium || 'Untitled',
        facts: [work.medium, U.formatDimensions(work.dimensions), work.year],
        labelled: settings.labels !== false,
        widthIn: picture.w,
        heightIn: picture.h,
        framing: work.bare ? { moulding: 0, inner: 0, paper: false } : { ...framing, paper: R.frameKind(work) === 'paper' },
      };
    });

    // Unless the settings write the heading and lines themselves, the wall text counts what hangs and dates it,
    // so it stays true whichever works are chosen.
    const COUNTS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
    const allPaintings = hung.every((work) => work.category === 'painting');
    const noun = `${allPaintings ? 'painting' : 'work'}${hung.length === 1 ? '' : 's'}`;
    const years = hung.map((work) => work.year).filter(Number.isFinite);
    const [first, last] = [Math.min(...years), Math.max(...years)];
    const text = settings.wallText || {};
    return {
      ...settings,
      exhibits,
      wallText: {
        kicker: text.kicker || '',
        title: text.title || `${COUNTS[hung.length] || hung.length} ${noun}`,
        facts: text.facts || (years.length ? [first === last ? first : `${first}–${last}`] : []),
        body: text.body || '',
      },
      cover: { title: 'Selected Works', note: '', ...settings.cover },
    };
  }

  function initHome() {
    const { U, all, byId } = loadWorks();
    const home = config.home || {};
    const visible = all.filter((work) => !work.hidden);
    const allProjects = window.PORTFOLIO_PROJECTS || [];
    const homeProjects = (home.projectIds || [])
      .map((id) => allProjects.find((entry) => entry.id === id))
      .filter((entry) => entry && byId.get(entry.cover))
      .map((entry) => ({
        project: entry,
        cover: byId.get(entry.cover),
        contribution: entry.contribution
          ? { work: byId.get(entry.contribution.workId), caption: entry.contribution.caption, video: entry.contribution.video }
          : null,
      }));

    window.HomeReveal.mount(
      {
        opening: document.getElementById('opening'),
        features: document.getElementById('works'),
        projects: document.querySelector('.project-feature'),
      },
      {
        U,
        museum: museumSettings(home.museum || {}, byId, U),
        paintings: (home.paintingIds || []).map((id) => byId.get(id)).filter(Boolean),
        featureWorks: (home.features || [])
          .map(({ id, reveal, grid }) => ({
            work: byId.get(id),
            reveal,
            grid: (grid || []).map((gridId) => byId.get(gridId)).filter(Boolean),
          }))
          .filter(({ work }) => work),
        // The two hands: paintings under the cursor, photographs under its mirror image.
        trailWorks: {
          paintings: U.pickRandom(visible.filter((work) => work.category === 'painting'), 14),
          photographs: U.pickRandom(visible.filter((work) => work.category === 'photography'), 14),
        },
        homeProjects,
        // A work that belongs to a series leads to the series, which says why its works belong together.
        hrefFor: (work) => {
          const series = (window.PORTFOLIO_SERIES || []).find((entry) => U.worksInSeries(entry, all).includes(work));
          return series
            ? { href: U.seriesPage(series.id), text: `See the series, ${series.title}`, seriesWorks: U.worksInSeries(series, all) }
            : { href: `gallery${U.hashForWork(work)}`, text: 'See it in the gallery' };
        },
      }
    );

    // A selected painting opens its close-up here, stepping through just the selected paintings, and closing
    // returns to this page (the link underneath still leads to the work for a new tab or a modified click).
    const selectedWork = document.getElementById('works');
    if (selectedWork && window.Lightbox) {
      const lightbox = window.Lightbox.create(document.getElementById('viewer'), {
        findOrigin: (id) => selectedWork.querySelector(`a[data-work-id="${id}"] img`),
      });
      // Each block of Selected work steps through its own works: the paintings, or the frames of a featured series.
      const blocks = [
        { host: selectedWork.querySelector('.painting-grid'), works: (home.paintingIds || []).map((id) => byId.get(id)).filter(Boolean) },
        ...Array.from(selectedWork.querySelectorAll('.feature__grid'), (host) => ({
          host,
          works: Array.from(host.querySelectorAll('a[data-work-id]'), (link) => byId.get(link.dataset.workId)).filter(Boolean),
        })),
      ].filter((block) => block.host && block.works.length);
      blocks.forEach(({ host, works }) => {
        host.addEventListener('click', () => lightbox.setWorks(works), true); // before the shared click handler opens it
        openOnClick(host, lightbox);
      });
      const linked = blocks.find(({ works }) => U.workIdFromHash(location.hash, works));
      if (linked) {
        lightbox.setWorks(linked.works);
        lightbox.open(U.workIdFromHash(location.hash, linked.works), 'load');
      }
    }

    // Each medium's row shows one of its works: the chosen best on a first visit, a random one after that.
    const picks = U.pickMediumWorks(all, config.mediumPicks || [], { showBest: isFirstHomeVisit() });
    const pickByCategory = new Map(picks.map((work) => [work.category, work]));
    const counts = U.countByCategory(all);
    window.Gallery.renderMediumList(
      document.getElementById('medium-list'),
      U.CATEGORIES.filter((category) => category.onHome !== false && counts[category.id] > 0),
      { counts, pickFor: (id) => pickByCategory.get(id) || null }
    );

    window.Motion.reveal(document.querySelectorAll('#medium-list li'));

    // First visit: point out the window in the header. On phones it lives in the menu.
    if (window.Hints) {
      const curtain = () =>
        window.Hints.currentTheme() === 'dark' ? 'Open the curtain for light mode' : 'Close the curtain for dark mode';
      window.Hints.show({
        id: 'theme',
        targets: [
          { selector: '.site-header > .theme-toggle', text: curtain },
          {
            selector: '.menu-toggle',
            text: () => (window.Hints.currentTheme() === 'dark' ? 'Light mode: open the curtain in the menu' : 'Dark mode: close the curtain in the menu'),
          },
        ],
      });
    }
  }

  // The gallery opens on paintings; ?c=all (or any other medium) is a click away.
  const DEFAULT_GALLERY_CATEGORY = 'painting';
  // Photography remembers its own choice: it opens as its series, whatever view the paintings were left in.
  const VIEW_KEYS = { works: 'nuances.galleryView', photography: 'nuances.photographyView' };
  const viewGroupOf = (category) => (category === 'photography' ? 'photography' : 'works');

  /**
   * "wall" or "grid", remembered between visits. Photography calls "wall" its gallery: the index of series and,
   * inside a series, the room it is hung as. The photography choice is shared by both pages.
   */
  function readGalleryView(group) {
    try {
      return localStorage.getItem(VIEW_KEYS[group]) === 'grid' ? 'grid' : 'wall';
    } catch (error) {
      return 'wall';
    }
  }

  function saveGalleryView(group, view) {
    try {
      localStorage.setItem(VIEW_KEYS[group], view);
    } catch (error) {
      // storage unavailable: the choice lasts for this page only
    }
  }

  function initGallery() {
    const { U, all, byId } = loadWorks();
    const RoomUtils = window.GalleryRoomUtils;
    const list = document.getElementById('gallery');
    const status = document.getElementById('result-status');
    const bar = document.getElementById('gallery-bar');
    // On the wall the header lies over the room; its height (--header-h, js/header-scroll.js) places the
    // wall's own controls below it.
    const counts = U.countByCategory(all);
    const labels = new Map(U.CATEGORIES.map((category) => [category.id, category.label]));
    // The photographer only appears alongside the photography work.
    const photographer = document.querySelector('.gallery-peek');

    let category = U.categoryFromSearch(location.search, DEFAULT_GALLERY_CATEGORY);
    // A link to a medium with nothing in it (a hidden section) opens the default medium instead of an empty page.
    if (category !== 'all' && !counts[category]) category = DEFAULT_GALLERY_CATEGORY;
    const views = { works: readGalleryView('works'), photography: readGalleryView('photography') };
    const currentView = () => views[viewGroupOf(category)];
    const showingWall = () => currentView() === 'wall' && RoomUtils.isWallCategory(category);

    // The close-up glides out of whichever picture was clicked: a wall frame or a grid tile.
    let room = null;
    const lightbox = mountViewer(list, {
      findOrigin: (id) => (showingWall() ? room.pictureFor(id) : findTileImage(id)),
      // Stepping through works in the close-up also walks the wall, so closing lands on the right frame.
      onChange: (work) => {
        if (showingWall()) room.goTo(work.id, { animate: false });
      },
    });
    // What the close-up steps through for the medium on show. A set's tile opens the close-up on that set alone,
    // and closing it returns to the whole medium.
    let viewerWorks = [];
    const useViewerWorks = (works) => {
      viewerWorks = works.filter((work) => !work.link); // the film opens its own page, not the viewer
      lightbox.setWorks(viewerWorks);
    };
    list.addEventListener(
      'click',
      (event) => {
        const tile = event.target.closest('.tile--set');
        const set = tile && byId.get(tile.dataset.workId) && byId.get(tile.dataset.workId).set;
        if (!set) return;
        lightbox.setWorks(viewerWorks.filter((work) => work.set === set));
        document.getElementById('viewer').addEventListener('close', () => lightbox.setWorks(viewerWorks), { once: true });
      },
      true // before the shared click handler opens the close-up
    );
    // Photography is shown as an index of series, each opening its own room on the series page, or as a grid.
    const photoBox = document.getElementById('photo-index');
    const photoGrid = document.getElementById('photo-grid');
    openOnClick(photoGrid, lightbox);
    const photoSeries = U.photographySeries(window.PORTFOLIO_SERIES || [], all);
    let photoIndex = null;
    let photoGridDrawn = false;
    room = window.GalleryRoom.create(document.getElementById('room'), {
      series: window.PORTFOLIO_SERIES || [],
      onOpenWork: (id) => lightbox.open(id, 'user'),
      // The address follows you along the wall, so a reload (or a shared link) stays at the same work.
      onFocus: (id, stretch) => {
        if (!showingWall()) return;
        const params = new URLSearchParams(location.search);
        if (stretch > 0) params.set('at', id);
        else params.delete('at');
        const query = params.toString();
        history.replaceState(history.state, '', location.pathname + (query ? `?${query}` : '') + location.hash);
      },
      archiveBefore: config.archiveBefore,
    });

    // A deep-linked work must be in the visible list, so switch to its medium if needed.
    const linkedId = U.workIdFromHash(location.hash, all);
    const switchedFilter = linkedId && category !== 'all' && byId.get(linkedId).category !== category;
    if (switchedFilter) category = byId.get(linkedId).category;
    // Where the wall was left (?at=): a work of this medium, else the first.
    const atWork = byId.get(new URLSearchParams(location.search).get('at'));
    const wallStartId = atWork && (category === 'all' || atWork.category === category) ? atWork.id : null;

    // The media first, "All" last; each pictured in the placard's menu by its chosen work, else its first.
    const options = U.CATEGORIES.filter((entry) => counts[entry.id] > 0).concat({ id: 'all', label: 'All' });
    const picks = new Map((config.mediumPicks || []).map((pick) => [pick.category, pick.best]));
    const picker = window.MediumPicker.create({
      options,
      thumbFor: (id) => (id === 'all' ? null : byId.get(picks.get(id)) || all.find((work) => work.category === id)),
      onSelect: (next) => show(next, { updateUrl: true }),
      onView: (next) => {
        const group = viewGroupOf(category);
        if (next === views[group]) return;
        views[group] = next;
        saveGalleryView(group, next);
        show(category, { updateUrl: false });
      },
    });
    bar.append(picker.letters, picker.lettersViews, picker.capsule);
    const roomElement = document.getElementById('room');
    roomElement.append(picker.placard);
    roomElement.querySelector('.room__bar').append(picker.roomViews);

    function show(next, { updateUrl, focusId } = {}) {
      category = next;
      // A set's works follow one another, so the grid shows one tile for them and the viewer steps through them together.
      // Works made before config.archiveBefore are gathered at the end, as the archive.
      const visible = U.withArchive(U.shownInGallery(all, category), config.archiveBefore).works;
      const wall = showingWall();
      // The grid leaves out a few works that belong on the wall and in their series (site-config.js).
      const grid = U.withArchive(U.shownInGallery(all, category, { grid: true, gridHidden: config.gridHiddenIds, focusId }), config.archiveBefore);
      const inGrid = grid.works;
      const showingPhotos = category === 'photography';
      const showingIndex = showingPhotos && currentView() === 'wall';
      list.hidden = wall || showingPhotos;
      // The CSS can present a medium its own way (graphic design: flyers shown large, as printed sheets).
      list.dataset.medium = category;
      photoBox.hidden = !showingIndex;
      photoGrid.hidden = !showingPhotos || showingIndex;
      if (!showingIndex && photoIndex) photoIndex.reset();
      // The CSS places the picker by this: on the wall, or above the grid.
      document.body.dataset.galleryView = wall ? 'wall' : 'grid';

      if (showingPhotos) {
        room.hide();
        list.replaceChildren();
        // Both views keep the photographs in series order, so the close-up steps through them the same way.
        const photographs = photoSeries.flatMap((entry) => entry.works);
        if (showingIndex) {
          if (!photoIndex) {
            photoIndex = window.PhotoSeries.renderIndex(photoBox, photoSeries, {
              hrefFor: (series) => U.seriesPage(series.id),
            });
            window.Motion.reveal(photoBox.querySelectorAll('.pindex__lede, .pindex__line'));
          }
        } else if (!photoGridDrawn) {
          window.PhotoSeries.renderSeriesGrid(photoGrid, photoSeries, {
            hrefFor: (series) => U.seriesPage(series.id),
            hrefForWork: (work) => U.hashForWork(work),
          });
          photoGridDrawn = true;
        }
        useViewerWorks(photographs);
      } else if (wall) {
        list.replaceChildren();
        room.show(visible, { focusId });
        useViewerWorks(room.order());
      } else {
        room.hide();
        window.Gallery.renderGallery(list, inGrid, {
          hrefFor: (work) => U.hashForWork(work),
          eagerCount: 6,
          divider: grid.archiveStart > 0 ? { at: grid.archiveStart, title: 'Archive', note: `Works made before ${config.archiveBefore}` } : null,
        });
        useViewerWorks(inGrid);
      }
      picker.setActive(category);
      picker.setView(currentView(), {
        available: RoomUtils.isWallCategory(category) || showingPhotos,
        labels: showingPhotos ? { wall: 'Gallery' } : {},
      });
      if (photographer) photographer.classList.toggle('is-shown', category === 'photography');

      const shown = wall || showingPhotos ? visible : inGrid;
      const noun = shown.length === 1 ? 'work' : 'works';
      const where = wall ? ' on the wall' : '';
      status.textContent =
        category === 'all'
          ? `Showing all ${shown.length} ${noun}`
          : `Showing ${shown.length} ${noun}${where}: ${labels.get(category)}`;

      if (updateUrl) {
        const query = category === DEFAULT_GALLERY_CATEGORY ? '' : `?c=${category}`;
        history.replaceState(null, '', location.pathname + query);
      }
    }

    // When the filter was switched, rewrite the URL so ?c= matches what is shown.
    show(category, { updateUrl: switchedFilter, focusId: linkedId || wallStartId });
    if (linkedId) lightbox.open(linkedId, 'load');

    // First visit, on the wall: point out the grid, the quicker way to look through everything.
    if (window.Hints && showingWall() && !linkedId) {
      window.Hints.show({
        id: 'grid',
        targets: [
          { selector: '.view-switch--room [data-view="grid"]', text: 'Grid mode for a quick view' },
          { selector: '.medium-capsule .view-switch [data-view="grid"]', text: 'Grid mode for a quick view' },
        ],
      });
    }
  }


  /** Lists every series, or (with ?s=<id>) shows one series as a gallery. */
  function initSeries() {
    const { U, catalogue, byId } = loadWorks();
    const entries = (window.PORTFOLIO_SERIES || [])
      .map((series) => {
        const works = U.worksInSeries(series, catalogue);
        return { series, works };
      })
      .filter((entry) => entry.works.length > 0);

    // A series page names its series on <body>; an old link (series.html?s=<id>) moves to that page.
    const legacyId = new URLSearchParams(location.search).get('s');
    if (legacyId && entries.some((entry) => entry.series.id === legacyId)) {
      location.replace(U.seriesPage(legacyId) + location.hash);
      return;
    }
    const chosen = entries.find((entry) => entry.series.id === document.body.dataset.series);
    const title = document.getElementById('series-title');
    const note = document.getElementById('series-note');
    const back = document.getElementById('series-back');
    const list = document.getElementById('series-list');
    const gallery = document.getElementById('gallery');

    if (!chosen) {
      // Photography series live in the gallery's Photography section, not on this page.
      const listed = entries.filter((entry) => !entry.series.galleryOnly);
      window.Gallery.renderSeriesList(list, listed, { hrefFor: (series) => U.seriesPage(series.id) });
      window.Motion.reveal(list.children);
      return;
    }

    const { series, works } = chosen;

    // A photography series is hung as its own room, with its own heading, and leads on to the next room.
    const photoSeries = U.photographySeries(window.PORTFOLIO_SERIES || [], catalogue);
    const photoPlace = photoSeries.findIndex((entry) => entry.series.id === series.id);
    if (photoPlace !== -1 && window.PhotoSeries) {
      const roomBox = document.getElementById('photo-room');
      const indexHref = 'gallery?c=photography';
      title.hidden = true;
      note.hidden = true;
      list.hidden = true;
      back.hidden = false;
      back.querySelector('a').href = indexHref;
      back.querySelector('a').textContent = '← Photography';
      roomBox.hidden = false;

      // The same Gallery / Grid choice as the Photography page: the series as its room, or as a plain grid.
      const place = {
        number: photoPlace + 1,
        total: photoSeries.length,
        previous: photoSeries[photoPlace - 1] || null,
        next: photoSeries[photoPlace + 1] || photoSeries[0],
      };
      const switcher = window.MediumPicker.createViewSwitch('view-switch--corner', { wall: 'Gallery' });
      back.classList.add('series-back--views');
      back.append(switcher);
      let view = readGalleryView('photography');
      let hung = null;
      const hang = () => {
        if (hung) hung.destroy();
        hung = window.PhotoSeries.renderRoom(roomBox, chosen, place, {
          hrefFor: (entry) => U.seriesPage(entry.id),
          hrefForWork: (work) => U.hashForWork(work),
          indexHref,
          view,
        });
        window.MediumPicker.pressView(switcher, view);
      };
      switcher.addEventListener('click', (event) => {
        const choice = event.target.closest('button[data-view]');
        if (!choice || choice.dataset.view === view) return;
        view = choice.dataset.view;
        saveGalleryView('photography', view);
        window.scrollTo(0, 0);
        hang();
      });
      hang();
      const roomViewer = mountViewer(roomBox);
      roomViewer.setWorks(works);
      const linkedPhoto = U.workIdFromHash(location.hash, works);
      if (linkedPhoto) roomViewer.open(linkedPhoto, 'load');
      return;
    }

    title.textContent = series.title;
    note.textContent = series.note || '';
    back.hidden = false;
    list.hidden = true;
    gallery.hidden = false;

    // A series with a write-up (js/series-stories.js) is told through it, pictures beside the words, instead of
    // a grid of its works; the note becomes the write-up's opening line.
    const story = (window.PORTFOLIO_SERIES_STORIES || {})[series.id];
    const storyBox = document.getElementById('series-story');
    let viewerHost = gallery;
    if (story && window.SeriesStory) {
      gallery.hidden = true;
      note.hidden = true;
      window.SeriesStory.render(storyBox, story, { note: series.note, byId });
      if (series.sideways) addSidewaysDay(storyBox, story, byId, U);
      viewerHost = storyBox;
    } else {
      window.Gallery.renderGallery(gallery, works, { hrefFor: (work) => U.hashForWork(work), eagerCount: 6 });
    }

    const lightbox = mountViewer(viewerHost);
    lightbox.setWorks(works);
    const linkedId = U.workIdFromHash(location.hash, works);
    if (linkedId) lightbox.open(linkedId, 'load');
  }

  /** Horizon's six prints in a row that passes sideways as the page scrolls down: one day, from golden hour to daylight. */
  function addSidewaysDay(storyBox, story, byId, U) {
    const chapters = (story.chapters || []).filter((chapter) => byId.get(chapter.workId));
    if (chapters.length < 2) return;
    const section = document.createElement('section');
    section.className = 'sideways';
    section.dataset.sideways = '';
    section.setAttribute('aria-label', `The ${chapters.length} prints in order`);
    const pin = document.createElement('div');
    pin.className = 'sideways__pin';
    const kicker = document.createElement('p');
    kicker.className = 'eyebrow sideways__kicker';
    kicker.textContent = 'One day, six prints';
    const track = document.createElement('div');
    track.className = 'sideways__track';
    chapters.forEach((chapter, i) => {
      const work = byId.get(chapter.workId);
      const panel = document.createElement('figure');
      panel.className = 'sideways__panel';
      panel.dataset.wash = '';
      panel.dataset.washSrc = U.imageUrl(work, 600);
      const link = document.createElement('a');
      link.href = `#${chapter.id}`;
      const image = document.createElement('img');
      image.src = U.imageUrl(work, 1200);
      image.srcset = U.buildSrcset(work);
      image.sizes = '(min-width: 56rem) 56vw, 80vw';
      image.width = work.w;
      image.height = work.h;
      image.alt = chapter.caption || chapter.title;
      link.append(image);
      const caption = document.createElement('figcaption');
      const number = document.createElement('span');
      number.textContent = String(i + 1).padStart(2, '0');
      const name = document.createElement('b');
      name.textContent = chapter.label || chapter.title;
      caption.append(number, name);
      panel.append(link, caption);
      track.append(panel);
    });
    const progress = document.createElement('div');
    progress.className = 'sideways__progress';
    progress.setAttribute('aria-hidden', 'true');
    progress.append(document.createElement('span'));
    pin.append(kicker, track, progress);
    section.append(pin);
    const after = storyBox.querySelector('.story__process') || storyBox.firstElementChild;
    after.after(section);
  }

  /** Lists every project, or (on a project's own page) shows its case study. */
  function initProjects() {
    const { U, byId } = loadWorks();
    const projects = window.PORTFOLIO_PROJECTS || [];
    // A project page names its project on <body>; an old link (projects.html?p=<id>) moves to that page.
    const legacyId = new URLSearchParams(location.search).get('p');
    if (legacyId && projects.some((project) => project.id === legacyId)) {
      location.replace(U.projectPage(legacyId) + location.hash);
      return;
    }
    const chosen = projects.find((project) => project.id === document.body.dataset.project);
    const index = document.getElementById('projects-index');
    const article = document.getElementById('project-case');

    if (!chosen) {
      if (window.ScrollScenes && window.ScrollScenes.features.ghosts) index.dataset.ghost = 'INTERDISCIPLINARY|PROJECTS';
      // Projects marked `secondary` are listed after the main ones, in a smaller section of their own.
      const main = projects.filter((project) => !project.secondary);
      const more = projects.filter((project) => project.secondary);
      const hrefFor = (project) => U.projectPage(project.id);
      window.ProjectPage.renderList(document.getElementById('project-list'), main, { byId, hrefFor });
      if (more.length) {
        document.getElementById('projects-more').hidden = false;
        window.ProjectPage.renderList(document.getElementById('project-list-more'), more, { byId, hrefFor, start: main.length });
      }
      return;
    }

    index.hidden = true;
    document.getElementById('project-back').hidden = false;
    window.ProjectPage.renderCase(article, chosen, { byId });

    // The viewer steps through the case study's pictures in reading order.
    const ids = [...new Set([...article.querySelectorAll('[data-work-id]')].map((link) => link.dataset.workId))];
    const works = ids.map((id) => byId.get(id)).filter(Boolean);
    const lightbox = mountViewer(article, {
      findOrigin: (id) => article.querySelector(`a[data-work-id="${id}"] img`),
    });
    lightbox.setWorks(works);
    const linkedId = window.WorksUtils.workIdFromHash(location.hash, works);
    if (linkedId) lightbox.open(linkedId, 'load');
  }

  /** Fills a <ul> with contact links; `showValue` also prints the address or handle. */
  function renderContactLinks(list, { showValue }) {
    const entries = window.ContactUtils.contactEntries(config.contact);
    const items = entries.map(({ label, text, href }) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = href;
      if (showValue) {
        const term = document.createElement('span');
        term.className = 'contact-list__label';
        term.textContent = label;
        link.textContent = text;
        item.append(term, link);
      } else {
        link.textContent = label;
        item.append(link);
      }
      return item;
    });
    list.replaceChildren(...items);
    return items.length;
  }

  function initContact() {
    const count = renderContactLinks(document.getElementById('contact-list'), { showValue: true });
    document.getElementById('contact-list').hidden = count === 0;
    document.getElementById('contact-empty').hidden = count > 0;
  }

  // The resume's sections are read on a near-black wall, where the giant words glow (js/scroll-scenes.js).
  const RESUME_WALL = '#0a0a0e';

  // Long headings stand behind their section as one of their words.
  const RESUME_GHOST_WORDS = {
    'teaching-heading': 'EXPERIENCE',
    'artistic-heading': 'ENGAGEMENT',
    'leadership-heading': 'LEADERSHIP',
  };

  /** A heading's own words, in capitals, one per line of its giant word: "Honors & Awards" -> "HONORS|AWARDS". */
  function ghostWords(text) {
    return text
      .split(/[\s,&]+/)
      .filter((word) => word.length > 1)
      .map((word) => word.toUpperCase())
      .join('|');
  }

  function initResume() {
    const links = document.getElementById('resume-links');
    links.hidden = renderContactLinks(links, { showValue: false }) === 0;

    const scenes = window.ScrollScenes;
    if (!scenes || !scenes.features.ghosts) return;
    document.querySelectorAll('.resume-block').forEach((block) => {
      const heading = block.querySelector('.resume-block__title');
      if (!heading) return;
      block.dataset.ghost = RESUME_GHOST_WORDS[heading.id] || ghostWords(heading.textContent);
      block.dataset.wash = '';
      block.dataset.washColor = RESUME_WALL;
      block.querySelectorAll('.ledger-row').forEach((row) => { row.dataset.draw = ''; });
    });
  }

  const pages = { home: initHome, gallery: initGallery, series: initSeries, projects: initProjects, contact: initContact, resume: initResume };
  const init = pages[document.body.dataset.page];
  if (init) init();
})();
