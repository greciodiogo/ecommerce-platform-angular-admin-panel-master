import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgApexchartsModule } from 'ng-apexcharts';
import { SharedModule } from '../shared/shared.module';
import { RepTrendComponent } from './rep-trend.component';
import { RepBarsComponent } from './rep-bars.component';

/** Gráfico de evolução e lista de barras, partilhados por Relatórios e App Analytics. */
@NgModule({
  declarations: [RepTrendComponent, RepBarsComponent],
  imports: [CommonModule, NgApexchartsModule, SharedModule],
  exports: [RepTrendComponent, RepBarsComponent],
})
export class ReportsUiModule {}
