import { ChangeDetectionStrategy, Component } from '@angular/core';
import { currentSeason } from './season';

/**
 * Neve suave no menu lateral durante a época de Natal (1/12 a 6/1, todos os anos).
 * Fora da época não desenha nada. Não bloqueia cliques e respeita "reduzir movimento".
 */
@Component({
  selector: 'app-sidebar-snow',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *ngIf="active">
      <div class="sn-snow" aria-hidden="true">
        <span
          *ngFor="let f of flakes"
          class="sn-flake"
          [style.left.%]="f.x"
          [style.width.px]="f.size"
          [style.height.px]="f.size"
          [style.opacity]="f.opacity"
          [style.animation-duration.s]="f.duration"
          [style.animation-delay.s]="f.delay"
        ></span>
      </div>
    </ng-container>
  `,
  styles: [
    `
      :host { display: contents; }
      .sn-snow { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 0; }
      .sn-flake {
        position: absolute; top: -12px; border-radius: 50%;
        background: #b9c6d8;
        animation-name: sn-fall; animation-timing-function: linear; animation-iteration-count: infinite;
      }
      @keyframes sn-fall {
        0% { transform: translate3d(0, -12px, 0); }
        50% { transform: translate3d(14px, 50vh, 0); }
        100% { transform: translate3d(-6px, 102vh, 0); }
      }
      @media (prefers-reduced-motion: reduce) { .sn-snow { display: none; } }
    `,
  ],
})
export class SidebarSnowComponent {
  readonly active = currentSeason().season === 'christmas';

  /** posições fixas (pseudo-aleatórias) para a neve não "saltar" entre páginas */
  readonly flakes = Array.from({ length: 18 }, (_, i) => {
    const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
    return {
      x: Math.round(r(1) * 96),
      size: 3 + Math.round(r(2) * 4),
      opacity: 0.35 + r(3) * 0.4,
      duration: 14 + Math.round(r(4) * 12),
      delay: -Math.round(r(5) * 26),
    };
  });
}
