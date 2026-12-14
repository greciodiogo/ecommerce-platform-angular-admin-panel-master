import { ChangeDetectionStrategy, Component } from '@angular/core';
import { currentSeason } from './season';

/** Monte de neve com uma pequena árvore, por cima do utilizador no fundo do menu (só na época de Natal). */
@Component({
  selector: 'app-sidebar-winter-scene',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg *ngIf="active" class="sn-scene" viewBox="0 -6 260 46" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <path d="M0 40 V30 Q40 18 90 28 T180 24 T260 30 V40 Z" fill="#EEF2F7" />
      <g transform="translate(188 -6) scale(1.35)">
        <rect x="9" y="26" width="4" height="6" fill="#8B5E34" />
        <path d="M11 2 L22 18 H0 Z" fill="#2F855A" />
        <path d="M11 9 L24 27 H-2 Z" fill="#22543D" />
        <circle cx="7" cy="16" r="1.6" fill="#E03131" class="sn-blink" />
        <circle cx="15" cy="21" r="1.6" fill="#F2C94C" class="sn-blink sn-d2" />
        <circle cx="10" cy="24" r="1.6" fill="#1C7ED6" class="sn-blink sn-d3" />
        <path d="M11 -2 l1.3 2.8 3 .3 -2.3 2 .7 3 -2.7 -1.6 -2.7 1.6 .7 -3 -2.3 -2 3 -.3z" fill="#F2C94C" />
      </g>
      <g transform="translate(150 12) scale(1.25)">
        <rect x="0" y="0" width="14" height="12" rx="1.5" fill="#E03131" />
        <rect x="6" y="0" width="2.5" height="12" fill="#F2C94C" />
        <rect x="0" y="4.5" width="14" height="2.5" fill="#F2C94C" />
      </g>
    </svg>
  `,
  styles: [
    `
      :host { display: block; position: relative; z-index: 1; }
      .sn-scene { display: block; width: 100%; height: 46px; margin-bottom: -6px; }
      .sn-blink { animation: sn-blink 2.4s ease-in-out infinite; }
      .sn-d2 { animation-delay: .8s; }
      .sn-d3 { animation-delay: 1.6s; }
      @keyframes sn-blink { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
      @media (prefers-reduced-motion: reduce) { .sn-blink { animation: none; } }
    `,
  ],
})
export class SidebarWinterSceneComponent {
  readonly active = currentSeason().season === 'christmas';
}
