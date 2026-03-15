import { createGraph } from './graph.js';
import { createRevealBridge, renderTopicSlides } from './reveal-bridge.js';

const LEGEND_CONFIG = [
  { key: 'main', label: 'Main' },
  { key: 'cat1', label: 'Категория: уязвимости' },
  { key: 'cat2', label: 'Категория: защита' },
  { key: 'cat3', label: 'Категория: инструменты' },
  { key: 'cat4', label: 'Категория: процессы' },
  { key: 'cat5', label: 'Категория: спецтемы' },
  { key: 'vuln', label: 'Уязвимости' },
  { key: 'protect', label: 'Методы защиты' },
  { key: 'tool', label: 'Инструменты' },
  { key: 'process', label: 'Процессы' },
  { key: 'special', label: 'Спецтемы' },
  { key: 'detail', label: 'Детали/подтемы' },
];

const CORE_CATEGORIES = new Set(['main', 'cat1', 'cat2', 'cat3', 'cat4', 'cat5', 'vuln', 'protect', 'tool', 'process', 'special']);

function unique(list) {
  return [...new Set(list)];
}

function buildRoutePresets(topics) {
  const quick = topics
    .filter((t) => typeof t.routeOrder === 'number')
    .sort((a, b) => a.routeOrder - b.routeOrder)
    .map((t) => t.id);

  const standard = unique([
    ...quick,
    ...topics.filter((t) => t.category !== 'detail' && t.id !== 1).map((t) => t.id),
  ]);

  const deep = topics.map((t) => t.id);

  return { quick, standard, deep };
}

function createLegend(legendContainer, graphApi) {
  const checkboxByCategory = new Map();
  const dotByCategory = new Map();

  LEGEND_CONFIG.forEach((item) => {
    const wrapper = document.createElement('label');
    wrapper.className = 'legend-item';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = true;
    checkbox.dataset.category = item.key;

    const dot = document.createElement('span');
    dot.className = 'legend-dot';
    dot.style.background = graphApi.getColorForCategory(item.key);

    const text = document.createElement('span');
    text.textContent = item.label;

    checkbox.addEventListener('change', () => {
      graphApi.setCategoryEnabled(item.key, checkbox.checked);
    });

    wrapper.append(checkbox, dot, text);
    legendContainer.appendChild(wrapper);
    checkboxByCategory.set(item.key, checkbox);
    dotByCategory.set(item.key, dot);
  });

  return {
    selectAll() {
      checkboxByCategory.forEach((cb, key) => {
        cb.checked = true;
        graphApi.setCategoryEnabled(key, true);
      });
    },
    selectCore() {
      checkboxByCategory.forEach((cb, key) => {
        const on = CORE_CATEGORIES.has(key);
        cb.checked = on;
        graphApi.setCategoryEnabled(key, on);
      });
    },
    reset() {
      checkboxByCategory.forEach((cb, key) => {
        cb.checked = true;
        graphApi.setCategoryEnabled(key, true);
      });
    },
    refreshColors() {
      dotByCategory.forEach((dot, key) => {
        dot.style.background = graphApi.getColorForCategory(key);
      });
    },
  };
}

function buildNeighborsMap(linkData) {
  const neighbors = new Map();
  const add = (a, b) => {
    if (!neighbors.has(a)) neighbors.set(a, new Set());
    neighbors.get(a).add(b);
  };
  linkData.forEach((link) => {
    add(link.source, link.target);
    add(link.target, link.source);
  });
  return neighbors;
}

