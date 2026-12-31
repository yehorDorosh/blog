import { type LangList } from '../lang-switcher/lang-switcher.model';
import {
  type ArticleCard,
  type BlogArticle,
  type TranslatableContent,
} from './blog.model';

const LANGS: LangList[] = ['en', 'ru', 'uk'];

export function toLang(value: unknown): LangList {
  return LANGS.find((lang) => lang === value) ?? 'en';
}

/** Only what the article list shows, in one language. */
export function toCard(article: BlogArticle, lang: LangList): ArticleCard {
  return {
    id: article.id!,
    title: article.title?.[lang] ?? '',
    summary: article.summary?.[lang] ?? '',
    pageHero: article.img?.pageHero ?? '',
    date: article.date,
    tags: article.tags ?? [],
    url: article.url,
    top: !!article.top,
  };
}

/** Cards of the articles published in the language. */
export function getCards(articles: BlogArticle[], lang: LangList) {
  return articles
    .filter((article) => article.published?.[lang])
    .map((article) => toCard(article, lang));
}

/**
 * The article with texts in one language only; the others are empty.
 * Never pass the result to the editor: saving it would erase translations.
 */
export function findArticle(
  articles: BlogArticle[],
  url: string,
  lang: LangList
): BlogArticle | undefined {
  const article = articles.find((article) => article.url === url);
  if (!article) return undefined;

  const pick = (content?: TranslatableContent): TranslatableContent => ({
    en: '',
    ru: '',
    uk: '',
    [lang]: content?.[lang] ?? '',
  });

  return {
    ...article,
    title: pick(article.title),
    summary: pick(article.summary),
    content: pick(article.content),
    metaTitle: pick(article.metaTitle),
    metaDescription: pick(article.metaDescription),
    // used by the editor only
    img: { pageHero: article.img?.pageHero ?? '', editorImages: [] },
  };
}
