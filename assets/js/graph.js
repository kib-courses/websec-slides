const COLOR_THEMES = {
  dark: {
    node: {
      main: '#FF6B6B',
      cat1: '#FFE66D',
      cat2: '#95E1D3',
      cat3: '#A8D8EA',
      cat4: '#C7CEEA',
      cat5: '#FFDDC1',
      vuln: '#FFE66D',
      protect: '#95E1D3',
      tool: '#A8D8EA',
      process: '#C7CEEA',
      special: '#FFDDC1',
      detail: '#D0D7DE',
    },
    label: '#DCE5EE',
    nodeStroke: 'rgba(255, 255, 255, 0.25)',
    selectedStroke: '#FFFFFF',
    link: 'rgba(180, 196, 215, 0.35)',
    crossLink: 'rgba(255, 153, 153, 0.6)',
    routeBadgeFill: '#EF4444',
    routeBadgeStroke: 'rgba(255, 255, 255, 0.65)',
    routeBadgeText: '#FFFFFF',
  },
  light: {
    node: {
      main: '#E85D5D',
      cat1: '#E9C84D',
      cat2: '#5ABAA6',
      cat3: '#6CA9D8',
      cat4: '#8C98D7',
      cat5: '#E7A66A',
      vuln: '#E9C84D',
      protect: '#5ABAA6',
      tool: '#6CA9D8',
      process: '#8C98D7',
      special: '#E7A66A',
      detail: '#A8B2BE',
    },
    label: '#1F2937',
    nodeStroke: 'rgba(17, 24, 39, 0.45)',
    selectedStroke: '#111827',
    link: 'rgba(71, 85, 105, 0.45)',
    crossLink: 'rgba(220, 38, 38, 0.55)',
    routeBadgeFill: '#DC2626',
    routeBadgeStroke: 'rgba(17, 24, 39, 0.5)',
    routeBadgeText: '#FFFFFF',
  },
};

