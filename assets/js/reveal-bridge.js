function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderTopicMainHtml(topic, topicById, hasCodeSlides) {
  const refs = topic.references
    .slice(0, 6)
    .map((ref) => `<li><a href="${ref.url}" target="_blank" rel="noopener noreferrer">${ref.title}</a></li>`)
    .join('');

  const insights = (topic.bookInsights || [])
    .slice(0, 3)
    .map((insight) => {
      const type = insight.type === 'quote' ? 'quote' : 'insight';
      const text = insight.text || 'Тезис уточняется.';
      const source = insight.source || 'Источник уточняется';
      const sourceUrl = insight.sourceUrl || '';
      const sourceMarkup = sourceUrl
        ? `<a href="${sourceUrl}" target="_blank" rel="noopener noreferrer">${source}</a>`
        : source;
      return `
        <blockquote class="insight-quote insight-quote--${type}">
          <p>${text}</p>
          <footer>Источник: ${sourceMarkup}</footer>
        </blockquote>
      `;
    })
    .join('');

  const webInsights = (topic.webInsights || [])
    .slice(0, 4)
    .map((item) => {
      const text = item.text || 'Резюме источника уточняется.';
      const source = item.source || 'Источник';
      const sourceUrl = item.sourceUrl || '';
      const sourceMarkup = sourceUrl
        ? `<a href="${sourceUrl}" target="_blank" rel="noopener noreferrer">${source}</a>`
        : source;
      return `<li><span>${text}</span><div class="web-insight-source">Источник: ${sourceMarkup}</div></li>`;
    })
    .join('');

  const bulletLines = (topic.fullDesc || []).slice(0, 6);
  const splitIndex = Math.max(1, Math.ceil(bulletLines.length / 2));
  const bulletsLeft = bulletLines
    .slice(0, splitIndex)
    .map((line) => `<li>${line}</li>`)
    .join('');
  const bulletsRight = bulletLines
    .slice(splitIndex)
    .map((line) => `<li>${line}</li>`)
    .join('');

  const relatedItems = (topic.childTopicIds || [])
    .slice(0, 10)
    .map((id) => {
      const related = topicById.get(id);
      const title = related ? related.title : `Неизвестная тема (#${id})`;
      return `<li><a href="#" data-related-topic-id="${id}">${title}</a></li>`;
    })
    .join('');

  const slideImage = topic.slideImage || null;
  const slideImageHtml = slideImage?.path
    ? `
      <figure class="topic-slide-image">
        <img src="${slideImage.path}" alt="${slideImage.alt || `Иллюстрация для ${topic.title}`}" loading="lazy" />
        ${slideImage.caption ? `<figcaption>${slideImage.caption}</figcaption>` : ''}
      </figure>
    `
    : '';

  return `
    <h2>${topic.title}</h2>
    <div class="topic-meta">ID: ${topic.id} · Категория: ${topic.category}</div>
    <p>${topic.shortDesc || 'Описание темы уточняется.'}</p>
    ${slideImageHtml}
    ${hasCodeSlides ? '<p class="muted">В этой теме есть практические примеры кода. Нажми <code>↓</code>, чтобы открыть их.</p>' : ''}

    <div class="topic-grid">
      <article class="topic-card">
        <h4>Ключевые тезисы (1/2)</h4>
        <ul>${bulletsLeft || '<li>Материал будет дополнен.</li>'}</ul>
      </article>

      <article class="topic-card">
        <h4>Ключевые тезисы (2/2)</h4>
        <ul>${bulletsRight || '<li>Дополнительные тезисы будут добавлены.</li>'}</ul>
      </article>

      <article class="topic-card">
        <h4>Инсайты из книг</h4>
        <div class="insight-list">${insights || '<p class="muted">Добавь bookInsights в topics.json для этой темы.</p>'}</div>
      </article>

      <article class="topic-card">
        <h4>Инсайты из интернета</h4>
        <ul class="web-insight-list">${webInsights || '<li>Добавь webInsights в topics.json для этой темы.</li>'}</ul>
      </article>

      <article class="topic-card">
        <h4>Связанные темы</h4>
        <ul>${relatedItems || '<li>Нет прямых дочерних тем.</li>'}</ul>
      </article>

      <article class="topic-card topic-card--sources">
        <h4>Источники в интернете</h4>
        <ul>${refs || '<li>Добавь внешние референсы.</li>'}</ul>
      </article>
    </div>

    <a class="back-link" data-back-to-map="true">← Вернуться к карте</a>
  `;
}

