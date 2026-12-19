import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthRoleGuard } from '../core/auth/guards/auth-role.guard';
import { CampaignEditComponent } from './pages/campaign-edit/campaign-edit.component';
import { CampaignsComponent } from './pages/campaigns/campaigns.component';
import { ContactsComponent } from './pages/contacts/contacts.component';
import { EmailComponent } from './pages/email/email.component';
import { SendersComponent } from './pages/senders/senders.component';

const admin = { canActivate: [AuthRoleGuard], data: { roles: ['admin'] } };

const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'campaigns' },
  { path: 'campaigns', title: 'Campanhas', component: CampaignsComponent },
  { path: 'campaigns/new', title: 'Nova campanha', component: CampaignEditComponent },
  { path: 'campaigns/:id', title: 'Campanha', component: CampaignEditComponent },
  { path: 'email', title: 'Email', component: EmailComponent, ...admin },
  { path: 'contacts', title: 'Contactos externos', component: ContactsComponent, ...admin },
  { path: 'senders', title: 'Remetentes', component: SendersComponent, ...admin },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CommunicationsRoutingModule {}
