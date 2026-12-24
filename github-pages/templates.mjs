import sanitizeHtml from 'sanitize-html';

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

export function createTemplates({ config, url, articles, collections, map }) {
  const e = escapeHtml;
  const brand = config.blogTitle || 'Thư viện lịch sử';
  const typeLabel = entry => entry.type === 'translation' ? 'Bài dịch' : 'Bài viết';
  const categories = [...new Set(articles.map(article => article.category).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'vi'));

  function page(title, content, description = '') {
    return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${e(description)}">
  <meta name="theme-color" content="#14332d">
  <title>${e(title ? `${title} · ${brand}` : brand)}</title>
  <link rel="stylesheet" href="${e(url('style.css'))}">
</head>
<body>
  <a class="skip-link" href="#noi-dung">Chuyển tới nội dung</a>
  <header class="masthead">
    <div class="shell masthead-inner">
      <a class="brand" href="${e(url())}"><span class="brand-mark" aria-hidden="true">史</span>${e(brand)}</a>
      <nav aria-label="Điều hướng chính">
        ${collections.length ? `<a href="${e(url('#tuyen-tap'))}">Tuyển tập</a>` : ''}
        <a href="${e(url('#thu-vien'))}">Thư viện</a>
      </nav>
    </div>
  </header>
  <main class="shell" id="noi-dung" tabindex="-1">${content}</main>
  <footer class="shell footer"><a href="${e(url())}">${e(brand)}</a>${config.authorName ? `<span>${e(config.authorName)}</span>` : ''}</footer>
</body>
</html>`;
  }

  function cover(item, className) {
    if (!item.cover) return '';
    return `<img class="${className}" src="${e(item.cover)}" alt="" loading="lazy" decoding="async">`;
  }

  function rows(items, searchable = false) {
    return items.map(item => {
      const index = [item.title, item.subtitle, item.excerpt, item.author, item.series, item.category, ...(item.tags ?? [])].filter(Boolean).join(' ');
      return `<li class="entry"${searchable ? ` data-entry data-type="${item.type === 'translation' ? 'translation' : 'articles'}" data-category="${e(item.category)}" data-search="${e(index)}"` : ''}>
        <div><p class="eyebrow">${e(item.category && item.category !== typeLabel(item) ? `${typeLabel(item)} · ${item.category}` : typeLabel(item))}</p>
          <h3><a href="${e(item.href)}">${e(item.title)}</a></h3>
          ${searchable && item.series ? `<p class="entry-series">${e(item.series)}</p>` : ''}</div>
        ${item.dateLabel ? `<time datetime="${e(item.date)}">${e(item.dateLabel)}</time>` : ''}
      </li>`;
    }).join('');
  }

  function cards(items) {
    return `<div class="collections-grid">${items.map(item => `<article class="collection-card">
      <a href="${e(item.href)}">
        <div class="card-media">${cover(item, 'card-cover')}</div>
        <div class="card-info">
          <p class="eyebrow">${e(typeLabel(item))} · ${item.chapters.length} bài</p>
          <h3>${e(item.title)}</h3>
          <span class="card-action">Xem tuyển tập <span aria-hidden="true">↗</span></span>
        </div>
      </a>
    </article>`).join('')}</div>`;
  }

  function home() {
    return page('', `
      <section class="hero">
        <div class="hero-copy">
          <p class="eyebrow">Sử liệu và khảo cứu</p>
          <h1>Đọc lại<br>lịch sử.</h1>
          <p>${e(config.blogSubtitle || 'Bài viết, bản dịch và các bộ sử dài kỳ bằng tiếng Việt.')}</p>
          <a class="button" href="#thu-vien">Khám phá thư viện <span aria-hidden="true">↓</span></a>
        </div>
        ${map ? `<img class="hero-map" src="${e(map)}" alt="" width="1024" height="1024" fetchpriority="high">` : ''}
      </section>

      ${collections.length ? `<section class="section" id="tuyen-tap">
        <div class="section-heading"><h2>Tuyển tập</h2><span>${collections.length} bộ</span></div>
        ${cards(collections.slice(0, 3))}
        ${collections.length > 3 ? `<details class="more-collections"><summary>Xem các tuyển tập khác</summary>${cards(collections.slice(3))}</details>` : ''}
      </section>` : ''}

      <section class="section" id="thu-vien">
        <div class="section-heading"><h2>Thư viện</h2><span>${articles.length} bài</span></div>
        <div class="library-controls" hidden>
          <div class="type-filter" role="group" aria-label="Loại nội dung">
            <button type="button" data-type-filter="" aria-pressed="true">Tất cả</button>
            <button type="button" data-type-filter="articles" aria-pressed="false">Bài viết</button>
            <button type="button" data-type-filter="translation" aria-pressed="false">Bài dịch</button>
          </div>
          <div class="search-controls">
            <label class="sr-only" for="library-search">Tìm trong thư viện</label>
            <input id="library-search" type="search" placeholder="Tìm bài, tác giả, tuyển tập…">
            <label class="sr-only" for="library-category">Chủ đề</label>
            <select id="library-category"><option value="">Mọi chủ đề</option>${categories.map(category => `<option value="${e(category)}">${e(category)}</option>`).join('')}</select>
          </div>
        </div>
        <p class="result" id="library-status" role="status" hidden></p>
        <ul class="entries">${rows(articles, true)}</ul>
        <button class="secondary-button" id="show-more" type="button" hidden>Hiện thêm bài</button>
      </section>
      <script src="${e(url('library.js'))}" defer></script>`, config.blogDescription || 'Bài viết, bài dịch và các tuyển tập lịch sử bằng tiếng Việt.');
  }

  function article(item, body, parent) {
    const index = parent?.chapters.indexOf(item) ?? -1;
    const previous = parent?.chapters[index - 1];
    const next = parent?.chapters[index + 1];
    const metadata = [item.author, item.dateLabel, item.readingTime > 0 && `${item.readingTime} phút đọc`].filter(Boolean);
    return page(item.title, `<article class="reader">
      <a class="back" href="${e(parent?.href || url('#thu-vien'))}">← ${e(parent?.title || 'Thư viện')}</a>
      <header class="reader-header">
        <p class="eyebrow">${e(typeLabel(item))}</p>
        <h1>${e(item.title)}</h1>
        ${item.subtitle ? `<p class="subtitle">${e(item.subtitle)}</p>` : ''}
        <p class="reader-meta">${metadata.map(e).join(' · ')}</p>
      </header>
      ${item.audio ? `<div class="reader-audio"><p class="eyebrow">Nghe bài viết</p><audio controls preload="none" aria-label="Nghe ${e(item.title)}"><source src="${e(item.audio)}" type="audio/mpeg">Trình duyệt của bạn không hỗ trợ âm thanh.</audio></div>` : ''}
      ${cover(item, 'reader-cover')}
      <div class="prose">${body}</div>
      ${item.footnotes?.length ? `<section class="prose notes"><h2>Chú thích</h2><ol>${item.footnotes.map(note => `<li id="fn-${e(note.num)}"${Number.isSafeInteger(note.num) ? ` value="${note.num}"` : ''}>${e(note.content)}</li>`).join('')}</ol></section>` : ''}
      ${previous || next ? `<nav class="chapter-nav" aria-label="Các chương liền kề">
        ${previous ? `<a href="${e(previous.href)}"><span>← Bài trước</span>${e(previous.title)}</a>` : '<span></span>'}
        ${next ? `<a href="${e(next.href)}"><span>Bài tiếp →</span>${e(next.title)}</a>` : ''}
      </nav>` : ''}
    </article>`, item.excerpt);
  }

  function collection(item, body) {
    return page(item.title, `<article class="reader">
      <a class="back" href="${e(url('#tuyen-tap'))}">← Tuyển tập</a>
      <header class="reader-header">
        <p class="eyebrow">${e(typeLabel(item))} · ${item.chapters.length} bài</p>
        <h1>${e(item.title)}</h1>
      </header>
      ${cover(item, 'reader-cover')}
      ${body ? `<div class="prose">${body}</div>` : ''}
      <div class="section-heading"><h2>Mục lục</h2></div>
      ${item.chapters.length ? `<ol class="entries">${rows(item.chapters)}</ol>` : '<p>Chưa có bài trong tuyển tập này.</p>'}
    </article>`, sanitizeHtml(item.description ?? '', { allowedTags: [], allowedAttributes: {} }));
  }

  return { home, article, collection };
}
