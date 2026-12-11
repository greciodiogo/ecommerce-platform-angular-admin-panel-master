import { Component, OnInit } from '@angular/core';
import { BusinessHour, MyShop, MyShopService } from '../../my-shop.service';

const DAY_NAMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
/** Segunda primeiro */
const ORDER = [1, 2, 3, 4, 5, 6, 0];

/** D. Dados da loja: o lojista muda contacto, morada e horário; o resto é com a equipa */
@Component({
  selector: 'app-shop-profile',
  templateUrl: './shop-profile.component.html',
  styleUrls: ['./shop-profile.component.scss'],
})
export class ShopProfileComponent implements OnInit {
  shop: MyShop | null = null;
  contactPhone = '';
  address = '';
  hours: (BusinessHour & { name: string })[] = [];
  loading = true;
  saving = false;
  error = '';
  saved = false;

  constructor(private api: MyShopService) {}

  ngOnInit() {
    this.api.profile().subscribe({
      next: (s) => this.fill(s),
      error: (e) => {
        this.loading = false;
        this.error = e?.status === 404 ? 'A sua conta ainda não está associada a uma loja.' : 'Não foi possível carregar os dados da loja.';
      },
    });
  }

  private fill(s: MyShop) {
    this.shop = s;
    this.contactPhone = s.contactPhone || '';
    this.address = (s.address || '').trim();
    const byDay = new Map(s.hours.map((h) => [h.dayOfWeek, h]));
    this.hours = ORDER.map((d) => {
      const h = byDay.get(d);
      return {
        dayOfWeek: d,
        name: DAY_NAMES[d],
        openTime: h?.openTime || '08:00',
        closeTime: h?.closeTime || '18:00',
        isActive: h ? h.isActive : d !== 0,
      };
    });
    this.loading = false;
  }

  copyMonday() {
    const mon = this.hours.find((h) => h.dayOfWeek === 1);
    if (!mon) return;
    this.hours.forEach((h) => {
      if (h.isActive && h.dayOfWeek !== 1) {
        h.openTime = mon.openTime;
        h.closeTime = mon.closeTime;
      }
    });
  }

  get invalidHours() {
    return this.hours.some((h) => h.isActive && (!h.openTime || !h.closeTime || h.openTime >= h.closeTime));
  }

  save() {
    if (this.invalidHours) return;
    this.saving = true;
    this.error = '';
    this.saved = false;
    this.api
      .update({
        contactPhone: this.contactPhone.trim(),
        address: this.address.trim(),
        hours: this.hours.map(({ dayOfWeek, openTime, closeTime, isActive }) => ({ dayOfWeek, openTime, closeTime, isActive })),
      })
      .subscribe({
        next: (s) => {
          this.fill(s);
          this.saving = false;
          this.saved = true;
        },
        error: (e) => {
          this.saving = false;
          const m = e?.error?.message;
          this.error = Array.isArray(m) ? m.join(' ') : typeof m === 'string' ? m : 'Não foi possível guardar.';
        },
      });
  }
}
