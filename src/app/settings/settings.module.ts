import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { SettingsRoutingModule } from './settings-routing.module';
import { SettingsComponent } from './pages/settings/settings.component';
import { MatCardModule } from '@angular/material/card';
import { MatTabsModule } from '@angular/material/tabs';
import { MatIconModule } from '@angular/material/icon';
import { StoreModule } from '@ngrx/store';
import * as fromSettings from './store';
import { EffectsModule } from '@ngrx/effects';
import { SettingsEffects } from './store/effects';
import { MatListModule } from '@angular/material/list';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { SharedModule } from '../shared/shared.module';
import { SettingAddFormComponent } from './components/settting-add-form/setting-add-form.component';
import { MatButtonModule } from '@angular/material/button';
import { ExportComponent } from './components/export/export.component';
import { ImportComponent } from './components/import/import.component';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MaterialFileInputModule } from 'ngx-custom-material-file-input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatDialogModule } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { DragDropModule } from '@angular/cdk/drag-drop';

// Delivery Settings Components
import { DeliverySettingsListComponent } from './components/delivery-settings/delivery-settings-list/delivery-settings-list.component';
import { DeliverySettingsEditDialogComponent } from './components/delivery-settings/delivery-settings-edit-dialog/delivery-settings-edit-dialog.component';

// Delivery Zones Components
import { DeliveryZonesListComponent } from './components/delivery-zones/delivery-zones-list/delivery-zones-list.component';
import { DeliveryZoneFormDialogComponent } from './components/delivery-zones/delivery-zone-form-dialog/delivery-zone-form-dialog.component';

// Search Tags Components
import { SearchTagsListComponent } from './components/search-tags/search-tags-list/search-tags-list.component';
import { SearchTagFormDialogComponent } from './components/search-tags/search-tag-form-dialog/search-tag-form-dialog.component';

// Pages
import { DeliverySettingsPageComponent } from './pages/delivery-settings-page/delivery-settings-page.component';
import { DeliveryZonesPageComponent } from './pages/delivery-zones-page/delivery-zones-page.component';
import { SearchTagsPageComponent } from './pages/search-tags-page/search-tags-page.component';
import { ReleaseNotesPageComponent } from './pages/release-notes-page/release-notes-page.component';
import { PlatformStatusPageComponent } from './pages/platform-status-page/platform-status-page.component';

@NgModule({
  declarations: [
    SettingsComponent,
    PlatformStatusPageComponent,
    ReleaseNotesPageComponent,
    SettingAddFormComponent,
    ExportComponent,
    ImportComponent,
    DeliverySettingsListComponent,
    DeliverySettingsEditDialogComponent,
    DeliveryZonesListComponent,
    DeliveryZoneFormDialogComponent,
    SearchTagsListComponent,
    SearchTagFormDialogComponent,
    DeliverySettingsPageComponent,
    DeliveryZonesPageComponent,
    SearchTagsPageComponent,
  ],
  imports: [
    CommonModule,
    SettingsRoutingModule,
    StoreModule.forFeature(
      fromSettings.settingsFeatureKey,
      fromSettings.reducers,
    ),
    EffectsModule.forFeature([SettingsEffects]),
    MatCardModule,
    MatTabsModule,
    MatIconModule,
    MatListModule,
    MatSlideToggleModule,
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    SharedModule,
    MatButtonModule,
    ReactiveFormsModule,
    MatCheckboxModule,
    MaterialFileInputModule,
    MatProgressBarModule,
    MatTableModule,
    MatPaginatorModule,
    MatDialogModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatTooltipModule,
    DragDropModule,
  ],
})
export class SettingsModule {}
