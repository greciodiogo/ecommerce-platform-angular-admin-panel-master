import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { NgApexchartsModule } from 'ng-apexcharts';
import { SharedModule } from '../shared/shared.module';
import { ReportsComponent } from './reports.component';
import { RepTrendComponent } from './rep-trend.component';
import { RepBarsComponent } from './rep-bars.component';

@NgModule({
  declarations: [ReportsComponent, RepTrendComponent, RepBarsComponent],
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatProgressBarModule,
    NgApexchartsModule,
    SharedModule,
    RouterModule.forChild([{ path: '', component: ReportsComponent, title: 'Relatórios' }]),
  ],
})
export class ReportsModule {}