async function loadJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Failed to load ${path}: ${res.status}`);
  return res.json();
}

async function main() {
  const [graphData, topics] = await Promise.all([loadJson('data/graph.json'), loadJson('data/topics.json')]);

  const topicById = new Map(topics.map((t) => [t.id, t]));
  const nodeById = new Map(graphData.nodeData.map((n) => [n.id, n]));
  const neighborsById = buildNeighborsMap(graphData.linkData);
  const connectedNodesList = document.getElementById('connectedNodesList');
  const goToSlideBtn = document.getElementById('goToSlideBtn');
  const hotkeysHelpBtn = document.getElementById('hotkeysHelpBtn');
  const hotkeysOverlay = document.getElementById('hotkeysOverlay');
  const hotkeysCloseBtn = document.getElementById('hotkeysCloseBtn');
  const prevRouteNodeBtn = document.getElementById('prevRouteNodeBtn');
  const nextRouteNodeBtn = document.getElementById('nextRouteNodeBtn');
  const routeToStartBtn = document.getElementById('routeToStartBtn');
  const prevRouteHint = document.getElementById('prevRouteHint');
  const nextRouteHint = document.getElementById('nextRouteHint');
  const routePresets = buildRoutePresets(topics);
  let activeRoute = routePresets.standard;
  let routeCursor = 0;
  let currentTopicId = 1;
  const THEME_STORAGE_KEY = 'websecTheme';
  const themeLink = document.getElementById('theme');
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  let preferredTheme = null;
  try {
    preferredTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
  } catch (_) {
    preferredTheme = null;
  }
  let currentTheme = preferredTheme === 'light' ? 'light' : 'dark';

  const slidesRoot = document.getElementById('slidesRoot');
  renderTopicSlides(topics, slidesRoot);

  const reveal = new window.Reveal({
    hash: true,
    slideNumber: true,
    controls: true,
    progress: true,
    transition: 'slide',
  });

  await reveal.initialize();

  const bridge = createRevealBridge(reveal);

  function nodeTitleById(id) {
    const topic = topicById.get(id);
    if (topic?.title) return topic.title;
    const node = nodeById.get(id);
    return node?.name?.replace(/\\n/g, ' ') || `Unknown node (#${id})`;
  }

  function renderConnectedNodes(nodeId) {
    connectedNodesList.innerHTML = '';
    const raw = neighborsById.get(nodeId);
    const relatedIds = raw ? Array.from(raw) : [];
    relatedIds.sort((a, b) => nodeTitleById(a).localeCompare(nodeTitleById(b), 'ru'));

    if (!relatedIds.length) {
      const li = document.createElement('li');
      li.className = 'muted';
      li.textContent = 'У текущей вершины нет связанных тем.';
      connectedNodesList.appendChild(li);
      return;
    }

    relatedIds.forEach((id) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      const title = nodeTitleById(id);
      btn.type = 'button';
      btn.className = 'connected-item-btn';
      btn.dataset.connectedNodeId = String(id);
      btn.textContent = title;
      btn.title = title;
      li.appendChild(btn);
      connectedNodesList.appendChild(li);
    });
  }

  function updateRouteNavigationUI() {
    const routeInfo = document.getElementById('routeInfo');
    if (!activeRoute.length) {
      routeInfo.textContent = 'Маршрут недоступен';
      prevRouteNodeBtn.disabled = true;
      nextRouteNodeBtn.disabled = true;
      routeToStartBtn.disabled = true;
      prevRouteNodeBtn.textContent = 'Предыдущая вершина';
      nextRouteNodeBtn.textContent = 'Следующая вершина';
      prevRouteNodeBtn.title = '';
      nextRouteNodeBtn.title = '';
      prevRouteHint.textContent = '';
      nextRouteHint.textContent = '';
      return;
    }

    const currentId = activeRoute[routeCursor];
    const currentTitle = nodeTitleById(currentId);
    routeInfo.textContent = `Шаг ${routeCursor + 1}/${activeRoute.length}: ${currentTitle}`;

    const prevIndex = routeCursor - 1;
    if (prevIndex >= 0) {
      const prevId = activeRoute[prevIndex];
      const prevTitle = nodeTitleById(prevId);
      prevRouteNodeBtn.disabled = false;
      prevRouteNodeBtn.textContent = prevTitle;
      prevRouteNodeBtn.title = prevTitle;
      prevRouteHint.textContent = `Шаг ${prevIndex + 1}/${activeRoute.length}`;
    } else {
      prevRouteNodeBtn.disabled = true;
      prevRouteNodeBtn.textContent = 'Предыдущая вершина';
      prevRouteNodeBtn.title = '';
      prevRouteHint.textContent = 'Начало маршрута';
    }

    const nextIndex = routeCursor + 1;
    if (nextIndex < activeRoute.length) {
      const nextId = activeRoute[nextIndex];
      const nextTitle = nodeTitleById(nextId);
      nextRouteNodeBtn.disabled = false;
      nextRouteNodeBtn.textContent = nextTitle;
      nextRouteNodeBtn.title = nextTitle;
      nextRouteHint.textContent = `Шаг ${nextIndex + 1}/${activeRoute.length}`;
    } else {
      nextRouteNodeBtn.disabled = true;
      nextRouteNodeBtn.textContent = 'Следующая вершина';
      nextRouteNodeBtn.title = '';
      nextRouteHint.textContent = 'Маршрут завершен';
    }

    routeToStartBtn.disabled = routeCursor === 0;
  }

  const graphApi = createGraph({
    containerSelector: '#graph-container',
    nodeData: graphData.nodeData,
    linkData: graphData.linkData,
    onNodeClick: (node, event) => {
      currentTopicId = node.id;
      renderConnectedNodes(node.id);
      const withModifier = !!(event?.ctrlKey || event?.metaKey);
      if (withModifier) {
        bridge.goToTopic(node.id);
      }
      if (activeRoute.includes(node.id)) {
        routeCursor = activeRoute.indexOf(node.id);
        updateRouteNavigationUI();
      }
    },
  });

  function applyTheme(theme) {
    const normalized = theme === 'light' ? 'light' : 'dark';
    currentTheme = normalized;
    document.body.dataset.uiTheme = normalized;
    if (themeLink) {
      themeLink.href = normalized === 'light'
        ? 'https://cdn.jsdelivr.net/npm/reveal.js@5/dist/theme/white.css'
        : 'https://cdn.jsdelivr.net/npm/reveal.js@5/dist/theme/black.css';
    }
    themeToggleBtn.textContent = normalized === 'light' ? '☀️ Light' : '🌙 Dark';
    graphApi.setTheme(normalized);
    legend.refreshColors();
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, normalized);
    } catch (_) {
      // Ignore localStorage write failures.
    }
  }

  graphApi.setRoute(activeRoute);
  graphApi.setTheme(currentTheme);

  function jumpToRouteOffset(offset) {
    if (!activeRoute.length) return;
    routeCursor = Math.max(0, Math.min(activeRoute.length - 1, routeCursor + offset));
    const id = activeRoute[routeCursor];
    currentTopicId = id;
    graphApi.selectNode(id, { center: true });
    renderConnectedNodes(id);
    updateRouteNavigationUI();
  }

  function jumpToRouteIndex(nextIndex) {
    if (!activeRoute.length) return;
    routeCursor = Math.max(0, Math.min(activeRoute.length - 1, nextIndex));
    const id = activeRoute[routeCursor];
    currentTopicId = id;
    graphApi.selectNode(id, { center: true });
    renderConnectedNodes(id);
    updateRouteNavigationUI();
  }

  function isTypingContext(target) {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  function openHotkeysOverlay() {
    hotkeysOverlay.classList.add('active');
    hotkeysOverlay.setAttribute('aria-hidden', 'false');
  }

  function closeHotkeysOverlay() {
    hotkeysOverlay.classList.remove('active');
    hotkeysOverlay.setAttribute('aria-hidden', 'true');
  }

  function toggleHotkeysOverlay() {
    const isActive = hotkeysOverlay.classList.contains('active');
    if (isActive) closeHotkeysOverlay();
    else openHotkeysOverlay();
  }

  const legend = createLegend(document.getElementById('legendFilters'), graphApi);
  legend.refreshColors();
  applyTheme(currentTheme);

  document.getElementById('resetZoomBtn').addEventListener('click', () => graphApi.resetZoom());
  document.getElementById('centerBtn').addEventListener('click', () => graphApi.centerGraph());
  document.getElementById('jumpToMapBtn').addEventListener('click', () => bridge.goToMap());
  themeToggleBtn.addEventListener('click', () => {
    applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
  });
  hotkeysHelpBtn.addEventListener('click', () => toggleHotkeysOverlay());
  hotkeysCloseBtn.addEventListener('click', () => closeHotkeysOverlay());
  hotkeysOverlay.addEventListener('click', (event) => {
    if (event.target === hotkeysOverlay) {
      closeHotkeysOverlay();
    }
  });

  document.getElementById('searchBox').addEventListener('keyup', (event) => {
    const found = graphApi.searchByName(event.target.value);
    if (found) {
      currentTopicId = found.id;
      renderConnectedNodes(found.id);
      if (activeRoute.includes(found.id)) {
        routeCursor = activeRoute.indexOf(found.id);
      }
      updateRouteNavigationUI();
    }
  });

  goToSlideBtn.addEventListener('click', () => {
    if (currentTopicId) {
      bridge.goToTopic(currentTopicId);
    }
  });

  document.getElementById('showCrossLinks').addEventListener('change', (e) => {
    graphApi.setShowCrossLinks(e.target.checked);
  });

  document.getElementById('showRouteNumbers').addEventListener('change', (e) => {
    graphApi.setRouteNumbersVisible(e.target.checked);
  });

  document.getElementById('routePreset').addEventListener('change', (e) => {
    activeRoute = routePresets[e.target.value] || routePresets.standard;
    routeCursor = 0;
    graphApi.setRoute(activeRoute);
    updateRouteNavigationUI();
  });

  document.getElementById('prevTopicBtn').addEventListener('click', () => jumpToRouteOffset(-1));
  document.getElementById('nextTopicBtn').addEventListener('click', () => jumpToRouteOffset(1));
  prevRouteNodeBtn.addEventListener('click', () => jumpToRouteIndex(routeCursor - 1));
  nextRouteNodeBtn.addEventListener('click', () => jumpToRouteIndex(routeCursor + 1));
  routeToStartBtn.addEventListener('click', () => jumpToRouteIndex(0));

  document.getElementById('legendAllBtn').addEventListener('click', () => legend.selectAll());
  document.getElementById('legendCoreBtn').addEventListener('click', () => legend.selectCore());
  document.getElementById('legendResetBtn').addEventListener('click', () => legend.reset());

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (target instanceof HTMLElement && target.dataset.backToMap === 'true') {
      bridge.goToMap();
      return;
    }
    if (target instanceof HTMLElement && target.dataset.relatedTopicId) {
      event.preventDefault();
      const id = Number(target.dataset.relatedTopicId);
      if (!Number.isNaN(id)) {
        currentTopicId = id;
        bridge.goToTopic(id);
      }
      return;
    }
    if (target instanceof HTMLElement && target.dataset.connectedNodeId) {
      const id = Number(target.dataset.connectedNodeId);
      if (!Number.isNaN(id)) {
        currentTopicId = id;
        graphApi.selectNode(id, { center: true });
        renderConnectedNodes(id);
        if (activeRoute.includes(id)) {
          routeCursor = activeRoute.indexOf(id);
          updateRouteNavigationUI();
        }
      }
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && hotkeysOverlay.classList.contains('active')) {
      closeHotkeysOverlay();
      return;
    }

    if (isTypingContext(event.target)) return;

    const key = event.key;
    const lowered = key.toLowerCase();
    const isQuestion = key === '?' || (key === '/' && event.shiftKey);

    if (isQuestion || lowered === 'h') {
      event.preventDefault();
      toggleHotkeysOverlay();
      return;
    }

    if (lowered === 'm') {
      event.preventDefault();
      bridge.goToMap();
      return;
    }

    if (key === '[') {
      event.preventDefault();
      jumpToRouteIndex(routeCursor - 1);
      return;
    }

    if (key === ']') {
      event.preventDefault();
      jumpToRouteIndex(routeCursor + 1);
      return;
    }

    if (key === '0') {
      event.preventDefault();
      jumpToRouteIndex(0);
    }
  });

  const mainLayout = document.querySelector('.main-layout');
  const resizeHandle = document.getElementById('sidebarResizeHandle');
  let isResizingSidebar = false;
  let activePointerId = null;
  let resizeRaf = 0;

  function scheduleGraphResize() {
    if (resizeRaf) return;
    resizeRaf = window.requestAnimationFrame(() => {
      resizeRaf = 0;
      graphApi.resize();
    });
  }

  function applySidebarWidth(px, { persist = false } = {}) {
    const rect = mainLayout.getBoundingClientRect();
    const dynamicMax = Math.min(560, Math.floor(rect.width * 0.55));
    const clamped = Math.min(dynamicMax, Math.max(240, Math.round(px)));
    mainLayout.style.setProperty('--sidebar-width', `${clamped}px`);
    scheduleGraphResize();
    if (persist) {
      try {
        window.localStorage.setItem('websecSidebarWidth', String(clamped));
      } catch (_) {
        // Ignore localStorage write failures.
      }
    }
  }

  function stopSidebarResize() {
    if (!isResizingSidebar) return;
    isResizingSidebar = false;
    if (activePointerId !== null && resizeHandle.hasPointerCapture(activePointerId)) {
      resizeHandle.releasePointerCapture(activePointerId);
    }
    activePointerId = null;
    document.body.classList.remove('resizing');
    const current = parseInt(window.getComputedStyle(mainLayout).getPropertyValue('--sidebar-width'), 10);
    if (!Number.isNaN(current)) {
      applySidebarWidth(current, { persist: true });
    }
  }

  resizeHandle.addEventListener('pointerdown', (event) => {
    isResizingSidebar = true;
    activePointerId = event.pointerId;
    resizeHandle.setPointerCapture(event.pointerId);
    document.body.classList.add('resizing');
    event.preventDefault();
  });

  resizeHandle.addEventListener('pointermove', (event) => {
    if (!isResizingSidebar) return;
    const rect = mainLayout.getBoundingClientRect();
    const sidebarWidth = rect.right - event.clientX;
    applySidebarWidth(sidebarWidth);
  });

  resizeHandle.addEventListener('pointerup', stopSidebarResize);
  resizeHandle.addEventListener('pointercancel', stopSidebarResize);

  window.addEventListener('resize', () => scheduleGraphResize());

  try {
    const savedWidth = parseInt(window.localStorage.getItem('websecSidebarWidth') || '', 10);
    if (!Number.isNaN(savedWidth)) {
      applySidebarWidth(savedWidth);
    }
  } catch (_) {
    // Ignore localStorage read failures.
  }

  reveal.on('slidechanged', () => {
    const topicId = bridge.getCurrentTopicId();
    if (!topicId) return;
    const topic = topicById.get(topicId);
    if (!topic) return;
    currentTopicId = topicId;
    graphApi.selectNode(topicId, { center: false });
    renderConnectedNodes(topicId);
    if (activeRoute.includes(topicId)) {
      routeCursor = activeRoute.indexOf(topicId);
      updateRouteNavigationUI();
    }
  });

  updateRouteNavigationUI();
  renderConnectedNodes(1);
  scheduleGraphResize();
}

main().catch((err) => {
  console.error(err);
  const panel = document.getElementById('nodeDetailsPanel');
  if (panel) {
    panel.innerHTML = `<h3>Ошибка инициализации</h3><p class="node-desc">${err.message}</p>`;
  }
});
