import { Component, Input, OnChanges, OnInit } from '@angular/core';
import { cssToken } from '../bar-chart/bar-chart.component';

/** Paleta fixa para estados, distinguível também em claro/escuro. */
const PALETTE = ['#206bc4', '#e0a800', '#2fb344', '#d63939', '#7048e8', '#0b7285', '#f76707', '#667085'];

@Component({
  selector: 'grafico-pie-chart',
  templateUrl: './pie-chart.component.html',
  styleUrls: ['./pie-chart.component.scss'],
})
export class PieChartComponent implements OnInit, OnChanges {
  @Input() title = 'Estado das encomendas';
  @Input() series: number[] = [];
  @Input() labels: string[] = [];
  /** Cor de cada fatia (mesma ordem de labels); sem isto usa a paleta */
  @Input() colors: string[] = [];
  @Input() height = 300;

  chartOptions: any;

  ngOnInit() {
    this.initChart();
  }

  ngOnChanges() {
    this.initChart();
  }

  initChart() {
    const font = cssToken('--enc-font', 'Inter, sans-serif');
    this.chartOptions = {
      series: this.series,
      labels: this.labels,
      chart: { type: 'donut', height: this.height, fontFamily: font, animations: { enabled: false } },
      colors: this.colors.length ? this.colors : PALETTE,
      stroke: { width: 2, colors: ['#ffffff'] },
      dataLabels: { enabled: false },
      legend: { position: 'bottom', fontSize: '13px', labels: { colors: '#344054' }, markers: { width: 8, height: 8, radius: 4 } },
      plotOptions: {
        pie: {
          donut: {
            size: '68%',
            labels: { show: true, total: { show: true, label: 'Total', color: '#667085', fontSize: '13px' }, value: { fontSize: '22px', fontWeight: 700, color: '#1d2430' } },
          },
        },
      },
      tooltip: { y: { formatter: (v: number) => `${v}` } },
    };
  }
}
