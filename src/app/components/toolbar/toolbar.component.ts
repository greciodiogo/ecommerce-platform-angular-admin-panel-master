import { notificationLink, notifType } from '../../notifications/notification-link';
import { Component, EventEmitter, OnInit, Output, OnDestroy } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { map, take } from 'rxjs/operators';
import { Store } from '@ngrx/store';
import { AuthActions, selectUser } from '../../core/auth/store';
import { Title } from '@angular/platform-browser';
import { selectUserRole } from '../../core/auth/store';
import { NotificationsService } from 'src/app/services/notification.service';
import { NotificationsApiService } from 'src/app/core/api';
import { Router, TitleStrategy } from '@angular/router';
import { APP_ENV } from 'src/app/core/env/app-env';
import { EncTitleStrategy } from 'src/app/core/title/enc-title.strategy';
import { AppVersionService, versionLabel } from 'src/app/core/version/app-version.service';

@Component({
  selector: 'app-toolbar',
  templateUrl: './toolbar.component.html',
  styleUrls: ['./toolbar.component.scss'],
})
export class ToolbarComponent implements OnInit, OnDestroy {
  notifType = notifType;
  trackNotif = (_: number, n: any) => n.id;

  /** "há 5 min", "há 2 h", "ontem", "12/11". */
  ago(d: string | Date): string {
    const t = new Date(d);
    const m = Math.round((Date.now() - t.getTime()) / 60000);
    if (m < 1) return 'agora';
    if (m < 60) return `há ${m} min`;
    const h = Math.round(m / 60);
    if (h < 24) return `há ${h} h`;
    if (h < 48) return 'ontem';
    return t.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' });
  }
  matchesMedium: Observable<boolean>;
  role$ = this.store.select(selectUserRole);
  user$ = this.store.select(selectUser);
  readonly isProd = APP_ENV === 'production';
  get adminVersion() {
    return versionLabel(this.version.admin);
  }
  versionCopied = false;

  /** Copia "Painel … | API … | ambiente" para o operador enviar ao suporte */
  copyVersion(e: Event) {
    e.stopPropagation();
    this.version.api$.pipe(take(1)).subscribe((api) => {
      const text = this.version.supportText(api);
      navigator.clipboard?.writeText(text).catch(() => undefined);
      this.versionCopied = true;
      setTimeout(() => (this.versionCopied = false), 2000);
    });
  }

  readonly envLabel = APP_ENV === 'production' ? 'PRODUÇÃO' : APP_ENV === 'local' ? 'LOCAL' : 'TESTE';
  pageTitle$ = (this.titleStrategy as EncTitleStrategy).pageTitle$;
  public notifications: any[] = [];
  public unreadCount = 0;
  private subscriptions: Subscription[] = [];

  @Output() sidenavToggle = new EventEmitter<void>();

  constructor(
    breakpointObserver: BreakpointObserver,
    private store: Store,
    public title: Title,
    private notificationsService: NotificationsService,
    private notificationsApi: NotificationsApiService,
    private router: Router,
    private titleStrategy: TitleStrategy,
    public version: AppVersionService,
  ) {
    this.matchesMedium = breakpointObserver
      .observe([Breakpoints.XSmall, Breakpoints.Small])
      .pipe(map((v) => v.matches));
  }

  ngOnInit(): void {
    // Subscribe to user to get userId for WebSocket connection
    const userSub = this.user$.subscribe((user) => {
      if (user?.id) {
        this.notificationsService.connect(user.id);
        this.loadNotifications();
      }
    });
    this.subscriptions.push(userSub);

    // Socket voltou (computador acordou, rede caiu): recarregar o que chegou entretanto
    this.subscriptions.push(this.notificationsService.reconnected$.subscribe(() => this.loadNotifications()));

    // Subscribe to notifications
    const notifSub = this.notificationsService.notifications$.subscribe((list) => {
      this.notifications = list.slice(0, 10); // Show only last 10
    });
    this.subscriptions.push(notifSub);

    // Subscribe to unread count
    const countSub = this.notificationsService.unreadCount$.subscribe((count) => {
      this.unreadCount = count;
    });
    this.subscriptions.push(countSub);
  }

  loadNotifications() {
    this.notificationsApi.findAllNotificationsMe().subscribe({
      next: (notifications) => {
        this.notificationsService.loadInitialNotifications(notifications);
      },
      error: (err) => {
        console.error('Failed to load notifications:', err);
      }
    });
  }

  onNotificationClick(notification: any) {
    if (!notification.isRead) {
      this.notificationsApi.markAsRead(notification.id).subscribe({
        next: () => {
          this.notificationsService.markAsRead(notification.id);
        },
        error: (err) => console.error('Failed to mark as read:', err)
      });
    }

    const link = notificationLink(notification);
    if (link) this.router.navigateByUrl(link);
  }

  markAllAsRead() {
    this.notificationsApi.markAllAsRead().subscribe({
      next: () => {
        this.notificationsService.markAllAsRead();
      },
      error: (err) => console.error('Failed to mark all as read:', err)
    });
  }

  viewAllNotifications() {
    this.router.navigate(['/notifications']);
  }

  initials(user: { firstName?: string; lastName?: string; email?: string } | null): string {
    const f = (user?.firstName || user?.email || '?').trim();
    const l = (user?.lastName || '').trim();
    return ((f[0] || '') + (l[0] || '')).toUpperCase();
  }

  roleLabel(role: string | null): string {
    return role === 'sales' ? 'Sales' : role === 'manager' ? 'Manager' : role === 'admin' ? 'Admin' : role || '';
  }

  toggleSidenav() {
    this.sidenavToggle.emit();
  }

  goTo(link: string) {
    this.router.navigateByUrl(link);
  }

  logout() {
    this.notificationsService.disconnect();
    this.store.dispatch(AuthActions.logout());
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
    this.notificationsService.disconnect();
  }
}
