import {
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import type { Splide } from '@splidejs/splide';
import { imageUrl } from '../../../utils/image';

@Component({
  selector: 'app-rotor-banner',
  standalone: true,
  imports: [],
  templateUrl: './rotor-banner.component.html',
  styleUrl: './rotor-banner.component.scss',
})
export class RotorBannerComponent implements OnDestroy {
  private zone = inject(NgZone);
  private root = viewChild.required<ElementRef<HTMLElement>>('root');
  private splide?: Splide;
  private destroyed = false;

  // The slider is 600px high, so on phones only the center of a slide is visible
  slides = [1, 2, 3, 4, 5].map((id) => {
    const src = `/api/image/slider/${id}.webp`;
    return { desktop: imageUrl(src, 1600), mobile: imageUrl(src, 800, '3x4') };
  });

  /** The other slides are requested shortly before they are shown. */
  loaded = signal<ReadonlySet<number>>(new Set([0]));

  constructor() {
    afterNextRender(() => {
      // Autoplay ticks on every frame and must not trigger change detection
      this.zone.runOutsideAngular(() => {
        // The first slide is the LCP element, so nothing competes with it.
        // Also, before the stylesheet loads, the arrows would push the page down.
        if (document.readyState === 'complete') this.initSlider();
        else window.addEventListener('load', this.initSlider, { once: true });
      });
    });
  }

  ngOnDestroy() {
    // Also runs on the server, where the slider is never created
    this.destroyed = true;
    this.splide?.destroy();
  }

  private initSlider = async () => {
    const { Splide } = await import('@splidejs/splide');
    if (this.destroyed) return;

    this.splide = new Splide(this.root().nativeElement, {
      type: 'fade',
      rewind: true,
      autoplay: true,
      interval: 5000,
      pauseOnHover: false,
    });
    this.splide.on('move', (index) => this.load(index, index + 1));
    this.splide.mount();
    this.load(1);
  };

  private load(...indexes: number[]) {
    this.zone.run(() =>
      this.loaded.update((loaded) => new Set([...loaded, ...indexes]))
    );
  }
}
