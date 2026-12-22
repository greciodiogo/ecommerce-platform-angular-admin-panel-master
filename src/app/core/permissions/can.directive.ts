import { Directive, Input, OnDestroy, OnInit, TemplateRef, ViewContainerRef } from '@angular/core';
import { Store } from '@ngrx/store';
import { Subscription, combineLatest } from 'rxjs';
import { selectUser } from '../auth/store';
import { UserPermissionsService } from './user-permissions.service';

/**
 * Mostra o elemento só a quem tem a permissão (basta uma da lista). O super admin vê sempre.
 * Uso: <button *appCan="'Campaigns.create'">…</button>
 */
@Directive({ selector: '[appCan]', standalone: true })
export class CanDirective implements OnInit, OnDestroy {
  @Input('appCan') keys: string | string[] = [];
  private shown = false;
  private sub?: Subscription;

  constructor(private tpl: TemplateRef<unknown>, private vcr: ViewContainerRef, private store: Store, private perms: UserPermissionsService) {}

  ngOnInit() {
    const wanted = Array.isArray(this.keys) ? this.keys : [this.keys];
    this.sub = combineLatest([this.store.select(selectUser), this.perms.perms$]).subscribe(([u, p]) => {
      const superAdmin = !!(u as { superAdmin?: boolean } | null)?.superAdmin;
      const ok = superAdmin || (!!p && wanted.some((k) => p.keys.has(k)));
      if (ok && !this.shown) this.vcr.createEmbeddedView(this.tpl);
      if (!ok && this.shown) this.vcr.clear();
      this.shown = ok;
    });
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }
}
