import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { NotificationsService } from 'src/app/services/notification.service';
import { NotificationsApiService } from 'src/app/core/api';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { notificationLink, notifType } from '../../notification-link';

type Filter = 'all' | 'unread' | 'read';
const PAGE = 50;

@Component({
  selector: 'app-notifications-list',
  templateUrl: './notifications-list.component.html',
  styleUrls: ['./notifications-list.component.scss'],
})
export class NotificationsListComponent implements OnInit {
  all: any[] = [];
  filter: Filter = 'unread';
  type = '';
  shown = PAGE;
  loading = false;
  error = '';

  /** Calculado só quando os dados ou os filtros mudam (não a cada ciclo). */
  days: { label: string; items: any[] }[] = [];
  filteredCount = 0;
  unreadCount = 0;
  types: { value: string; label: string; count: number }[] = [];

  notifType = notifType;
  trackId = (_: number, n: any) => n.id;
  trackDay = (_: number, d: { label: string }) => d.label;

  constructor(
    private notificationsService: NotificationsService,
    private api: NotificationsApiService,
    private router: Router,
    private dialog: MatDialog,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    this.error = '';
    this.api.findAllNotificationsMe(true).subscribe({
      next: (list) => {
        this.all = [...(list as any[])].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
        this.loading = false;
        this.refresh();
      },
      error: () => {
        this.loading = false;
        this.error = 'Não foi possível carregar as notificações.';
      },
    });
  }

  setFilter(f: Filter) {
    this.filter = f;
    this.shown = PAGE;
    this.refresh();
  }

  setType(t: string) {
    this.type = this.type === t ? '' : t;
    this.shown = PAGE;
    this.refresh();
  }

  more() {
    this.shown += PAGE;
    this.refresh();
  }

  private refresh() {
    this.unreadCount = this.all.filter((n) => !n.isRead).length;
    const byState = this.all.filter((n) => (this.filter === 'unread' ? !n.isRead : this.filter === 'read' ? n.isRead : true));
    const counts = new Map<string, number>();
    byState.forEach((n) => counts.set(n.type, (counts.get(n.type) || 0) + 1));
    this.types = [...counts.entries()].map(([value, count]) => ({ value, label: notifType(value).label, count })).sort((a, b) => b.count - a.count);
    if (this.type && !counts.has(this.type)) this.type = '';

    const list = byState.filter((n) => !this.type || n.type === this.type);
    this.filteredCount = list.length;
    const days = new Map<string, any[]>();
    list.slice(0, this.shown).forEach((n) => {
      const k = this.dayLabel(new Date(n.createdAt));
      days.set(k, [...(days.get(k) || []), n]);
    });
    this.days = [...days.entries()].map(([label, items]) => ({ label, items }));
  }

  private dayLabel(d: Date): string {
    const today = new Date();
    const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((start(today) - start(d)) / 86400000);
    if (diff === 0) return 'Hoje';
    if (diff === 1) return 'Ontem';
    return d.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
  }

  hasLink(n: any) {
    return !!notificationLink(n);
  }

  open(n: any) {
    this.markRead(n);
    const link = notificationLink(n);
    if (link) this.router.navigateByUrl(link);
  }

  markRead(n: any, ev?: Event) {
    ev?.stopPropagation();
    if (n.isRead) return;
    this.api.markAsRead(n.id).subscribe({
      next: () => {
        n.isRead = true;
        this.notificationsService.markAsRead(n.id);
        this.refresh();
      },
    });
  }

  markAllAsRead() {
    this.api.markAllAsRead().subscribe({
      next: () => {
        this.all.forEach((n) => (n.isRead = true));
        this.notificationsService.markAllAsRead();
        this.refresh();
      },
    });
  }

  remove(n: any, ev: Event) {
    ev.stopPropagation();
    this.dialog
      .open(ConfirmDialogComponent, { data: { title: 'Eliminar notificação', message: `Eliminar «${n.title}»?`, confirmButton: 'Eliminar' } })
      .afterClosed()
      .subscribe((ok) => {
        if (!ok) return;
        this.api.deleteNotification(n.id).subscribe({
          next: () => {
            this.all = this.all.filter((x) => x.id !== n.id);
            this.notificationsService.removeNotification(n.id);
            this.refresh();
          },
        });
      });
  }
}
