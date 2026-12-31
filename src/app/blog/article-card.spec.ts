import { findArticle, getCards, toLang } from './article-card';
import { type BlogArticle } from './blog.model';

const text = (value: string) => ({
  en: `${value} en`,
  ru: `${value} ru`,
  uk: `${value} uk`,
});

const article: BlogArticle = {
  id: '1',
  userId: 'user',
  title: text('title'),
  summary: text('summary'),
  content: text('content'),
  img: { pageHero: '/api/image/1/a.webp', editorImages: ['x'] },
  published: { en: true, ru: false, uk: true },
  date: 'Thu Jan 01 2026',
  author: 'admin',
  tags: ['t'],
  url: 'article',
  autoUrl: true,
  metaTitle: text('meta'),
  metaDescription: text('description'),
  top: false,
};

describe('article-card', () => {
  it('creates cards without the article content', () => {
    expect(getCards([article], 'uk')).toEqual([
      {
        id: '1',
        title: 'title uk',
        summary: 'summary uk',
        pageHero: '/api/image/1/a.webp',
        date: 'Thu Jan 01 2026',
        tags: ['t'],
        url: 'article',
        top: false,
      },
    ]);
  });

  it('skips articles unpublished in the language and incomplete ones', () => {
    expect(getCards([article, {} as BlogArticle], 'ru')).toEqual([]);
  });

  it('returns an article with one language and keeps the source intact', () => {
    const found = findArticle([article], 'article', 'ru')!;
    expect(found.content).toEqual({ en: '', ru: 'content ru', uk: '' });
    expect(found.published).toEqual(article.published);
    expect(article.content.en).toBe('content en');
    expect(findArticle([article], 'missing', 'ru')).toBeUndefined();
  });

  it('falls back to English for an unknown language', () => {
    expect(toLang('ru')).toBe('ru');
    expect(toLang('de')).toBe('en');
    expect(toLang(['ru'])).toBe('en');
  });
});
