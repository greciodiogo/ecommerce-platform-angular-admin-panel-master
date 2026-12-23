import { MatSnackBarModule } from '@angular/material/snack-bar';
import { ErrorHandler, NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { environment } from '../environments/environment';
import { ApiModule, Configuration, ConfigurationParameters } from './core/api';
import { HttpClientModule, HTTP_INTERCEPTORS } from '@angular/common/http';
import { CoreAuthInterceptor } from './core/auth/core/core-auth.interceptor';
import { SessionExpiredInterceptor } from './core/auth/session/session-expired.interceptor';
import { SessionWarningComponent } from './core/auth/session/session-warning.component';
import { NewOrderBannerComponent } from './core/alerts/new-order-banner.component';
import { ReleaseNotesCardComponent, ReleaseNotesDialogComponent } from './core/release-notes/release-notes-card.component';
import { MatDialogModule } from '@angular/material/dialog';
import { NewVersionBannerComponent } from './core/version/new-version-banner.component';
import { ChunkReloadErrorHandler } from './core/chunk-reload-error-handler';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatBadgeModule } from '@angular/material/badge';
import {MatMenuModule} from '@angular/material/menu';
import { LayoutComponent } from './components/layout/layout.component';
import { ToolbarComponent } from './components/toolbar/toolbar.component';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { SidenavComponent } from './components/sidenav/sidenav.component';
import { SidebarSnowComponent } from './shared/season/sidebar-snow.component';
import { SidebarWinterSceneComponent } from './shared/season/sidebar-winter-scene.component';
import { StoreModule } from '@ngrx/store';
import { StoreDevtoolsModule } from '@ngrx/store-devtools';
import { EffectsModule } from '@ngrx/effects';
import { AuthModule } from './core/auth/auth.module';
import { SettingsModule } from './settings/settings.module';
import { MarkdownModule } from 'ngx-markdown';
import { TitleStrategy } from '@angular/router';
import { EncTitleStrategy } from './core/title/enc-title.strategy';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { PtPaginatorIntl } from './core/i18n/pt-paginator-intl';

import * as fromCatalog from './catalog/store';
import { clearStateOnAuthChange } from './core/auth/store/clear-state.meta-reducer';
import { NotificationsEffects } from './catalog/store/effects';

export const apiConfigFactory = () => {
  const params: ConfigurationParameters = {
    basePath: environment.apiUrl,
    withCredentials: true,
  };
  return new Configuration(params);
};

@NgModule({
  declarations: [
    AppComponent,
    LayoutComponent,
    ToolbarComponent,
    SidenavComponent,
    SidebarSnowComponent,
    SidebarWinterSceneComponent,
    SessionWarningComponent,
    NewOrderBannerComponent,
    NewVersionBannerComponent,
    ReleaseNotesCardComponent,
    ReleaseNotesDialogComponent,
  ],
  imports: [
    BrowserModule,
    HttpClientModule,
    AppRoutingModule,
    ApiModule.forRoot(apiConfigFactory),
    BrowserAnimationsModule,
    // snackbar na raiz: os efeitos das encomendas também correm no módulo do Dashboard
    MatSnackBarModule,
    MatDialogModule,
    AuthModule,
    SettingsModule,
    MatIconModule,
    MatToolbarModule,
    MatBadgeModule,
    MatMenuModule,
    MatButtonModule,
    MatSidenavModule,
    MatListModule,
    StoreModule.forRoot({}, { metaReducers: [clearStateOnAuthChange] }),
    StoreModule.forFeature(
      fromCatalog.catalogFeatureKey, 
      fromCatalog.reducers,
    ),   
    StoreDevtoolsModule.instrument({
      maxAge: 25,
      logOnly: environment.production,
    }),
    EffectsModule.forRoot([]),
    EffectsModule.forFeature([NotificationsEffects]),
    MarkdownModule.forRoot(),
  ],
  providers: [
    { provide: HTTP_INTERCEPTORS, useClass: CoreAuthInterceptor, multi: true },
    { provide: HTTP_INTERCEPTORS, useClass: SessionExpiredInterceptor, multi: true },
    { provide: ErrorHandler, useClass: ChunkReloadErrorHandler },
    { provide: TitleStrategy, useExisting: EncTitleStrategy },
    { provide: MatPaginatorIntl, useClass: PtPaginatorIntl },
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}
