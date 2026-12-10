import { Component, Input, OnChanges } from '@angular/core';
import { cssToken } from '../home/components/bar-chart/bar-chart.component';

/** Evolução de uma única medida (uma só cor, sem legenda). */
@Component({
  selector: 'rep-trend',
  template: `<apx-chart
    *ngIf="opts"
    [series]="opts.series"
    [chart]="opts.chart"
    [colors]="opts.colors"
    [plotOptions]="opts.plotOptions"
    [dataLabels]="opts.dataLabels"
    [grid]="opts.grid"
    [xaxis]="opts.xaxis"
    [yaxis]="opts.yaxis"
    [tooltip]="opts.tooltip"
    [stroke]="opts.stroke"
    [fill]="opts.fill"
    [markers]="opts.markers"
  ></apx-chart>`,
})
export class RepTrendComponent implements OnChanges {
  @Input() labels: string[] = [];
  @Input() values: number[] = [];
  @Input() name = '';
  @Input() money = false;
  @Input() pct = false;
  @Input() type: 'bar' | 'area' = 'bar';
  @Input() height = 260;

  opts: any;

  private fmt = (v: number) =>
    this.pct
      ? `${Math.round(v * 100)}%`
      : this.money
      ? `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(v)} Kz`
      : new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(v);

  private short = (v: number) =>
    this.pct ? `${Math.round(v * 100)}%` : v >= 1e6 ? `${(v / 1e6).toFixed(1).replace('.', ',')} M` : v >= 1e3 ? `${Math.round(v / 1e3)} mil` : String(Math.round(v));

  ngOnChanges() {
    const color = cssToken('--enc-chart', '#ffb81c');
    const font = cssToken('--enc-font', 'Inter, sans-serif');
    const many = this.labels.length > 16;
    this.opts = {
      series: [{ name: this.name, data: this.values }],
      chart: { type: this.type, height: this.height, fontFamily: font, toolbar: { show: false }, zoom: { enabled: false }, parentHeightOffset: 0, animations: { enabled: false } },
      colors: [color],
      plotOptions: { bar: { columnWidth: many ? '70%' : '45%', borderRadius: 4, borderRadiusApplication: 'end' } },
      dataLabels: { enabled: false },
      stroke: { width: this.type === 'area' ? 2 : 0, curve: 'straight' },
      fill: this.type === 'area' ? { type: 'solid', opacity: 0.16 } : { opacity: 1 },
      markers: { size: 0, hover: { size: 5 } },
      grid: { borderColor: '#eef0f4', strokeDashArray: 4, padding: { top: -10, left: 6, right: 6 } },
      xaxis: {
        categories: this.labels,
        axisBorder: { show: false },
        axisTicks: { show: false },
        tickAmount: many ? 10 : undefined,
        labels: { rotate: 0, hideOverlappingLabels: true, style: { colors: '#667085', fontSize: '12px' } },
        tooltip: { enabled: false },
      },
      yaxis: { min: 0, forceNiceScale: true, labels: { style: { colors: '#667085', fontSize: '12px' }, formatter: this.short } },
      tooltip: { y: { formatter: this.fmt, title: { formatter: () => this.name } } },
    };
  }
}
