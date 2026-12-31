import {
  Injectable,
  inject,
  signal,
  afterNextRender,
  PLATFORM_ID,
  LOCALE_ID,
} from '@angular/core';
import { LangList } from './lang-switcher.model';
import { Location, isPlatformBrowser } from '@angular/common';

@Injectable({
  providedIn: 'root',
})
export class LangSwitcherService {
  langList: LangList[] = ['en', 'ru', 'uk'];
  // Same value on the server and in the browser, so hydration doesn't switch languages
  private initialLang =
    this.langList.find((lang) => lang === inject(LOCALE_ID)) ?? 'en';
  lang = signal<LangList>(this.initialLang);
  editorLang = signal<LangList>(this.initialLang);
  setLang = () => {};

  private location = inject(Location);
  private platformId = inject(PLATFORM_ID);

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      afterNextRender(() => {
        this.setLang = () => {
          const lang = this.location
            .prepareExternalUrl('/')
            .replace(/\//g, '') as LangList;
          this.editorLang.set(lang);
          this.lang.set(lang);
        };
      });
    }
  }

  changeLanguage(lang: string) {
    const currentUrl = window.location.pathname;
    const segments = currentUrl.split('/');
    segments[1] = lang;
    const newUrl = segments.join('/');
    window.location.href = newUrl;
  }
}
