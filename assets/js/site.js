(() => {
  const mainSelector = '#main-content';
  const seoSelector = [
    'meta[name="description"]', 'meta[name="author"]',
    'meta[property^="og:"]', 'meta[name^="twitter:"]',
    'meta[property^="twitter:"]', 'meta[property="article:published_time"]',
    'link[rel="canonical"]', 'script[type="application/ld+json"]',
  ].join(',');
  const searchText = (value) => value.normalize('NFKD').toLowerCase()
    .replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  // Ways people ask for an episode or season: "episode 29", "ep29", "#29",
  // "Folge 12", "season 2", "2026".
  const shortQuery = (query) => {
    // "#011" stays a title search: that is how first-season titles begin.
    const episode = /^(?:ep(?:isode)?\.?\s*0*|folge\s*0*|#(?!0))(\d{1,3})$/i.exec(query);
    if (episode) return (row) => row.number?.split('.')[1] === episode[1];
    const season = /^(?:season|staffel|s\.?)\s*0*(\d{1,2})$/i.exec(query);
    if (season) return (row) => row.number?.split('.')[0] === season[1];
    if (/^20\d\d$/.test(query)) return (row) => row.year === query;
    return null;
  };
  const episodeNumber = (label) => {
    const match = /^#?s\.?\s*(\d+)\s*(?:\.|ep\.?)\s*(\d+)\b/i.exec(label);
    return match && { key: `${Number(match[1])}.${Number(match[2])}`, length: match[0].length };
  };

  function mountArchive(main) {
    const form = main.querySelector('[data-archive-search]');
    if (!form) return null;

    const input = form.elements.q;
    const status = main.querySelector('.archive-results');
    const empty = main.querySelector('.archive-empty');
    const years = Array.from(main.querySelectorAll('[data-archive-year]'), (year) => ({
      year,
      months: Array.from(year.querySelectorAll('[data-archive-month]'), (month) => ({
        month,
        rows: Array.from(month.querySelectorAll('[data-search-title]'), (row) => {
          const label = row.dataset.searchLabel;
          return {
            row,
            title: searchText(`${row.dataset.searchTitle} ${label}`),
            number: episodeNumber(label)?.key,
            year: row.dataset.searchYear,
          };
        }),
      })),
    }));

    function updateResults() {
      const query = input.value.trim();
      const number = episodeNumber(query);
      const exactNumber = number?.length === query.length ? number.key : null;
      const terms = exactNumber ? [] : searchText(query).split(' ').filter(Boolean);
      const short = shortQuery(query);
      let count = 0;
      for (const { year, months } of years) {
        const yearStart = count;
        for (const { month, rows } of months) {
          const monthStart = count;
          for (const entry of rows) {
            const { row, title, number } = entry;
            const matches = short ? short(entry) : exactNumber ? number === exactNumber : terms.every((term) => title.includes(term));
            row.hidden = !matches;
            if (matches) count++;
          }
          month.hidden = count === monthStart;
        }
        year.hidden = count === yearStart;
      }
      empty.hidden = count > 0;
      const message = `${count} ${count === 1 ? 'episode' : 'episodes'}`;
      if (status.textContent !== message) status.textContent = message;
    }

    function saveQuery() {
      const url = new URL(location.href);
      const query = input.value.trim();
      if (query) url.searchParams.set('q', query);
      else url.searchParams.delete('q');
      if (url.href !== location.href) history.replaceState(history.state, '', url);
    }

    input.addEventListener('input', updateResults);
    input.addEventListener('change', saveQuery);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      saveQuery();
    });
    main.querySelector('[data-archive-clear]').addEventListener('click', () => {
      input.value = '';
      updateResults();
      saveQuery();
      input.focus();
    });
    form.hidden = false;

    return {
      input,
      apply(url) {
        input.value = url.searchParams.get('q') ?? '';
        updateResults();
      },
    };
  }

  let main = document.querySelector(mainSelector);
  let archive = mountArchive(main);
  let renderedPath = location.pathname;

  // The browser cannot restore the scroll position after "back", because the
  // page content arrives later. So each history entry gets a key, and the last
  // position under that key is kept until the tab is closed.
  const scrollPositions = new Map();
  let entryKey;
  const newEntry = () => ({ ...history.state, scrollKey: `${Date.now()}-${Math.random()}` });
  if (!history.state?.scrollKey) history.replaceState(newEntry(), '');
  entryKey = history.state.scrollKey;
  history.scrollRestoration = 'manual';
  // Reloading and returning from another website stay the browser's job.
  window.addEventListener('pagehide', () => { history.scrollRestoration = 'auto'; });
  window.addEventListener('pageshow', () => { history.scrollRestoration = 'manual'; });
  const rememberScroll = () => scrollPositions.set(entryKey, window.scrollY);
  const pushEntry = (url) => {
    rememberScroll();
    history.pushState(newEntry(), '', url);
    entryKey = history.state.scrollKey;
  };
  let pending;
  archive?.apply(new URL(location.href));

  function showDestination(url, focusSearch, scrollTop = 0) {
    archive?.apply(url);
    const search = archive && focusSearch;
    (search ? archive.input : main).focus({ preventScroll: true });
    const fragment = url.hash && document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (scrollTop) window.scrollTo({ top: scrollTop, left: 0, behavior: 'instant' });
    else if (fragment) fragment.scrollIntoView({ behavior: 'instant' });
    else if (search) archive.input.scrollIntoView({ block: 'center', behavior: 'instant' });
    else window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }

  // Replace only the statically rendered page, never the audio dock or its media node.
  async function navigate(url, { pop = false, focusSearch = false } = {}) {
    pending?.abort();
    if (pop) {
      rememberScroll();
      entryKey = history.state?.scrollKey;
    }
    const scrollTop = pop ? scrollPositions.get(entryKey) : 0;
    if (url.pathname === renderedPath) {
      if (!pop) {
        if (url.href !== location.href) pushEntry(url);
        showDestination(url, focusSearch);
      } else {
        archive?.apply(url);
        window.scrollTo({ top: scrollTop ?? 0, left: 0, behavior: 'instant' });
      }
      return;
    }

    const request = new AbortController();
    pending = request;
    try {
      const response = await fetch(url, { signal: request.signal });
      if (!response.ok || !response.headers.get('Content-Type')?.includes('text/html')) {
        throw new Error('Expected an HTML page');
      }
      const destination = new URL(response.url);
      if (destination.origin !== location.origin) throw new Error('External redirect');
      destination.hash = url.hash;
      const html = await response.text();
      if (request.signal.aborted) return;
      const page = new DOMParser().parseFromString(html, 'text/html');
      const next = page.querySelector(mainSelector);
      if (!next) throw new Error('Expected the podcast page layout');

      if (!pop) pushEntry(destination);
      else if (destination.href !== location.href) history.replaceState(history.state, '', destination);
      main.replaceWith(next);
      main = next;
      renderedPath = destination.pathname;
      archive = mountArchive(main);
      document.title = page.title;
      document.head.querySelectorAll(seoSelector).forEach((tag) => tag.remove());
      document.head.append(...page.head.querySelectorAll(seoSelector));
      for (const link of document.querySelectorAll('.site-footer__nav-link[data-site-link]')) {
        if (link.pathname === renderedPath) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
      // The player measures and extends the page first, then it is scrolled.
      document.dispatchEvent(new Event('podcast:navigated'));
      showDestination(destination, focusSearch, scrollTop);
      if (typeof window.ga === 'function') {
        window.ga('send', 'pageview', { page: destination.pathname + destination.search, title: page.title });
      }
    } catch {
      if (!request.signal.aborted) {
        if (pop) location.reload();
        else location.assign(url);
      }
    } finally {
      if (pending === request) pending = undefined;
    }
  }

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[data-site-link]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const url = new URL(link.href);
    if (url.origin !== location.origin || (url.pathname === location.pathname && url.hash)) return;
    event.preventDefault();
    navigate(url, { focusSearch: url.searchParams.get('q') === '' });
  });

  // Loads the Substack form in place, only when the visitor asks for it.
  document.addEventListener('click', (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[data-newsletter-open]');
    if (!link) return;
    event.preventDefault();
    const frame = document.createElement('iframe');
    frame.src = link.dataset.newsletterOpen;
    frame.title = 'Subscribe to Beyond Vibe Coding on Substack';
    link.closest('[data-newsletter]').replaceChildren(frame);
    frame.focus();
  });

  // Transcripts are plain text files with one "Speaker: words" paragraph each.
  async function loadTranscript(details) {
    const target = details.querySelector('[data-transcript-text]');
    const status = details.querySelector('[data-transcript-status]');
    if (target.childElementCount || details.dataset.loading) return;
    details.dataset.loading = 'true';
    status.textContent = 'Loading transcript…';
    try {
      const response = await fetch(details.dataset.transcript);
      if (!response.ok) throw new Error('Transcript not available');
      const paragraphs = (await response.text()).split(/\n\s*\n/).map((text) => text.trim()).filter(Boolean);
      target.replaceChildren(...paragraphs.map((text) => {
        const paragraph = document.createElement('p');
        const speaker = /^([^:\n]{2,40}):\s+/.exec(text);
        if (speaker) {
          const name = document.createElement('strong');
          name.textContent = `${speaker[1]}: `;
          paragraph.append(name);
        }
        paragraph.append(text.slice(speaker ? speaker[0].length : 0));
        return paragraph;
      }));
      status.textContent = '';
    } catch {
      status.textContent = 'The transcript could not be loaded. Use the text file above, or close and reopen this section to try again.';
    } finally {
      delete details.dataset.loading;
    }
  }

  // "toggle" does not bubble, so it is caught on the way down.
  document.addEventListener('toggle', (event) => {
    if (event.target.matches('details[data-transcript]') && event.target.open) loadTranscript(event.target);
  }, true);

  document.addEventListener('submit', (event) => {
    const form = event.target.closest('form[data-site-search]');
    if (!form || event.defaultPrevented) return;
    event.preventDefault();
    const url = new URL(form.action);
    url.searchParams.set('q', form.elements.q.value.trim());
    navigate(url, { focusSearch: true });
  });

  window.addEventListener('popstate', () => navigate(new URL(location.href), { pop: true }));
})();