function renderCodeSlideHtml(topic, codeSlide) {
  const language = codeSlide.language || 'python';
  const badCode = escapeHtml(codeSlide.badCode || '# Уязвимый пример пока не добавлен');
  const goodCode = escapeHtml(codeSlide.goodCode || '# Защищенный пример пока не добавлен');
  const explanation = codeSlide.explanation || 'Пояснение к примеру будет дополнено.';
  return `
    <h3>${codeSlide.title || `Пример кода: ${topic.title}`}</h3>
    <div class="topic-meta">Тема: ${topic.title} · Язык: ${language}</div>
    <div class="code-grid">
      <article class="topic-card code-card">
        <h4>❌ Vulnerable</h4>
        <pre><code class="language-${language}">${badCode}</code></pre>
      </article>
      <article class="topic-card code-card">
        <h4>✅ Secure</h4>
        <pre><code class="language-${language}">${goodCode}</code></pre>
      </article>
    </div>
    <p class="muted code-explanation">${explanation}</p>
    <a class="back-link" data-back-to-map="true">← Вернуться к карте</a>
  `;
}

export function renderTopicSlides(topics, slidesRoot) {
  const fragment = document.createDocumentFragment();
  const topicById = new Map(topics.map((topic) => [topic.id, topic]));

  for (const topic of topics) {
    const codeSlides = Array.isArray(topic.codeSlides) ? topic.codeSlides : [];
    if (codeSlides.length) {
      const stackSection = document.createElement('section');
      stackSection.className = 'topic-stack';
      stackSection.dataset.topicId = String(topic.id);

      const mainSection = document.createElement('section');
      mainSection.className = 'topic-slide';
      mainSection.innerHTML = renderTopicMainHtml(topic, topicById, true);
      stackSection.appendChild(mainSection);

      codeSlides.forEach((codeSlide) => {
        const codeSection = document.createElement('section');
        codeSection.className = 'code-slide';
        codeSection.innerHTML = renderCodeSlideHtml(topic, codeSlide);
        stackSection.appendChild(codeSection);
      });

      fragment.appendChild(stackSection);
    } else {
      const section = document.createElement('section');
      section.className = 'topic-slide';
      section.dataset.topicId = String(topic.id);
      section.innerHTML = renderTopicMainHtml(topic, topicById, false);
      fragment.appendChild(section);
    }
  }

  slidesRoot.appendChild(fragment);
}

export function createRevealBridge(revealInstance) {
  const slideIndexByTopicId = new Map();

  function rebuildIndex() {
    slideIndexByTopicId.clear();
    const sections = Array.from(document.querySelectorAll('.reveal .slides > section'));
    sections.forEach((section, index) => {
      if (section.dataset.topicId) {
        slideIndexByTopicId.set(Number(section.dataset.topicId), index);
      }
    });
  }

  function goToMap() {
    revealInstance.slide(0, 0, 0);
  }

  function goToTopic(topicId) {
    const index = slideIndexByTopicId.get(Number(topicId));
    if (typeof index === 'number') {
      revealInstance.slide(index, 0, 0);
    }
  }

  function getCurrentTopicId() {
    const current = revealInstance.getCurrentSlide();
    if (!current) return null;
    const holder = current.closest('section[data-topic-id]');
    const id = holder ? holder.dataset.topicId : current.dataset.topicId;
    return id ? Number(id) : null;
  }

  rebuildIndex();

  return {
    rebuildIndex,
    goToMap,
    goToTopic,
    getCurrentTopicId,
  };
}
