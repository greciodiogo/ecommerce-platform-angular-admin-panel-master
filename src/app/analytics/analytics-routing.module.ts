import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AnalyticsDashboardComponent } from './pages/analytics-dashboard/analytics-dashboard.component';
import { AudienceComponent } from './pages/audience/audience.component';

const routes: Routes = [
  {
    path: '',
    component: AnalyticsDashboardComponent,
  },
  {
    path: 'audiencia',
    title: 'Audiência',
    component: AudienceComponent,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AnalyticsRoutingModule {}
