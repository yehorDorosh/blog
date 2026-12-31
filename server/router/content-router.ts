import { Router, type RequestHandler } from 'express';
import { getContentStore } from '../content';
import isAuth from '../midleware/is-auth.js';
import {
  findArticle,
  getCards,
  toLang,
} from '../../src/app/blog/article-card';

export const contentRouter = Router();

// The browser keeps a copy but always revalidates it, Express answers 304
const revalidate: RequestHandler = (req, res, next) => {
  res.set('Cache-Control', 'no-cache');
  next();
};

contentRouter.get('/articles', revalidate, async (req, res, next) => {
  try {
    const { articles } = await getContentStore().get();
    res.json(getCards(articles, toLang(req.query['lang'])));
  } catch (err) {
    next(err);
  }
});

contentRouter.get('/articles/:url', revalidate, async (req, res, next) => {
  try {
    const { articles } = await getContentStore().get();
    const article = findArticle(
      articles,
      req.params['url'],
      toLang(req.query['lang'])
    );
    if (!article) return res.status(404).json(null);
    return res.json(article);
  } catch (err) {
    return next(err);
  }
});

contentRouter.get('/tags', revalidate, async (req, res, next) => {
  try {
    const { tags } = await getContentStore().get();
    res.json(tags);
  } catch (err) {
    next(err);
  }
});

// The admin panel writes to Firebase directly and calls this afterwards
contentRouter.post('/content/refresh', isAuth, async (req, res, next) => {
  try {
    await getContentStore().refreshAfterEdit();
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
