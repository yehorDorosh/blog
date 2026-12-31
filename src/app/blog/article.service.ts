import {
  Injectable,
  inject,
  signal,
  DestroyRef,
  OnInit,
  PLATFORM_ID,
  TransferState,
  makeStateKey,
} from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { environment } from '../../environments/environment';
import {
  HttpClient,
  HttpErrorResponse,
  HttpHeaders,
} from '@angular/common/http';
import { UserService } from '../user/user.service';
import { LangSwitcherService } from '../lang-switcher/lang-switcher.service';
import { CONTENT_SOURCE } from './content-source';
import { ContentRefreshService } from './content-refresh.service';
import { findArticle, getCards } from './article-card';
import {
  type ArticleCard,
  type FireBaseResponse,
  type BlogArticle,
  type BlogArticleResponse,
  type TranslatableContent,
  type TagId,
  type TranslatableCheckbox,
} from './blog.model';
import { Subscription, firstValueFrom } from 'rxjs';
import { Router } from '@angular/router';

const CARDS_KEY = makeStateKey<ArticleCard[]>('article-cards');
const ARTICLE_KEY = makeStateKey<BlogArticle>('article');

@Injectable({
  providedIn: 'root',
})
export class ArticleService implements OnInit {
  private httpClient = inject(HttpClient);
  private userService = inject(UserService);
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);
  private langSwitcherService = inject(LangSwitcherService);
  private contentRefresh = inject(ContentRefreshService);
  private contentSource = inject(CONTENT_SOURCE, { optional: true });
  private transferState = inject(TransferState);
  private isServer = isPlatformServer(inject(PLATFORM_ID));

  private getArticleImgsSubscription!: Subscription;

  articleImages: string[] = [];
  editorImages: string[] = [];
  articleId = signal<string | null>(null);
  /** Complete articles in every language. Loaded in the admin panel only. */
  articles = signal<BlogArticle[]>([]);
  /** Cards of the published articles in the current language. */
  cards = signal<ArticleCard[]>([]);
  /** The article being read, in the current language only: not for editing. */
  currentArticle = signal<BlogArticle | null>(null);
  articleImageList = signal<string[]>([]);

  ngOnInit() {
    this.destroyRef.onDestroy(() => {
      this.getArticleImgsSubscription.unsubscribe();
    });
  }

  loadCards() {
    const lang = this.langSwitcherService.lang();

    if (this.isServer) {
      if (!this.contentSource) return;
      const cards = getCards(this.contentSource.articles, lang);
      this.cards.set(cards);
      this.transferState.set(CARDS_KEY, cards);
      return;
    }

    const transferred = this.transferState.get(CARDS_KEY, null);
    if (transferred) {
      this.transferState.remove(CARDS_KEY);
      this.cards.set(transferred);
      return;
    }

    this.httpClient
      .get<ArticleCard[]>('/api/articles', { params: { lang } })
      .subscribe({
        next: (cards) => this.cards.set(cards),
        error: (error) => console.error(error),
      });
  }

  /** Resolves to null if there is no such article. */
  async loadArticle(url: string): Promise<BlogArticle | null> {
    const lang = this.langSwitcherService.lang();

    if (this.isServer) {
      const article =
        findArticle(this.contentSource?.articles ?? [], url, lang) ?? null;
      this.currentArticle.set(article);
      if (article) this.transferState.set(ARTICLE_KEY, article);
      return article;
    }

    const transferred = this.transferState.get(ARTICLE_KEY, null);
    this.transferState.remove(ARTICLE_KEY);
    if (transferred?.url === url) {
      this.currentArticle.set(transferred);
      return transferred;
    }

    try {
      const article = await firstValueFrom(
        this.httpClient.get<BlogArticle>(
          `/api/articles/${encodeURIComponent(url)}`,
          { params: { lang } }
        )
      );
      this.currentArticle.set(article);
      return article;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) {
        this.currentArticle.set(null);
        return null;
      }
      throw error;
    }
  }

  /** Loads complete articles straight from Firebase, for the admin panel. */
  getArticles() {
    this.httpClient
      .get<BlogArticleResponse>(
        `${
          environment.fireBase.apiUrl
        }/blog.json?orderBy="date"&cache=${new Date().getTime()}`
      )
      .subscribe({
        next: (response) => {
          if (!environment.production) console.log('Get articles completed.');

          if (!response) {
            this.articles.set([]);
          } else {
            const articlesArray = Object.keys(response)
              .flatMap((localId) =>
                Object.keys(response[localId]).map((articleId) => {
                  return {
                    id: articleId,
                    userId: localId,
                    ...response[localId][articleId],
                  };
                })
              )
              .reverse();
            this.articles.set(articlesArray);
          }
        },
        error: (error) => {
          console.error(error);
        },
      });
  }

  findLoadedArticle(articleId?: string): BlogArticle | undefined {
    const current = this.currentArticle();
    return (
      this.articles().find((article) => article.id === articleId) ??
      (current && current.id === articleId ? current : undefined)
    );
  }

  createEmptyArticle() {
    if (!this.userService.getToken) return;

    const subscription = this.httpClient
      .post<FireBaseResponse>(
        `${environment.fireBase.apiUrl}/blog/${
          this.userService.user()?.localId
        }.json?auth=${this.userService.getToken}`,
        {}
      )
      .subscribe({
        next: (response) => {
          if (!environment.production)
            console.log('Create new empty article.', response);
          this.articleId.set(response.name);
        },
        error: (error) => {
          console.error(error);
          this.router.navigate(['admin']);
        },
        complete: () => {
          subscription.unsubscribe();
        },
      });
  }

  uploadImage(articleId: string, file: File) {
    const formData = new FormData();
    formData.append('image', file);

    const headers = new HttpHeaders().set(
      'Authorization',
      `Bearer ${this.userService.getToken}`
    );

    const promise = new Promise<string>((resolve, reject) => {
      const imagePath = `/api/image/${articleId}/${file.name}`;

      const subscription = this.httpClient
        .post(`/api/upload-image?id=${articleId}`, formData, {
          headers,
        })
        .subscribe({
          next: (response) => {
            this.articleImages.push(imagePath);
            if (!environment.production) console.log('Upload image', response);
            resolve(imagePath);
          },
          error: (error) => {
            console.error('Upload image error', error);
            reject(error);
          },
          complete: () => {
            subscription.unsubscribe();
          },
        });
    });

    return promise;
  }

  saveArticle(articleData: {
    articleId: string;
    userId: string;
    title: TranslatableContent;
    summary: TranslatableContent;
    content: TranslatableContent;
    pageHeroPath: string;
    published: TranslatableCheckbox;
    author: string;
    date: Date;
    tags: TagId[];
    url: string;
    autoUrl: boolean;
    metaTitle: TranslatableContent;
    metaDescription: TranslatableContent;
    top: boolean;
  }) {
    if (!this.userService.getToken) return;

    const subscription = this.httpClient
      .patch(
        `${environment.fireBase.apiUrl}/blog/${
          articleData.userId || this.userService.user()?.localId
        }/${articleData.articleId}.json?auth=${this.userService.getToken}`,
        {
          title: articleData.title,
          summary: articleData.summary,
          content: articleData.content,
          img: {
            pageHero: articleData.pageHeroPath,
            editorImages: this.editorImages,
          },
          published: articleData.published,
          author: articleData.author,
          date: articleData.date.toDateString(),
          tags: articleData.tags,
          url: articleData.url,
          autoUrl: articleData.autoUrl,
          metaTitle: articleData.metaTitle,
          metaDescription: articleData.metaDescription,
          top: articleData.top,
        }
      )
      .subscribe({
        next: async (response) => {
          if (!environment.production) console.log('Save article', response);
          // the article page is rendered from the server's copy
          await this.contentRefresh.refresh();
          this.router.navigate(['blog', articleData.url], {
            state: { canLeave: true },
          });
        },
        error: (error) => {
          console.error(error);
        },
        complete: () => {
          subscription.unsubscribe();
        },
      });
  }

  deleteArticle(articleId: string) {
    const userId = this.findLoadedArticle(articleId)?.userId;

    if (!this.userService.getToken || !userId) return;

    const subscription = this.httpClient
      .delete<null>(
        `${environment.fireBase.apiUrl}/blog/${userId}/${articleId}.json?auth=${this.userService.getToken}`
      )
      .subscribe({
        next: async (response) => {
          this.deleteImage(`/api/image/${articleId}`);

          if (!environment.production) console.log('Delete article', response);
          await this.contentRefresh.refresh();
          this.router.navigate(['../'], {
            replaceUrl: true,
            state: { canLeave: true },
          });
        },
        error: (error) => {
          console.error('Delete article error', error);
        },
        complete: () => {
          subscription.unsubscribe();
        },
      });
  }

  deleteImage(imagePath: string, articleId?: string) {
    const headers = new HttpHeaders().set(
      'Authorization',
      `Bearer ${this.userService.getToken}`
    );

    const subscription = this.httpClient
      .delete(`${imagePath}`, { headers })
      .subscribe({
        next: (response) => {
          this.articleImages = this.articleImages.filter(
            (img) => img !== imagePath
          );
          if (articleId) this.getAricleImgs(articleId);
          if (!environment.production) console.log('Remove image.', response);
        },
        error: (error) => {
          console.error('Remove image error', error);
        },
        complete: () => {
          subscription.unsubscribe();
        },
      });
  }

  getAricleImgs(articleId: string) {
    const headers = new HttpHeaders().set(
      'Authorization',
      `Bearer ${this.userService.getToken}`
    );

    this.getArticleImgsSubscription = this.httpClient
      .get<string[]>(`/api/image/${articleId}`, { headers })
      .subscribe({
        next: (response) => {
          if (!environment.production)
            console.log('Get article images', response);
          this.articleImageList.set(response);
          this.editorImages = response.map(
            (imgPath) => `/api/image/${imgPath}`
          );
        },
        error: (error) => {
          console.error('Get article images error', error);
        },
      });
  }
}
