import type {
  BlogArticle,
  BlogArticleResponse,
  GetTagsResponse,
  Tags,
} from '../../src/app/blog/blog.model';

/** Returns null when the data hasn't changed since the given ETag. */
export type FetchJson = <T>(
  path: string,
  etag?: string
) => Promise<{ data: T; etag?: string } | null>;

export interface Content {
  articles: BlogArticle[];
  tags: Tags;
}

/**
 * Keeps articles and tags in memory, so a page view doesn't download the whole
 * database. Unchanged data costs an empty 304 response per refresh.
 */
export class ContentStore {
  private content?: Content;
  private etags: { blog?: string; tags?: string } = {};
  private pending?: Promise<Content>;
  private timer?: NodeJS.Timeout;

  // no parameter property: node --test runs this file without compiling
  private fetchJson: FetchJson;

  constructor(fetchJson: FetchJson) {
    this.fetchJson = fetchJson;
  }

  /** Refreshes the content periodically, so requests never wait for Firebase. */
  start(intervalMs: number) {
    if (this.timer) return;
    const tick = () =>
      this.refresh().catch((err) =>
        console.error('Error refreshing content:', err)
      );
    this.timer = setInterval(tick, intervalMs);
    this.timer.unref();
    tick();
  }

  stop() {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  async get(): Promise<Content> {
    return this.content ?? this.refresh();
  }

  /** Keeps the previous content if Firebase is unavailable. */
  refresh(): Promise<Content> {
    this.pending ??= this.load().finally(() => (this.pending = undefined));
    return this.pending;
  }

  /** For use after an edit: a load that is already running may miss it. */
  async refreshAfterEdit(): Promise<Content> {
    await this.pending?.catch(() => undefined);
    return this.refresh();
  }

  private async load(): Promise<Content> {
    const [blog, tags] = await Promise.all([
      this.fetchJson<BlogArticleResponse | null>('blog', this.etags.blog),
      this.fetchJson<GetTagsResponse | null>('tags', this.etags.tags),
    ]);

    this.content = {
      articles: blog ? toArticles(blog.data) : this.content?.articles ?? [],
      tags: tags ? toTags(tags.data) : this.content?.tags ?? [],
    };
    if (blog) this.etags.blog = blog.etag;
    if (tags) this.etags.tags = tags.etag;
    return this.content;
  }
}

function toArticles(response: BlogArticleResponse | null): BlogArticle[] {
  return Object.entries(response ?? {})
    .flatMap(([userId, articles]) =>
      Object.entries(articles).map(([id, article]) => ({
        id,
        userId,
        ...article,
      }))
    )
    .reverse();
}

function toTags(response: GetTagsResponse | null): Tags {
  return Object.entries(response ?? {}).flatMap(([userId, tags]) =>
    Object.entries(tags).map(([id, { label }]) => ({ id, userId, label }))
  );
}
