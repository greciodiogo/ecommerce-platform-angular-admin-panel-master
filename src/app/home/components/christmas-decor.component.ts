import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/** Decoração de Natal do dashboard: ilustração (presentes + árvore) ou fio de luzes. Só SVG/CSS, sem imagens externas. */
@Component({
  selector: 'app-christmas-decor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container [ngSwitch]="kind">
      <!-- Fio de luzes no topo do cartão -->
      <svg *ngSwitchCase="'lights'" class="xm-lights" viewBox="0 0 600 34" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 6 Q 50 30 100 6 Q 150 30 200 6 Q 250 30 300 6 Q 350 30 400 6 Q 450 30 500 6 Q 550 30 600 6" fill="none" stroke="#1f5f3f" stroke-width="2" vector-effect="non-scaling-stroke" />
      </svg>
      <div *ngSwitchCase="'lights'" class="xm-bulbs" aria-hidden="true">
        <span *ngFor="let b of bulbs; let i = index" class="xm-bulb" [style.left.%]="b.x" [style.top.px]="b.y" [style.background]="b.c" [style.animation-delay.ms]="i * 230"></span>
      </div>

      <!-- Ilustração: árvore + presentes -->
      <svg *ngSwitchDefault class="xm-illustration" width="230" height="170" viewBox="0 0 230 170" role="img" aria-label="Ilustração de Natal: árvore e presentes">
        <ellipse cx="118" cy="86" rx="104" ry="72" fill="#F4F6FA" />
        <ellipse cx="118" cy="152" rx="92" ry="6" fill="#E4E7EC" />
        <!-- árvore -->
        <rect x="149" y="128" width="12" height="22" rx="2" fill="#8B5E34" />
        <path d="M155 34 L192 92 H118 Z" fill="#2F855A" />
        <path d="M155 58 L200 120 H110 Z" fill="#276749" />
        <path d="M155 82 L206 136 H104 Z" fill="#22543D" />
        <path d="M128 104 Q155 116 184 98" fill="none" stroke="#F2C94C" stroke-width="2" />
        <path d="M120 126 Q156 138 194 118" fill="none" stroke="#F2C94C" stroke-width="2" />
        <circle cx="140" cy="84" r="4" fill="#E03131" />
        <circle cx="170" cy="78" r="4" fill="#F2C94C" />
        <circle cx="132" cy="112" r="4" fill="#F2C94C" />
        <circle cx="162" cy="108" r="4" fill="#E03131" />
        <circle cx="186" cy="126" r="4" fill="#E03131" />
        <circle cx="146" cy="130" r="4" fill="#F2C94C" />
        <path d="M155 20 l4 9 10 1 -8 6 3 10 -9 -6 -9 6 3 -10 -8 -6 10 -1z" fill="#F2C94C" />
        <!-- presentes -->
        <rect x="40" y="106" width="50" height="44" rx="4" fill="#E03131" />
        <rect x="61" y="106" width="8" height="44" fill="#F2C94C" />
        <rect x="40" y="120" width="50" height="7" fill="#F2C94C" />
        <path d="M65 106 c-12 -14 -22 -4 -10 0 M65 106 c12 -14 22 -4 10 0" fill="none" stroke="#F2C94C" stroke-width="3" stroke-linecap="round" />
        <rect x="88" y="122" width="34" height="28" rx="3" fill="#1C7ED6" />
        <rect x="102" y="122" width="6" height="28" fill="#fff" />
        <rect x="88" y="132" width="34" height="5" fill="#fff" />
        <!-- flocos -->
        <g stroke="#98A2B3" stroke-width="1.6" stroke-linecap="round">
          <path d="M36 44v12M30 50h12M32 46l8 8M40 46l-8 8" />
          <path d="M208 52v8M204 56h8" />
          <path d="M92 30v8M88 34h8" />
        </g>
      </svg>
    </ng-container>
  `,
  styles: [
    `
      :host { display: contents; }
      .xm-illustration { flex: none; max-width: 100%; height: auto; }
      .xm-lights { position: absolute; left: 0; top: 0; width: 100%; height: 34px; pointer-events: none; }
      .xm-bulbs { position: absolute; inset: 0 0 auto 0; height: 30px; pointer-events: none; }
      .xm-bulb {
        position: absolute; width: 8px; height: 11px; border-radius: 50% 50% 45% 45%;
        transform: translateX(-50%); box-shadow: 0 0 6px currentColor;
        animation: xm-twinkle 2.4s ease-in-out infinite;
      }
      @keyframes xm-twinkle { 0%, 100% { opacity: 1; } 50% { opacity: .45; } }
      @media (prefers-reduced-motion: reduce) { .xm-bulb { animation: none; } }
    `,
  ],
})
export class ChristmasDecorComponent {
  @Input() kind: 'illustration' | 'lights' = 'illustration';

  /** lâmpadas ao longo do fio (posição em % e altura aproximada da curva) */
  readonly bulbs = Array.from({ length: 12 }, (_, i) => {
    const x = 4 + i * 8.4;
    // o fio tem 6 arcos; a lâmpada fica pendurada no ponto do fio por cima dela
    const t = ((x / 100) * 6) % 1;
    const wire = 6 + 48 * t * (1 - t);
    return { x, y: wire - 1, c: ['#E03131', '#F2C94C', '#2F9E44', '#1C7ED6'][i % 4] };
  });
}
