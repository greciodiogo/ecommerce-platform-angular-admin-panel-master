import { CanDirective } from '../core/permissions/can.directive';
import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { SharedModule } from '../shared/shared.module';
import { CommunicationsRoutingModule } from './communications-routing.module';
import { RichEditorComponent } from './components/rich-editor/rich-editor.component';
import { CampaignEditComponent } from './pages/campaign-edit/campaign-edit.component';
import { CampaignsComponent } from './pages/campaigns/campaigns.component';
import { ContactsComponent } from './pages/contacts/contacts.component';
import { EmailComponent } from './pages/email/email.component';
import { SendersComponent } from './pages/senders/senders.component';

@NgModule({
  declarations: [EmailComponent, ContactsComponent, SendersComponent, RichEditorComponent, CampaignsComponent, CampaignEditComponent],
  imports: [
    CanDirective,
    CommonModule,
    FormsModule,
    CommunicationsRoutingModule,
    SharedModule,
    MatIconModule,
    MatTableModule,
    MatProgressBarModule,
    MatPaginatorModule,
  ],
})
export class CommunicationsModule {}
