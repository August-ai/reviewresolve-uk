'use strict';

(() => {
  const directory = document.querySelector('[data-guide-directory]');
  if (!directory) return;

  const form = directory.querySelector('[data-guide-filter]');
  const library = directory.querySelector('[data-guide-library]');
  const pathways = directory.querySelector('[data-guide-pathways]');
  const results = directory.querySelector('[data-guide-results]');
  const ranked = directory.querySelector('[data-guide-ranked]');
  const rankedList = ranked?.querySelector('ul');
  const jumps = directory.querySelector('[data-guide-jumps]');
  const count = directory.querySelector('[data-guide-count]');
  const empty = directory.querySelector('[data-guide-empty]');
  const edit = directory.querySelector('[data-guide-edit]');
  if (![form, library, pathways, results, ranked, rankedList, jumps, count, empty].every(Boolean)) return;

  const query = form.elements.namedItem('q');
  const task = form.elements.namedItem('task');
  const audience = form.elements.namedItem('audience');
  if (!query || !task || !audience) return;

  const stopWords = new Set('a an are can could do does for from google has have how i in is it me my of on our please should that the their this to was were what when which who will with would you your'.split(' '));
  const aliases = new Map([
    ['appealed', 'appeal'], ['appealing', 'appeal'], ['appeals', 'appeal'],
    ['denied', 'declined'], ['rejected', 'declined'], ['rejection', 'declined'],
    ['reported', 'report'], ['reporting', 'report'], ['reports', 'report'],
    ['reviews', 'review'], ['ratings', 'rating'], ['removing', 'removal'],
    ['removed', 'removal'], ['remove', 'removal'],
    ['blackmail', 'extortion'], ['doxxing', 'privacy'], ['doxing', 'privacy'],
    ['prices', 'pricing'], ['price', 'pricing'],
    ['dental', 'dentist'], ['dentists', 'dentist'], ['dentistry', 'dentist']
  ]);
  const searchWords = value => (value.normalize('NFKD').toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/['’]/g, '')
    .match(/[\p{L}\p{N}]+/gu) || [])
    .filter(word => !stopWords.has(word))
    .map(word => aliases.get(word) || word);

  const groups = Array.from(directory.querySelectorAll('[data-guide-group]'), element => ({
    element,
    list: element.querySelector('ul'),
    cards: Array.from(element.querySelectorAll('[data-guide-card]'), card => ({
      element: card,
      title: searchWords(card.querySelector('h4').textContent),
      description: searchWords(Array.from(card.querySelectorAll('p'), part => part.textContent).join(' ')),
      keywords: searchWords(card.dataset.keywords || '')
    }))
  }));
  const cards = groups.flatMap(group => group.cards);
  const queryLimit = query.maxLength > 0 ? query.maxLength : 160;
  let searching = false;

  function wordScore(words, word, exactScore) {
    if (words.includes(word)) return exactScore;
    if (words.some(candidate => candidate.startsWith(word))) return exactScore - 1;
    return 0;
  }

  function searchScore(card, words) {
    let score = 0;
    for (const word of words) {
      const strength = Math.max(
        wordScore(card.title, word, 8),
        wordScore(card.keywords, word, 5),
        wordScore(card.description, word, 3)
      );
      if (!strength) return 0;
      score += strength;
    }
    const titlePhrase = ' ' + card.title.join(' ') + ' ';
    if (words.length > 1 && titlePhrase.includes(' ' + words.join(' ') + ' ')) score += 10;
    return score;
  }

  function render() {
    const words = [...new Set(searchWords(query.value.slice(0, queryLimit)))];
    const textSearch = words.length > 0;
    const filtered = textSearch || Boolean(task.value || audience.value);
    const matches = [];
    for (const card of cards) {
      const typesMatch = (!task.value || task.value === card.element.dataset.task) &&
        (!audience.value || audience.value === card.element.dataset.audience);
      const score = typesMatch ? (textSearch ? searchScore(card, words) : 1) : 0;
      card.element.hidden = score === 0;
      if (score) matches.push({ element: card.element, score });
    }

    if (textSearch) {
      matches.sort((a, b) => b.score - a.score);
      rankedList.replaceChildren(...matches.map(match => match.element));
    } else if (searching) {
      for (const group of groups) group.list.append(...group.cards.map(card => card.element));
    }
    searching = textSearch;

    for (const group of groups) {
      group.element.hidden = textSearch || group.cards.every(card => card.element.hidden);
    }
    ranked.hidden = !textSearch || matches.length === 0;
    empty.hidden = matches.length !== 0;
    jumps.hidden = filtered;
    if (edit) edit.hidden = !filtered;

    // Keep results close to the filters without changing the unfiltered browse order.
    if (filtered && pathways.nextElementSibling === library) pathways.before(library);
    else if (!filtered && library.nextElementSibling === pathways) pathways.after(library);
    library.classList.toggle('directory-library-filtered', filtered);
    const heading = filtered ? 'Matching guides' : 'Browse the directory';
    if (results.textContent !== heading) results.textContent = heading;
    const countLabel = matches.length === 1 ? 'resource' : 'resources';
    const status = filtered ? `${matches.length} of ${cards.length} resources shown` : `${matches.length} ${countLabel}`;
    if (count.textContent !== status) count.textContent = status;
  }

  function readUrl() {
    const params = new URLSearchParams(window.location.search);
    for (const select of [task, audience]) {
      const value = params.get(select.name) || '';
      select.value = Array.from(select.options).some(option => option.value === value) ? value : '';
    }
    render();
  }

  function writeUrl() {
    const url = new URL(window.location.href);
    url.searchParams.delete('q');
    for (const select of [task, audience]) {
      const value = select.value;
      if (value) url.searchParams.set(select.name, value);
      else url.searchParams.delete(select.name);
    }
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
  }

  function findGuides() {
    render();
    writeUrl();
    results.focus();
    results.scrollIntoView({ block: 'start' });
  }

  query.addEventListener('input', render);
  for (const select of [task, audience]) {
    select.addEventListener('change', () => {
      render();
      writeUrl();
    });
  }
  for (const button of form.querySelectorAll('[data-guide-query]')) {
    button.addEventListener('click', () => {
      task.value = '';
      audience.value = '';
      query.value = button.dataset.guideQuery;
      findGuides();
    });
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    findGuides();
  });
  form.addEventListener('reset', event => {
    event.preventDefault();
    query.value = '';
    task.value = '';
    audience.value = '';
    render();
    writeUrl();
    query.focus();
  });
  edit?.addEventListener('click', () => {
    query.focus();
    query.select();
  });
  window.addEventListener('popstate', readUrl);

  readUrl();
  form.hidden = false;
})();
