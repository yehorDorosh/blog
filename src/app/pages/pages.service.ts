import { Injectable, inject, LOCALE_ID } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Meta } from '@angular/platform-browser';
import { LangList } from '../lang-switcher/lang-switcher.model';

const ORIGIN = 'https://waves-and-mountains.blog';
const LANGS: LangList[] = ['en', 'ru', 'uk'];

/**
 * Manages canonical, hreflang and og:url in <head>.
 * URLs don't depend on the request or window.location, so the server and
 * the browser produce the same tags, without query and hash.
 */
@Injectable({
  providedIn: 'root',
})
export class PagesService {
  private doc = inject(DOCUMENT);
  private meta = inject(Meta);
  // LangSwitcherService.lang() is always 'en' in the browser until hydration ends
  private lang = inject(LOCALE_ID) as LangList;

  /**
   * @param path path after the language prefix: '' for home, 'blog/...' for articles
   * @param langs languages in which the page is available
   */
  setSeoLinks(path: string, langs: LangList[] = LANGS) {
    // drops the tags rendered by the server or left from the previous page
    this.clearSeoLinks();

    const url = this.getUrl(this.lang, path);
    this.addLink({ rel: 'canonical', href: url });
    this.meta.addTag({ property: 'og:url', content: url });

    // hreflang must be mutual, so a page outside of the set doesn't refer to it
    if (!langs.includes(this.lang)) return;

    langs.forEach((lang) => {
      this.addLink({
        rel: 'alternate',
        hreflang: lang,
        href: this.getUrl(lang, path),
      });
    });
    this.addLink({
      rel: 'alternate',
      hreflang: 'x-default',
      href: this.getUrl(langs.includes('en') ? 'en' : langs[0], path),
    });
  }

  clearSeoLinks() {
    this.doc.head
      .querySelectorAll('link[rel="canonical"], link[rel="alternate"][hreflang]')
      .forEach((link) => link.remove());
    this.meta.removeTag('property="og:url"');
  }

  private getUrl(lang: LangList, path: string) {
    return `${ORIGIN}/${lang}/${path}`;
  }

  private addLink(attributes: Record<string, string>) {
    const link = this.doc.createElement('link');
    Object.entries(attributes).forEach(([name, value]) =>
      link.setAttribute(name, value)
    );
    this.doc.head.appendChild(link);
  }
}
