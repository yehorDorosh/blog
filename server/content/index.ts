import { environment } from '../../src/environments/environment';
import { ContentStore, type FetchJson } from './content-store';

const REFRESH_INTERVAL = 60_000;
const REQUEST_TIMEOUT = 10_000;

const fetchJson: FetchJson = async (path, etag) => {
  const response = await fetch(`${environment.fireBase.apiUrl}/${path}.json`, {
    headers: {
      'X-Firebase-ETag': 'true',
      ...(etag ? { 'If-None-Match': etag } : {}),
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });

  if (response.status === 304) return null;
  if (!response.ok) {
    throw new Error(`Firebase responded ${response.status} for ${path}`);
  }
  return {
    data: await response.json(),
    etag: response.headers.get('etag') ?? undefined,
  };
};

// Every locale is a separate bundle in the same process: they share one store
const shared = globalThis as { __blogContentStore?: ContentStore };

export function getContentStore(): ContentStore {
  if (!shared.__blogContentStore) {
    shared.__blogContentStore = new ContentStore(fetchJson);
    shared.__blogContentStore.start(REFRESH_INTERVAL);
  }
  return shared.__blogContentStore;
}
