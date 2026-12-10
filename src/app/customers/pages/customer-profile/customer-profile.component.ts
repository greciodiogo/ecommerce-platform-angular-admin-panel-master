import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { orderSource } from 'src/app/shared/ui/order-labels';
import { CustomerOverview, CustomersOverviewService } from '../../services/customers-overview.service';

@Component({
  selector: 'app-customer-profile',
  templateUrl: './customer-profile.component.html',
  styleUrls: ['./customer-profile.component.scss'],
})
export class CustomerProfileComponent implements OnInit {
  data: CustomerOverview | null = null;
  full = true;
  loading = true;
  error = '';
  editing = false;

  constructor(private route: ActivatedRoute, private service: CustomersOverviewService) {}

  ngOnInit() {
    this.load();
  }

  load() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.loading = true;
    this.error = '';
    this.service.detail(id).subscribe({
      next: ({ data, full }) => {
        this.data = data;
        this.full = full;
        this.loading = false;
      },
      error: (e) => {
        this.loading = false;
        this.error = e?.status === 404 ? 'Cliente não encontrado.' : e?.status === 403 ? 'Sem permissão para ver este cliente.' : 'Não foi possível carregar o cliente.';
      },
    });
  }

  get name(): string {
    const u = this.data?.user;
    return [u?.firstName, u?.lastName].filter(Boolean).join(' ') || u?.email || 'Cliente';
  }

  get initials(): string {
    return this.name
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((x) => x[0]?.toUpperCase())
      .join('');
  }

  get mainPhone(): string | null {
    return this.data?.user.defaultPhone || this.data?.phones[0]?.phone || null;
  }

  /** Objeto no formato do formulário de edição (User da API gerada). */
  get editable(): any {
    const u = this.data?.user;
    return u ? { id: u.id, email: u.email, firstName: u.firstName, lastName: u.lastName, role: u.role } : null;
  }

  source(s: string | null) {
    return orderSource(s);
  }

  deviceLabel(t: string): string {
    const v = (t || '').toLowerCase();
    return v === 'ios' ? 'iPhone (app)' : v === 'android' ? 'Android (app)' : v === 'web' ? 'Browser' : t || 'Dispositivo';
  }

  deviceIcon(t: string): string {
    const v = (t || '').toLowerCase();
    return v === 'ios' ? 'phone_iphone' : v === 'android' ? 'android' : 'language';
  }

  onSaved() {
    this.editing = false;
    this.load();
  }
}
