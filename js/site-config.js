/**
 * Settings you are likely to change. Everything else is driven by works-data.js
 * and works-photography.js.
 */
window.SITE_CONFIG = {
  // The home page hero cuts "nuances." out of a slideshow: these works open it, in this order,
  // and then every other visible work in these categories follows.
  heroLead: ['A012', 'A002', 'A003', 'A030'],
  heroCategories: ['painting', 'print'],

  // The gallery's order within a medium, best first: listed works lead in this order, the rest follow
  // (newest first). Horizon's prints hang together on the wall wherever the first of them falls.
  galleryOrder: {
    // The paintings lead in this order (the room scenes, Quarry Pond, the landscape, then the abstracts); the rest
    // follow, newest first.
    painting: ['A047', 'A045', 'A017', 'A042', 'A044', 'A046', 'A011', 'A030', 'A041'],
    print: ['A019', 'A020', 'A021', 'A022', 'A023', 'A024', 'A027', 'A025', 'A026'],
    design: [
      'flyer-mindfulness', 'flyer-hsa-trip', 'flyer-meet-daniel-collins', 'flyer-ash-wednesday', 'flyer-chicken-fingers',
      'sangam-team', 'sangam-vice-president', 'sangam-secretary', 'sangam-treasurer', 'sangam-photographer',
    ],
  },

  // Works made before this year are gathered at the end of their medium in the gallery, under "Archive" in
  // the grid and marked "Archive" on the wall. Photographs keep to their series. Set to null for no archive.
  archiveBefore: 2023,

  // The big "Latest work" feature on the home page.
  latestId: 'A046',

  // The home page. Scrolling from the "nuances" wordmark walks into a museum (js/museum.js): through its doors
  // and its foyer, past the curtains, into an exhibition, and up to the exhibition's catalogue. The rest of the
  // page is that catalogue: a few works from different disciplines, each arriving in its own way (paint
  // spreads, a photograph develops, an object turns), then one interdisciplinary project.
  home: {
    museum: {
      signSuffix: 'gallery', // follows the wordmark on the building: "nuances gallery"
      curtainDefault: 'red', // the curtains' colour: 'red' or 'navy'
      // The pictures on the exhibition's wall, left to right. They hang at true size relative to one another.
      // The room is an introduction to the artist, so it holds his portrait, the one on the artist statement
      // page; the paintings are in the selected work that follows.
      exhibitIds: ['about-portrait'],
      labels: false, // hang the pictures without a label beside each
      // The wall text at the start of the row. Its heading and the lines under it are written here; left
      // out, they are worked out from the pictures hung ("Three paintings", "2025–2026"). After changing
      // anything in `museum`, run `npm run stills`: the walk's still pictures (for computers that cannot
      // draw it) show these works and words.
      wallText: {
        kicker: 'Introduction',
        title: 'Nafis',
        facts: ['Multidisciplinary artist'],
        body: "I'm from Bangladesh and study mathematics and art at Gettysburg College. My work starts with something ordinary: a room, a landscape, a dinner with friends. I look until I find the frame for it, then paint it or photograph it. Prints, ceramics and interactive projects come from the same habit of looking.",
      },
      // The catalogue's cover, which the walk ends on.
      cover: { title: 'Nafis — Selected Works', note: 'Exhibition catalogue' },
      posterWorkId: null, // a work to hang as the exhibition banner by the doors; none for now
    },
    // The paintings shown as a grid at the top of "Selected work", in this order. Each links to the gallery.
    paintingIds: ['A047', 'A045', 'A017', 'A042', 'A044', 'A046', 'A011', 'A030', 'A041', 'A005', 'A029', 'A013', 'A043'],
    features: [
      // A series can be shown as a small grid of its frames (`grid`), leaving the rest for its own page.
      {
        id: 'negligible-img-9408',
        reveal: 'develop',
        grid: [
          'negligible-img-9408', 'negligible-england', 'negligible-img-8819',
          'negligible-img-8826', 'negligible-20231119-img-0127', 'negligible-20250409-img-2190',
        ],
      },
    ],
    // "Interdisciplinary projects" on the home page, in this order; each shows its `home` entry in
    // js/projects-data.js (a short hook, its picture and what I made).
    projectIds: ['digital-moving-mountain', 'planet-walk'],
  },

  // "Selected work" on the home page, in this order: the artworks of 2025 and 2026 worth leading with. Photographs
  // and ceramics are shown in their own sections of the gallery; the six Horizon monotypes stay in their series.
  selectedIds: [
    'A046', 'A045', 'A044', 'A042', 'A010', 'A017', 'A028', 'A012', 'A041', 'A030', 'A027', 'A018', 'A011', 'A043', 'A014',
  ],

  // Works kept off the gallery's grid view but still hung on the wall. None for now: the grid shows every work,
  // so it matches the wall and the home page's counts.
  gridHiddenIds: [],

  // "Browse by medium" on the home page shows one work beside each medium. A visitor's first home page in a
  // session shows each `best`; after that every visit shows a random work from the same medium. A medium
  // without a `best` (photography) always shows a random one.
  mediumPicks: [
    { category: 'painting', best: 'A043' },
    { category: 'print', best: 'A027' },
    { category: 'ceramics', best: 'ceramics9' },
    { category: 'digital', best: 'A014' },
    { category: 'design', best: 'flyer-mindfulness' },
    { category: 'drawing', best: 'A007' },
    { category: 'film', best: 'film-around-here' },
    { category: 'photography' },
  ],

  // Shown as live clocks on the contact page; timeZone is an IANA name.
  places: [
    { label: 'Gettysburg', timeZone: 'America/New_York' },
    { label: 'Dhaka', timeZone: 'Asia/Dhaka' },
  ],

  // Only the items you fill in are shown on the contact and resume pages.
  contact: {
    email: 'nafisulhasansamimd@gmail.com',
    instagram: 'nuancesbynafis', // handle without the @
    youtube: 'NuancesbyN', // channel handle without the @
    linkedin: 'https://www.linkedin.com/in/nafisulhasansami',
  },

  // The contact page's "Chess.com streak" counts up by itself from the streak's first day (day 1). If the
  // streak ever breaks, put the new first day here; set it to null to hide the line.
  chessStreakSince: '2025-07-19',

  // Countries that light up on the About page's globe. id is the ISO 3166 numeric code (as a string, with its
  // leading zeros); lat/lon is where its marker sits, and note is one short line shown under the globe.
  placesVisited: [
    { name: 'United States', id: '840', lat: 39.83, lon: -77.23, note: 'Gettysburg, for college' },
    { name: 'Bangladesh', id: '050', lat: 23.81, lon: 90.41, note: 'Dhaka, home' },
  ],
};
