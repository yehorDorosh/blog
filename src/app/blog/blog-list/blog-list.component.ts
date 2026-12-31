import { Component, computed, inject, input, signal } from '@angular/core';
import { ArticlePreviewComponent } from './article-preview/article-preview.component';
import { ArticleService } from '../article.service';
import { LangSwitcherService } from '../../lang-switcher/lang-switcher.service';
import { toCard } from '../article-card';
import { TagsComponent } from '../tags/tags.component';

@Component({
  selector: 'app-blog-list',
  standalone: true,
  imports: [ArticlePreviewComponent, TagsComponent],
  templateUrl: './blog-list.component.html',
  styleUrl: './blog-list.component.scss',
})
export class BlogListComponent {
  articleService = inject(ArticleService);
  langSwitcherService = inject(LangSwitcherService);

  isAdminAccess = input<boolean>(false);
  simple = input<boolean>(false);

  activeTags = signal<string[]>([]);

  articlesList = computed(() => {
    const cards = this.isAdminAccess()
      ? this.articleService
          .articles()
          .map((article) => toCard(article, this.langSwitcherService.lang()))
      : this.articleService
          .cards()
          .filter(
            (card) =>
              this.activeTags().length === 0 ||
              card.tags.some((tag) => this.activeTags().includes(tag))
          );

    return cards
      .sort((a, b) => {
        if (a.top && !b.top) {
          return -1;
        }
        if (!a.top && b.top) {
          return 1;
        }
        return new Date(b.date).getTime() - new Date(a.date).getTime();
      });
  });

  ngOnInit(): void {
    if (this.isAdminAccess()) {
      this.articleService.getArticles();
    } else {
      this.articleService.loadCards();
    }
  }

  onTagSelected(id: string) {
    this.activeTags.update((tags) => {
      if (tags.includes(id)) {
        return tags.filter((tag) => tag !== id);
      }
      return [...tags, id];
    });
  }
}
