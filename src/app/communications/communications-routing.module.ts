import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ContactsComponent } from './pages/contacts/contacts.component';
import { EmailComponent } from './pages/email/email.component';
import { SendersComponent } from './pages/senders/senders.component';

const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'email' },
  { path: 'email', title: 'Email', component: EmailComponent },
  { path: 'contacts', title: 'Contactos externos', component: ContactsComponent },
  { path: 'senders', title: 'Remetentes', component: SendersComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CommunicationsRoutingModule {}
