import { Component, input, computed } from '@angular/core';
import { type ArticleCard } from '../../blog.model';
import { RouterLink } from '@angular/router';
import { imageSrcset, imageUrl } from '../../../utils/image';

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

  imageSrc = computed(() => imageUrl(this.article().pageHero, 800));
  imageSrcset = computed(() =>
    imageSrcset(this.article().pageHero, [400, 640, 800, 1200])
  );

  articleDate = computed<string>(() => {
    return new Date(this.article().date).toLocaleDateString();
  });
}
