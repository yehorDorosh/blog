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
import Splide from '@splidejs/splide';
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
      this.zone.runOutsideAngular(() => this.initSlider());
    });
  }

  ngOnDestroy() {
    // also runs on the server, where the slider is never created
    if (!this.splide) return;
    window.removeEventListener('load', this.loadSecondSlide);
    this.splide.destroy();
  }

  private initSlider() {
    this.splide = new Splide(this.root().nativeElement, {
      type: 'fade',
      rewind: true,
      autoplay: true,
      interval: 5000,
      pauseOnHover: false,
    });
    this.splide.on('move', (index) => this.load(index, index + 1));
    this.splide.mount();

    // The first slide is the LCP element: nothing competes with it
    if (document.readyState === 'complete') this.loadSecondSlide();
    else window.addEventListener('load', this.loadSecondSlide, { once: true });
  }

  private loadSecondSlide = () => this.load(1);

  private load(...indexes: number[]) {
    this.zone.run(() =>
      this.loaded.update((loaded) => new Set([...loaded, ...indexes]))
    );
  }
}
