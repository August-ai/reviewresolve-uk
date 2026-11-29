'use strict';

(() => {
  const directory = document.querySelector('[data-guide-directory]');
  if (!directory) return;

  const form = directory.querySelector('[data-guide-filter]');
  const results = directory.querySelector('[data-guide-results]');
  const jumps = directory.querySelector('[data-guide-jumps]');
  const count = directory.querySelector('[data-guide-count]');
  const empty = directory.querySelector('[data-guide-empty]');
  if (!form || !count || !empty) return;

  const query = form.elements.namedItem('q');
  const task = form.elements.namedItem('task');
  const audience = form.elements.namedItem('audience');
  if (!query || !task || !audience) return;

  const searchWords = value => value.normalize('NFKD').toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/['’]/g, '')
    .match(/[\p{L}\p{N}]+/gu) || [];

  const cards = Array.from(directory.querySelectorAll('[data-guide-card]'), element => {
    const text = Array.from(element.querySelectorAll('h2, h3, h4, p'), part => part.textContent).join(' ');
    return {
      element,
      task: element.dataset.task,
      audience: element.dataset.audience,
      words: searchWords((text || element.textContent) + ' ' + (element.dataset.keywords || ''))
    };
  });
  const groups = Array.from(directory.querySelectorAll('[data-guide-group]'), element => ({
    element,
    cards: Array.from(element.querySelectorAll('[data-guide-card]'))
  }));
  const queryLimit = query.maxLength > 0 ? query.maxLength : 160;

  function render() {
    const words = searchWords(query.value.slice(0, queryLimit));
    let visible = 0;
    for (const card of cards) {
      const matches = (!task.value || task.value === card.task) &&
        (!audience.value || audience.value === card.audience) &&
        words.every(word => card.words.some(candidate => candidate.startsWith(word)));
      card.element.hidden = !matches;
      if (matches) visible++;
    }
    for (const group of groups) {
      group.element.hidden = group.cards.every(card => card.hidden);
    }
    empty.hidden = visible !== 0;
    const resource = visible === 1 ? 'resource' : 'resources';
    const filtered = words.length > 0 || Boolean(task.value || audience.value);
    if (jumps) jumps.hidden = filtered;
    const status = filtered
      ? `${visible} of ${cards.length} resources shown`
      : `${visible} ${resource}`;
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
    for (const control of [task, audience]) {
      const value = control.value;
      if (value) url.searchParams.set(control.name, value);
      else url.searchParams.delete(control.name);
    }
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
  }

  query.addEventListener('input', render);
  for (const select of [task, audience]) {
    select.addEventListener('change', () => {
      render();
      writeUrl();
    });
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    render();
    writeUrl();
    results?.focus();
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
  window.addEventListener('popstate', readUrl);

  readUrl();
  form.hidden = false;
})();
