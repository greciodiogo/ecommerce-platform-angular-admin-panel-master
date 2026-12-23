import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthRoleGuard } from '../core/auth/guards/auth-role.guard';
import { SettingsComponent } from './pages/settings/settings.component';
import { DeliverySettingsPageComponent } from './pages/delivery-settings-page/delivery-settings-page.component';
import { DeliveryZonesPageComponent } from './pages/delivery-zones-page/delivery-zones-page.component';
import { SearchTagsPageComponent } from './pages/search-tags-page/search-tags-page.component';
import { PlatformStatusPageComponent } from './pages/platform-status-page/platform-status-page.component';
import { ReleaseNotesPageComponent } from './pages/release-notes-page/release-notes-page.component';
import { SuperAdminGuard } from '../core/auth/guards/super-admin.guard';
import { User } from '../core/api';
import RoleEnum = User.RoleEnum;

const routes: Routes = [
  {
    title: 'Definições',
    path: '',
    canActivate: [AuthRoleGuard],
    data: { roles: [RoleEnum.Admin] },
    component: SettingsComponent,
  },
  {
    title: 'Configurações de Entrega',
    path: 'delivery-settings',
    canActivate: [AuthRoleGuard],
    data: { roles: [RoleEnum.Admin] },
    component: DeliverySettingsPageComponent,
  },
  {
    title: 'Zonas de Entrega',
    path: 'delivery-zones',
    canActivate: [AuthRoleGuard],
    data: { roles: [RoleEnum.Admin] },
    component: DeliveryZonesPageComponent,
  },
  {
    title: 'Estado da plataforma',
    path: 'platform-status',
    canActivate: [AuthRoleGuard, SuperAdminGuard],
    data: { roles: [RoleEnum.Admin] },
    component: PlatformStatusPageComponent,
  },
  {
    title: 'Notas de versão',
    path: 'release-notes',
    canActivate: [AuthRoleGuard, SuperAdminGuard],
    data: { roles: [RoleEnum.Admin] },
    component: ReleaseNotesPageComponent,
  },
  {
    title: 'Tags de pesquisa',
    path: 'search-tags',
    canActivate: [AuthRoleGuard],
    data: { roles: [RoleEnum.Admin] },
    component: SearchTagsPageComponent,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class SettingsRoutingModule {}
