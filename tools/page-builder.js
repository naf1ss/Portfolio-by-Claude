/**
 * Pure page assembly for the static site (no file system access, so it is unit-testable).
 *
 * Every public page is one small source file in src/pages/ (front matter + its own
 * content). The layout, head, header, footer and image viewer are shared partials,
 * and the nav, font preloads and script tags are generated from src/site.json.
 */
'use strict';

const { pageHref, projectPage, seriesPage } = require('../js/works-utils.js');

const FRONT_MATTER = /^---\n([\s\S]*?)\n---\n/;
const SLOT_MARKER = /^<!-- @slot (\w+) -->\n/gm;

/** Splits a page source into its metadata and named content slots ("main" by default). */
function parsePage(source) {
  const match = FRONT_MATTER.exec(source);
  if (!match) throw new Error('Page source must start with a --- front matter block.');

  const meta = {};
  match[1].split('\n').forEach((line) => {
    const colon = line.indexOf(':');
    if (colon < 1) throw new Error(`Bad front matter line: "${line}"`);
    meta[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  });

  const body = source.slice(match[0].length);
  const slots = { main: '' };
  const markers = [...body.matchAll(SLOT_MARKER)];
  if (markers.length === 0) {
    slots.main = body;
  } else {
    markers.forEach((marker, index) => {
      const end = index + 1 < markers.length ? markers[index + 1].index : body.length;
      slots[marker[1]] = body.slice(marker.index + marker[0].length, end);
    });
  }
  Object.keys(slots).forEach((name) => { slots[name] = slots[name].replace(/\s+$/, ''); });
  return { meta, slots };
}

/**
 * Fills {{name}} placeholders. A placeholder that sits alone on a line and has an
 * empty value is removed together with the blank line after it, so optional
 * sections leave no gaps in the output.
 */
function fillTemplate(template, values) {
  const withoutEmpty = template.replace(/^\{\{(\w+)\}\}\n(?:\n)?/gm, (whole, name) => {
    if (!(name in values)) throw new Error(`Unknown placeholder {{${name}}}`);
    return values[name] === '' ? '' : whole;
  });
  return withoutEmpty.replace(/\{\{(\w+)\}\}/g, (_, name) => {
    if (!(name in values)) throw new Error(`Unknown placeholder {{${name}}}`);
    return values[name];
  });
}

/** Front matter text for an attribute or <title>: quotes and angle brackets are refused, a bare "&" is escaped. */
function assertAttributeSafe(name, value) {
  if (/["<>]/.test(value)) throw new Error(`Front matter "${name}" must not contain quotes or angle brackets.`);
  return value.replace(/&(?!#?\w+;)/g, '&amp;');
}

/**
 * Header links. An entry with `children` gets a small menu that opens on hover or keyboard focus
 * (Gallery lists its media, so a visitor can go straight to Prints or Photography).
 */
/**
 * Fills the children of nav entries that name a list instead of spelling one out:
 * `"childrenFrom": "series"` lists every series (js/series-data.js) except those kept to the gallery
 * (`galleryOnly`: the photography series) and `"projects"` every project (js/projects-data.js), so a new
 * one joins the menu on the next build.
 */
function resolveNav(nav, { series = [], projects = [] } = {}) {
  const lists = {
    series: series.filter(({ galleryOnly }) => !galleryOnly).map(({ id, title }) => ({ label: title, href: seriesPage(id) })),
    projects: projects.map(({ id, title }) => ({ label: title, href: projectPage(id), thumb: `images/nav/${id}.jpg` })),
  };
  return nav.map((entry) => {
    if (!entry.childrenFrom) return entry;
    const children = lists[entry.childrenFrom];
    if (!children) throw new Error(`nav: unknown childrenFrom "${entry.childrenFrom}".`);
    const { childrenFrom, ...rest } = entry;
    return { ...rest, children };
  });
}

// The featured entry is the header's call to action: a pill holding its pages' thumbnails, which take turns
// (css/styles.css), then the name and an arrow. Children without a `thumb` simply add none.
const ARROW_ICON =
  '<svg class="nav-featured__arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5"/></svg>';

function featuredLink({ label, href, children = [] }, current) {
  const thumbs = children
    .filter((child) => child.thumb)
    .map((child) => `<img src="${child.thumb}" alt="" width="56" height="56" decoding="async">`)
    .join('');
  const stack = thumbs ? `<span class="nav-featured__thumbs" aria-hidden="true">${thumbs}</span>` : '';
  return `<a class="nav-featured" href="${href}"${current}>${stack}<span class="nav-featured__label">${label}</span>${ARROW_ICON}</a>`;
}

function renderNav(nav, currentHref) {
  return nav
    .map((entry) => {
      const { label, href, children, menuLabel, featured } = entry;
      const current = href === currentHref ? ' aria-current="page"' : '';
      // A featured entry (`"featured": true` in site.json) is drawn as the header's call to action.
      const link = featured
        ? featuredLink(entry, current)
        : `<a href="${href}"${current}>${label}</a>`;
      if (!children || children.length === 0) return `        <li>${link}</li>`;
      const items = children.map((child) => `            <li><a href="${child.href}">${child.label}</a></li>`).join('\n');
      return [
        `        <li class="site-nav__group">${link}`,
        `          <ul class="site-nav__menu" aria-label="${menuLabel || label}">`,
        items,
        '          </ul>',
        '        </li>',
      ].join('\n');
    })
    .join('\n');
}

function renderFontPreloads(fonts) {
  return fonts
    .map((file) => `  <link rel="preload" href="fonts/${file}" as="font" type="font/woff2" crossorigin>`)
    .join('\n');
}

/**
 * A tiny page that sends visitors from an address that used to exist to its new one,
 * keeping any ?query and #fragment (a script does that; the meta refresh is the fallback).
 */
/**
 * A page left at an old address that sends visitors on to `target`. Search engines read the instant refresh as a
 * permanent redirect; the canonical link names the new address in full (`canonicalUrl`), and there is no
 * "noindex", which would contradict it.
 */
function renderRedirect(target, canonicalUrl = target) {
  const href = escapeAttribute(target);
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '  <meta charset="utf-8">',
    '  <title>Moved \u2014 nuances by nafis</title>',
    `  <link rel="canonical" href="${escapeAttribute(canonicalUrl)}">`,
    `  <meta http-equiv="refresh" content="0; url=${href}">`,
    `  <script>location.replace(${JSON.stringify(target).replace(/</g, '\\u003c')} + location.search + location.hash);</script>`,
    '</head>',
    '<body>',
    `  <p>This page has moved to <a href="${href}">${href}</a>.</p>`,
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

function escapeAttribute(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function renderLinkItems(links, { slide = false } = {}) {
  // `slide`: the label gets its own span, so CSS can slide it aside for an arrow (the footer's Elsewhere links).
  const text = (label) => (slide ? `<span class="footer__slide">${label}</span>` : label);
  return links
    .map(({ label, href }) => `          <li><a href="${escapeAttribute(href)}">${text(label)}</a></li>`)
    .join('\n');
}

/** The footer's optional "Elsewhere" column (email, social links); empty when none are set. */
function renderElsewhere(links) {
  if (links.length === 0) return '';
  return [
    '      <nav class="footer__elsewhere" aria-label="Elsewhere">',
    '        <h2 class="footer__heading">Elsewhere</h2>',
    '        <ul class="footer__list">',
    renderLinkItems(links, { slide: true }),
    '        </ul>',
    '      </nav>',
  ].join('\n');
}

function renderFooter(template, site, contactLinks) {
  const email = contactLinks.find((link) => link.label === 'Email');
  return fillTemplate(template.replace(/\n$/, ''), {
    helloHref: escapeAttribute(email ? email.href : 'contact'),
    exploreLinks: renderLinkItems([...site.nav, ...(site.footerLinks || [])]),
    elsewhere: renderElsewhere(contactLinks),
    year: String(site.copyrightYear),
  });
}

/** Adds each script's declared dependencies (transitively) to the requested set. */
function withDependencies(known, files) {
  const wanted = new Set();
  const visit = (file) => {
    const script = known.get(file);
    if (!script) throw new Error(`Unknown script "${file}" (not listed in site.json).`);
    if (wanted.has(file)) return;
    wanted.add(file);
    (script.requires || []).forEach(visit);
  };
  files.forEach(visit);
  return wanted;
}

/** Orders the page's scripts as declared in site.json; render-blocking ones first. */
function renderScripts(site, requested) {
  const known = new Map(site.scripts.map((script) => [script.file, script]));
  const wanted = withDependencies(known, [...site.baseScripts, ...requested]);
  return site.scripts
    .filter((script) => wanted.has(script.file))
    .map(({ file, defer = true }) => `  <script src="js/${file}.js"${defer ? ' defer' : ''}></script>`)
    .join('\n');
}

function splitList(value) {
  return value ? value.split(',').map((item) => item.trim()).filter(Boolean) : [];
}

/** The page's address on the live site: the home page is the site itself. */
function pageUrl(site, file) {
  return `${site.url}${file === 'index.html' ? '' : pageHref(file)}`;
}

/** JSON for a <script type="application/ld+json"> block; "<" is escaped so no text can close the script. */
function renderJsonLd(data) {
  if (!data) return '';
  return `  <script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

/**
 * @param {string} name     page file name without extension ("about")
 * @param {string} source   contents of src/pages/<name>.html
 * @param {{layout: string, partials: Record<string, string>, site: object,
 *          contactLinks?: {label: string, href: string}[]}} parts
 * @param {{file?: string, bodyData?: Record<string, string>, navCurrent?: string, jsonLd?: object}} extras
 *        for pages generated from another page's source (a project's or a series' own page): the file written,
 *        data attributes for <body>, the nav entry to mark as current, and structured data for search engines
 */
function renderPage(name, source, { layout, partials, site, contactLinks = [] }, extras = {}) {
  const { meta, slots } = parsePage(source);
  const file = extras.file || `${name}.html`;
  // Pages served from any address (the 404 page) have no single address of their own.
  const canonical = meta.base || !site.url ? '' : `  <link rel="canonical" href="${pageUrl(site, file)}">\n  <meta property="og:url" content="${pageUrl(site, file)}">`;
  // A page marked `robots: noindex` in its front matter stays out of search results (and, in build-pages, the sitemap).
  const robotsTag = meta.robots ? `\n  <meta name="robots" content="${assertAttributeSafe('robots', meta.robots)}">` : '';
  const ogImage = meta['og-image'] || site.ogImage;
  const ogImageTags = ogImage && site.url
    ? [
        `  <meta property="og:image" content="${site.url}${assertAttributeSafe('og-image', ogImage)}">`,
        '  <meta property="og:image:width" content="1200">',
        '  <meta property="og:image:height" content="630">',
        '  <meta property="og:image:type" content="image/jpeg">',
        `  <meta property="og:image:alt" content="${assertAttributeSafe('og-image-alt', meta['og-image'] ? meta['og-image-alt'] || meta['og-title'] || meta.title : site.ogImageAlt || meta.title)}">`,
      ].join('\n')
    : '';
  const bodyData = Object.entries(extras.bodyData || {})
    .map(([key, value]) => ` data-${key}="${escapeAttribute(value)}"`)
    .join('');
  ['title', 'description'].forEach((key) => {
    if (!meta[key]) throw new Error(`${name}: front matter "${key}" is required.`);
  });

  const scripts = splitList(meta.scripts);
  const head = fillTemplate(partials.head.replace(/\n$/, ''), {
    title: assertAttributeSafe('title', meta.title),
    description: assertAttributeSafe('description', meta.description),
    ogTitle: assertAttributeSafe('og-title', meta['og-title'] || meta.title),
    ogDescription: assertAttributeSafe('og-description', meta['og-description'] || meta.description),
    // Pages that can be served from any depth (the 404 page) resolve their files from the site root.
    base: meta.base ? `  <base href="${assertAttributeSafe('base', meta.base)}">` : '',
    fontPreloads: renderFontPreloads(site.fonts),
    scripts: renderScripts(site, scripts),
    canonical: canonical + robotsTag,
    ogImage: ogImageTags,
    jsonLd: renderJsonLd(extras.jsonLd),
  });

  return fillTemplate(layout, {
    head,
    page: name === 'index' ? 'home' : name,
    bodyData,
    intro: slots.intro || '',
    header: fillTemplate(partials.header, { nav: renderNav(site.nav, extras.navCurrent || pageHref(`${name}.html`)) }).replace(/\n$/, ''),
    main: slots.main,
    footer: renderFooter(partials.footer, site, contactLinks),
    // The image viewer is only needed on pages that load the lightbox script.
    viewer: scripts.includes('lightbox') ? `\n${partials.viewer.replace(/\n$/, '')}` : '',
  });
}

module.exports = { parsePage, fillTemplate, renderPage, resolveNav, renderNav, renderRedirect, pageUrl };