export function createGraph({ containerSelector, nodeData, linkData, onNodeClick }) {
  const d3 = window.d3;
  if (!d3) throw new Error('D3 is required');

  const container = document.querySelector(containerSelector);
  let width = container.clientWidth || 900;
  let height = container.clientHeight || 600;

  const state = {
    enabledCategories: new Set(['main', 'cat1', 'cat2', 'cat3', 'cat4', 'cat5', 'vuln', 'protect', 'tool', 'process', 'special', 'detail']),
    showCrossLinks: true,
    routeNumbersVisible: true,
    routeOrderMap: new Map(),
    selectedNodeId: null,
    theme: 'dark',
  };

  const nodeById = new Map(nodeData.map((n) => [n.id, n]));

  const svg = d3
    .select(container)
    .append('svg')
    .attr('width', width)
    .attr('height', height);

  const rootG = svg.append('g');

  const zoom = d3.zoom().on('zoom', (event) => {
    rootG.attr('transform', event.transform);
  });
  svg.call(zoom);

  const simulation = d3
    .forceSimulation(nodeData)
    .force(
      'link',
      d3
        .forceLink(linkData)
        .id((d) => d.id)
        .distance((d) => (d.cross ? 120 : 80))
        .strength((d) => (d.cross ? 0.15 : 0.5)),
    )
    .force('charge', d3.forceManyBody().strength(-220))
    .force('center', d3.forceCenter(width / 2, height / 2))
    .force('collision', d3.forceCollide().radius((d) => d.size + 8));

  nodeData.forEach((n, i) => {
    if (n.id === 1) {
      n.x = width / 2;
      n.y = height / 2;
      n.fx = width / 2;
      n.fy = height / 2;
    } else if (typeof n.x !== 'number') {
      n.x = width / 2 + Math.cos(i) * 120;
      n.y = height / 2 + Math.sin(i) * 120;
    }
  });

  const link = rootG
    .selectAll('.link')
    .data(linkData)
    .enter()
    .append('line')
    .attr('class', (d) => `link${d.cross ? ' cross' : ''}`);

  const node = rootG
    .selectAll('.node')
    .data(nodeData)
    .enter()
    .append('circle')
    .attr('class', 'node')
    .attr('r', (d) => d.size)
    .attr('fill', (d) => COLOR_THEMES[state.theme].node[d.category] || '#999')
    .on('click', (event, d) => {
      selectNode(d.id, { center: true });
      onNodeClick?.(d, event);
    })
    .call(
      d3
        .drag()
        .on('start', dragStarted)
        .on('drag', dragged)
        .on('end', dragEnded),
    );

  const labels = rootG
    .selectAll('.node-label')
    .data(nodeData)
    .enter()
    .append('text')
    .attr('class', 'node-label')
    .text((d) => d.name);

  const routeBadgeCircles = rootG
    .selectAll('.route-badge-circle')
    .data(nodeData)
    .enter()
    .append('circle')
    .attr('class', 'route-badge-circle')
    .attr('r', 8);

  const routeBadgeTexts = rootG
    .selectAll('.route-badge-text')
    .data(nodeData)
    .enter()
    .append('text')
    .attr('class', 'route-badge-text');

  simulation.on('tick', ticked);

  function ticked() {
    link
      .attr('x1', (d) => d.source.x)
      .attr('y1', (d) => d.source.y)
      .attr('x2', (d) => d.target.x)
      .attr('y2', (d) => d.target.y);

    node.attr('cx', (d) => d.x).attr('cy', (d) => d.y);

    labels.attr('x', (d) => d.x).attr('y', (d) => d.y);

    routeBadgeCircles.attr('cx', (d) => d.x + Math.max(8, d.size * 0.55)).attr('cy', (d) => d.y - Math.max(8, d.size * 0.55));

    routeBadgeTexts.attr('x', (d) => d.x + Math.max(8, d.size * 0.55)).attr('y', (d) => d.y - Math.max(8, d.size * 0.55));
  }

  function dragStarted(event, d) {
    if (!event.active) simulation.alphaTarget(0.3).restart();
    d.fx = d.x;
    d.fy = d.y;
  }

  function dragged(event, d) {
    d.fx = event.x;
    d.fy = event.y;
  }

  function dragEnded(event, d) {
    if (!event.active) simulation.alphaTarget(0);
    d.fx = null;
    d.fy = null;
  }

  function isNodeVisible(d) {
    return state.enabledCategories.has(d.category);
  }

  function isLinkVisible(d) {
    if (d.cross && !state.showCrossLinks) return false;
    const src = typeof d.source === 'object' ? d.source : nodeById.get(d.source);
    const tgt = typeof d.target === 'object' ? d.target : nodeById.get(d.target);
    return src && tgt && isNodeVisible(src) && isNodeVisible(tgt);
  }

  function applyVisibility() {
    node.style('display', (d) => (isNodeVisible(d) ? null : 'none'));
    labels.style('display', (d) => (isNodeVisible(d) ? null : 'none'));
    link.style('display', (d) => (isLinkVisible(d) ? null : 'none'));

    routeBadgeCircles
      .style('display', (d) => {
        const hasOrder = state.routeOrderMap.has(d.id);
        return state.routeNumbersVisible && hasOrder && isNodeVisible(d) ? null : 'none';
      })
      .style('opacity', 0.9);

    routeBadgeTexts
      .style('display', (d) => {
        const hasOrder = state.routeOrderMap.has(d.id);
        return state.routeNumbersVisible && hasOrder && isNodeVisible(d) ? null : 'none';
      })
      .text((d) => state.routeOrderMap.get(d.id) || '');

    applyThemeStyles();
  }

  function applyThemeStyles() {
    const palette = COLOR_THEMES[state.theme];
    node
      .attr('fill', (d) => palette.node[d.category] || '#999')
      .style('stroke', (d) => (d.id === state.selectedNodeId ? palette.selectedStroke : palette.nodeStroke));

    labels.style('fill', palette.label);

    link.style('stroke', (d) => (d.cross ? palette.crossLink : palette.link));

    routeBadgeCircles.style('fill', palette.routeBadgeFill).style('stroke', palette.routeBadgeStroke);
    routeBadgeTexts.style('fill', palette.routeBadgeText);
  }

  function selectNode(nodeId, { center = false } = {}) {
    state.selectedNodeId = Number(nodeId);
    node.classed('selected', (d) => d.id === state.selectedNodeId);
    applyThemeStyles();

    const target = nodeData.find((n) => n.id === state.selectedNodeId);
    if (target && center) {
      const scale = 1.35;
      svg
        .transition()
        .duration(450)
        .call(
          zoom.transform,
          d3.zoomIdentity.translate(width / 2, height / 2).scale(scale).translate(-target.x, -target.y),
        );
    }
  }

  function searchByName(term) {
    const q = term.trim().toLowerCase();
    if (!q) return null;
    const found = nodeData.find((n) => n.name.toLowerCase().includes(q));
    if (found) {
      selectNode(found.id, { center: true });
    }
    return found || null;
  }

  function setCategoryEnabled(category, enabled) {
    if (enabled) state.enabledCategories.add(category);
    else state.enabledCategories.delete(category);
    applyVisibility();
  }

  function setAllCategories(enabledCategories) {
    state.enabledCategories = new Set(enabledCategories);
    applyVisibility();
  }

  function setShowCrossLinks(show) {
    state.showCrossLinks = !!show;
    applyVisibility();
  }

  function setRoute(routeIds) {
    state.routeOrderMap = new Map(routeIds.map((id, idx) => [id, idx + 1]));
    applyVisibility();
  }

  function setRouteNumbersVisible(visible) {
    state.routeNumbersVisible = !!visible;
    applyVisibility();
  }

  function resetZoom() {
    svg
      .transition()
      .duration(600)
      .call(zoom.transform, d3.zoomIdentity.translate(width / 2, height / 2));
  }

  function centerGraph() {
    svg
      .transition()
      .duration(600)
      .call(zoom.transform, d3.zoomIdentity.translate(width / 2, height / 2).scale(1));
  }

  function resize() {
    const nextWidth = container.clientWidth || 900;
    const nextHeight = container.clientHeight || 600;
    if (nextWidth === width && nextHeight === height) return;
    width = nextWidth;
    height = nextHeight;
    svg.attr('width', width).attr('height', height);
    simulation.force('center', d3.forceCenter(width / 2, height / 2));
    simulation.alpha(0.35).restart();
  }

  applyVisibility();

  function setTheme(theme) {
    const normalized = theme === 'light' ? 'light' : 'dark';
    state.theme = normalized;
    applyThemeStyles();
  }

  function getColorForCategory(category) {
    return COLOR_THEMES[state.theme].node[category] || '#999';
  }

  return {
    resetZoom,
    centerGraph,
    selectNode,
    searchByName,
    setCategoryEnabled,
    setAllCategories,
    setShowCrossLinks,
    setRoute,
    setRouteNumbersVisible,
    setTheme,
    resize,
    getColorForCategory,
    getSelectedNodeId: () => state.selectedNodeId,
    getVisibleCategories: () => new Set(state.enabledCategories),
  };
}
