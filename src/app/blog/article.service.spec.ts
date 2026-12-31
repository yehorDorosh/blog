import { TransferState, makeStateKey } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ArticleService } from './article.service';

describe('ArticleService', () => {
  let service: ArticleService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    service = TestBed.inject(ArticleService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('uses the cards rendered by the server without a request', () => {
    const cards = [{ id: '1' }] as any;
    TestBed.inject(TransferState).set(makeStateKey<any>('article-cards'), cards);
    service.loadCards();
    expect(service.cards()).toEqual(cards);
  });

  it('requests cards on later navigations', () => {
    service.loadCards();
    http.expectOne('/api/articles?lang=en').flush([{ id: '2' }]);
    expect(service.cards()[0].id).toBe('2');
  });

  it('ignores a transferred article with another url', async () => {
    TestBed.inject(TransferState).set(makeStateKey<any>('article'), { url: 'old' });
    const promise = service.loadArticle('new');
    http.expectOne('/api/articles/new?lang=en').flush({ url: 'new' });
    expect((await promise)?.url).toBe('new');
  });

  it('resolves a missing article to null', async () => {
    const promise = service.loadArticle('missing');
    http
      .expectOne('/api/articles/missing?lang=en')
      .flush(null, { status: 404, statusText: 'Not Found' });
    expect(await promise).toBeNull();
  });

  it('does not delete the article when saving fails', () => {
    spyOn(service, 'deleteArticle');
    spyOn(console, 'error');
    const user = { idToken: 'token', localId: 'user' } as any;
    service['userService'].user.set(user);
    service.saveArticle({ articleId: '1', userId: 'user', date: new Date() } as any);
    http
      .expectOne((req) => req.method === 'PATCH')
      .flush(null, { status: 500, statusText: 'Error' });
    expect(service.deleteArticle).not.toHaveBeenCalled();
  });
});
