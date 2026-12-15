(() => {
  const section = document.getElementById('keynote-highlights');
  const apiBase = (section.dataset.apiBase || 'http://localhost:3001').replace(/\/+$/, '');
  const filters = section.querySelector('.topic-filters');
  const status = section.querySelector('.highlight-status');
  const list = section.querySelector('.highlight-list');
  let latestRequest = 0;

  async function getItems(path, key, fields) {
    const response = await fetch(`${apiBase}${path}`, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`Content API returned HTTP ${response.status}`);
    const data = await response.json();
    const items = data?.[key];
    if (!Array.isArray(items) || !items.every(item => fields.every(field => typeof item?.[field] === 'string'))) {
      throw new Error(`Content API returned invalid ${key}`);
    }
    return items;
  }

  function getHighlights(topic) {
    const query = topic ? `?topic=${encodeURIComponent(topic)}` : '';
    return getItems(`/api/highlights${query}`, 'highlights', ['topic', 'title', 'summary', 'tryIt']);
  }

  function addText(parent, tag, text, className) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = text;
    parent.append(element);
    return element;
  }

  function renderHighlights(highlights) {
    const items = document.createDocumentFragment();
    for (const { topic, title, summary, tryIt } of highlights) {
      const item = document.createElement('li');
      addText(item, 'p', topic, 'highlight-topic');
      addText(item, 'h3', title);
      addText(item, 'p', summary);
      const action = addText(item, 'p', 'Try it: ', 'highlight-try');
      addText(action, 'code', tryIt);
      items.append(item);
    }
    list.replaceChildren(items);
    status.textContent = highlights.length
      ? `${highlights.length} ${highlights.length === 1 ? 'highlight' : 'highlights'}`
      : 'No highlights for this topic.';
  }

  function reportUnavailable(error) {
    console.warn('Could not load keynote highlights:', error);
    status.textContent = 'Keynote highlights are unavailable. You can still explore the keynote recap below.';
  }

  async function selectTopic(button, topic) {
    const request = ++latestRequest;
    for (const filter of filters.children) {
      filter.setAttribute('aria-pressed', String(filter === button));
    }
    list.replaceChildren();
    status.textContent = 'Loading keynote highlights…';
    try {
      const highlights = await getHighlights(topic);
      if (request === latestRequest) renderHighlights(highlights);
    } catch (error) {
      if (request === latestRequest) reportUnavailable(error);
    }
  }

  function addFilter(label, topic) {
    const button = addText(filters, 'button', label, 'topic-filter');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(!topic));
    button.addEventListener('click', () => selectTopic(button, topic));
  }

  async function loadHighlights() {
    status.textContent = 'Loading keynote highlights…';
    try {
      const [topics, highlights] = await Promise.all([
        getItems('/api/topics', 'topics', ['name']),
        getHighlights(),
      ]);
      addFilter('All');
      for (const { name } of topics) addFilter(name, name);
      renderHighlights(highlights);
    } catch (error) {
      reportUnavailable(error);
    }
  }

  loadHighlights();
})();
