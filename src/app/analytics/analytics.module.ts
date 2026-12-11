import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { AnalyticsRoutingModule } from './analytics-routing.module';
import { AnalyticsDashboardComponent } from './pages/analytics-dashboard/analytics-dashboard.component';
import { SharedModule } from '../shared/shared.module';
import { ReportsUiModule } from '../reports/reports-ui.module';
import { AudienceComponent } from './pages/audience/audience.component';

@NgModule({
  declarations: [AnalyticsDashboardComponent, AudienceComponent],
  imports: [CommonModule, FormsModule, AnalyticsRoutingModule, MatIconModule, MatProgressBarModule, SharedModule, ReportsUiModule],
})
export class AnalyticsModule {}
