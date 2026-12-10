import { Component } from '@angular/core';
import { APP_ENV } from '../../core/env/app-env';

@Component({
  selector: 'app-layout',
  templateUrl: './layout.component.html',
  styleUrls: ['./layout.component.scss'],
})
export class LayoutComponent {
  readonly env = APP_ENV;
  readonly isTest = APP_ENV !== 'production';
}
