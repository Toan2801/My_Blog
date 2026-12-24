import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';
import { createTemplates, escapeHtml } from './templates.mjs';

const source = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(source, process.env.PAGES_CONTENT_ROOT || '..');
const basePath = (process.env.PAGES_BASE_PATH || '').replace(/\/$/, '');
if (basePath && !/^\/(?:[\w.-]+\/)*[\w.-]+$/.test(basePath)) {
  throw new Error('PAGES_BASE_PATH must be a URL path such as /My_Blog.');
}

const url = (path = '') => `${basePath}/${path}`;
const readJson = path => JSON.parse(readFileSync(join(root, path), 'utf8'));
const markdown = new MarkdownIt({ html: true });
const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' });

function readPublished(folder) {
  const paths = readdirSync(join(root, 'data', folder)).filter(name => name.endsWith('.json'));
  const records = paths.map(name => readJson(`data/${folder}/${name}`)).filter(item => item.status === 'published');
  const slugs = new Set();
  for (const item of records) {
    if (!/^[a-z0-9][a-z0-9-]*$/i.test(item.slug) || slugs.has(item.slug.toLowerCase())) {
      throw new Error(`Invalid or duplicate ${folder} slug: ${item.slug}`);
    }
    slugs.add(item.slug.toLowerCase());
  }
  return records;
}

const config = readJson('data/config.json');
const articles = readPublished('articles').sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
const series = readPublished('series').sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
if (!articles.length) throw new Error('No published articles found.');

const staging = mkdtempSync(join(source, 'dist-'));
const dist = join(source, 'dist');
const publicDir = join(root, 'public');
const writtenAssets = new Set();
const missingImages = new Set();
const imageExtensions = new Set(['.avif', '.gif', '.jpeg', '.jfif', '.jpg', '.png', '.webp']);
const articleRoutes = new Set(articles.map(item => `/articles/${item.slug}`));
const seriesRoutes = new Set(series.map(item => `/series/${item.slug}`));

function write(path, content) {
  const destination = join(staging, path);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, content);
}

function imageUrl(value = '') {
  if (/^(https?:)?\/\//i.test(value)) return value;

  const embedded = /^data:image\/(png|jpe?g|gif|webp|avif);base64,([a-z\d+/=\s]+)$/i.exec(value);
  if (embedded) {
    const bytes = Buffer.from(embedded[2], 'base64');
    const name = `media/${createHash('sha256').update(bytes).digest('hex')}.${embedded[1].toLowerCase()}`;
    if (!writtenAssets.has(name)) {
      write(name, bytes);
      writtenAssets.add(name);
    }
    return url(name);
  }

  if (!/^\/(audio|images|uploads)\//.test(value)) return '';
  const path = new URL(value, 'https://example.invalid').pathname;
  const publicPath = decodeURIComponent(path.replace(/^\//, ''));
  const file = resolve(publicDir, publicPath);
  if (!file.startsWith(`${publicDir}${sep}`)) return '';
  const isAudio = /^audio\//.test(publicPath);
  if (isAudio && extname(file).toLowerCase() !== '.mp3') return '';
  if (!isAudio && !/^(images|uploads)\//.test(publicPath)) return '';
  if (!isAudio && !imageExtensions.has(extname(file).toLowerCase())) return '';
  if (!existsSync(file)) {
    missingImages.add(path);
    return '';
  }

  // GitHub Pages serves the .jpg extension with the expected MIME type for JFIF files.
  const name = publicPath.replace(/\.jfif$/i, '.jpg');
  if (!writtenAssets.has(name)) {
    const destination = join(staging, decodeURIComponent(name));
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(file, destination);
    writtenAssets.add(name);
  }
  return url(name);
}

function bodyHtml(content = '') {
  return sanitizeHtml(markdown.render(content), {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img'],
    allowedAttributes: {
      a: ['href', 'title'],
      img: ['src', 'alt', 'title', 'loading', 'decoding'],
      '*': ['id', 'class', 'style'],
    },
    allowedStyles: { '*': { 'text-align': [/^(left|right|center|justify)$/] } },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      img: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, src: imageUrl(attribs.src), loading: 'lazy', decoding: 'async' },
      }),
      a: (tagName, attribs) => {
        const match = /^(\/(?:articles|series)\/[^/?#]+)\/?(.*)$/.exec(attribs.href || '');
        if (match && (articleRoutes.has(match[1]) || seriesRoutes.has(match[1]))) {
          attribs.href = `${url(match[1].slice(1))}/${match[2]}`;
        }
        return { tagName, attribs };
      },
    },
    exclusiveFilter: frame => frame.tag === 'img' && !frame.attribs.src,
  });
}

function articleDate(date) {
  const parsed = Date.parse(date);
  return Number.isNaN(parsed) ? '' : dateFormat.format(parsed);
}

try {
  const articleList = articles.map(article => ({
    ...article,
    cover: imageUrl(article.coverImage ?? ''),
    href: url(`articles/${article.slug}/`),
    dateLabel: articleDate(article.date),
  }));
  const collections = series.map(collection => ({
    ...collection,
    cover: imageUrl(collection.coverImage ?? ''),
    href: url(`series/${collection.slug}/`),
    chapters: articleList.filter(article => article.series === collection.title)
      .sort((a, b) => (a.seriesOrder ?? 0) - (b.seriesOrder ?? 0)),
  }));
  const collectionsByTitle = new Map(collections.map(collection => [collection.title, collection]));
  for (const article of articleList) {
    if (article.audioUrl) article.audio = imageUrl(article.audioUrl);
  }
  const map = imageUrl('/images/bg-map.png');
  const templates = createTemplates({ config, url, articles: articleList, collections, map });

  write('index.html', templates.home());
  for (const article of articleList) {
    write(`articles/${article.slug}/index.html`, templates.article(article, bodyHtml(article.content), collectionsByTitle.get(article.series)));
  }
  for (const collection of collections) {
    write(`series/${collection.slug}/index.html`, templates.collection(collection, bodyHtml(collection.content || escapeHtml(collection.description || ''))));
  }
  for (const file of ['style.css', 'library.js']) copyFileSync(join(source, file), join(staging, file));

  rmSync(dist, { recursive: true, force: true, maxRetries: 3 });
  cpSync(staging, dist, { recursive: true });
  console.log(`Built ${articleList.length} articles and ${collections.length} collections in github-pages/dist.`);
  if (missingImages.size) console.warn(`Missing local images: ${[...missingImages].join(', ')}`);
} finally {
  rmSync(staging, { recursive: true, force: true, maxRetries: 3 });
}
