import { Component, input, computed } from '@angular/core';
import { type ArticleCard } from '../../blog.model';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'li[appArticlePreview]',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './article-preview.component.html',
  styleUrl: './article-preview.component.scss',
})
export class ArticlePreviewComponent {
  article = input.required<ArticleCard>();
  simple = input<boolean>(false);
  order = input<'odd' | 'even'>('odd');

  articleDate = computed<string>(() => {
    return new Date(this.article().date).toLocaleDateString();
  });
}
