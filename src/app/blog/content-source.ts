import { InjectionToken } from '@angular/core';
import { type BlogArticle, type Tags } from './blog.model';

/**
 * Content already loaded by the server for the page being rendered.
 * Synchronous, so rendering doesn't wait for it. Absent in the browser,
 * during prerendering, in `ng serve` and when Firebase is unavailable.
 */
export const CONTENT_SOURCE = new InjectionToken<{
  articles: BlogArticle[];
  tags: Tags;
}>('CONTENT_SOURCE');
