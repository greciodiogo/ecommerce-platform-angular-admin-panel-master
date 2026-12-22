import { Component, OnInit } from '@angular/core';
import { Store } from '@ngrx/store';
import { AuthActions } from './core/auth/store/actions';
import { FcmService } from './services/fcm.service';
import { selectUser, selectUserRole } from './core/auth/store';
import { distinctUntilChanged, filter, map } from 'rxjs/operators';
import { APP_ENV } from './core/env/app-env';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
})
export class AppComponent implements OnInit {
  constructor(
    private store: Store,
    private fcmService: FcmService
  ) {}

  ngOnInit() {
    this.store.dispatch(AuthActions.loginCheck());
    // Tema do perfil e ambiente: o CSS lê body[data-role] e body[data-env]
    document.body.dataset['env'] = APP_ENV;
    this.store.select(selectUserRole).subscribe((role) => {
      if (role) {
        document.body.dataset['role'] = role;
      } else {
        delete document.body.dataset['role'];
      }
    });
    this.initializePushNotifications();
  }

  private initializePushNotifications() {
    // Check if push notifications are supported
    if (!this.fcmService.isSupported()) {
      console.log('Push notifications not supported in this browser');
      return;
    }

    // Só pede a permissão de notificações depois do login (nunca no ecrã de entrada), uma vez por sessão
    this.store
      .select(selectUser)
      .pipe(
        map((u) => (u as { id?: number } | null)?.id ?? null),
        distinctUntilChanged(),
        filter((id): id is number => !!id),
      )
      .subscribe(() => void this.requestNotificationPermission());

    // Listen to foreground messages
    this.fcmService.listenToMessages(() => {
      // You can dispatch an action to update the notification store here
      // this.store.dispatch(NotificationActions.addNotification(payload));
    });
  }

  private async requestNotificationPermission() {
    const permission = this.fcmService.getPermissionStatus();
    
    if (permission === 'default') {
      // Only request if not already decided
      await this.fcmService.requestPermission();
    } else if (permission === 'granted') {
      // Permission already granted, just get the token
      await this.fcmService.requestPermission();
    }
  }
}
