import { Component, Input, OnChanges, OnInit } from '@angular/core';

/** Lê um token do design system (CSS variable) com valor de reserva. */
export function cssToken(name: string, fallback: string): string {
  const v = getComputedStyle(document.body).getPropertyValue(name).trim();
  return v || fallback;
}

@Component({
  selector: 'grafico-bar-chart',
  templateUrl: './bar-chart.component.html',
  styleUrls: ['./bar-chart.component.scss'],
})
export class BarChartComponent implements OnInit, OnChanges {
  @Input() title = 'Encomendas por período';
  @Input() series: number[] = [0];
  @Input() labels: string[] = [];
  @Input() height = 280;

  chartOptions: any;

  ngOnInit() {
    this.initConfig();
  }

  ngOnChanges() {
    this.initConfig();
  }

  initConfig() {
    const color = cssToken('--enc-chart', '#206bc4');
    const font = cssToken('--enc-font', 'Inter, sans-serif');
    this.chartOptions = {
      series: [{ name: 'Encomendas', data: this.series }],
      chart: {
        type: 'bar',
        height: this.height,
        fontFamily: font,
        toolbar: { show: false },
        parentHeightOffset: 0,
        animations: { enabled: false },
      },
      colors: [color],
      plotOptions: { bar: { columnWidth: '50%', borderRadius: 3 } },
      dataLabels: { enabled: false },
      grid: { borderColor: '#eef0f4', strokeDashArray: 4, padding: { top: -10, left: 4, right: 4 } },
      xaxis: {
        categories: this.labels,
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: { style: { colors: '#667085', fontSize: '12px' } },
      },
      yaxis: { labels: { style: { colors: '#667085', fontSize: '12px' }, formatter: (v: number) => Math.round(v).toString() } },
      tooltip: { y: { formatter: (v: number) => `${v} encomendas` } },
    };
  }
}
