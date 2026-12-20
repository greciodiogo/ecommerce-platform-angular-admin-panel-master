import { Component, OnInit } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import {
  CHANNELS,
  NoticeLevel,
  PlatformChannel,
  PlatformNotice,
  PlatformStatus,
  PlatformStatusService,
} from '../../services/platform-status.service';

/** datetime-local <-> ISO */
const toLocal = (iso: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const toIso = (local: string): string | null => (local ? new Date(local).toISOString() : null);

interface NoticeForm extends PlatformNotice {
  startsLocal: string;
  endsLocal: string;
}

@Component({
  selector: 'app-platform-status-page',
  templateUrl: './platform-status-page.component.html',
  styleUrls: ['./platform-status-page.component.scss'],
})
export class PlatformStatusPageComponent implements OnInit {
  readonly channels = CHANNELS;
  readonly levels: { key: NoticeLevel; label: string }[] = [
    { key: 'info', label: 'Informação' },
    { key: 'warning', label: 'Atenção' },
    { key: 'critical', label: 'Urgente' },
  ];

  status: PlatformStatus | null = null;
  untilLocal: Record<PlatformChannel, string> = { web: '', android: '', ios: '' };
  notices: NoticeForm[] = [];
  /** Canais que já estavam em manutenção quando a página carregou (só se pede confirmação para os novos). */
  private wasOn = new Set<PlatformChannel>();
  loading = true;
  saving = false;
  error = '';

  constructor(private service: PlatformStatusService, private snack: MatSnackBar, private dialog: MatDialog) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.service.get().subscribe({
      next: (s) => this.apply(s),
      error: () => {
        this.loading = false;
        this.error = 'Não foi possível carregar o estado da plataforma.';
      },
    });
  }

  private apply(s: PlatformStatus): void {
    this.status = s;
    this.wasOn = new Set(CHANNELS.filter((c) => s.maintenance[c.key].enabled).map((c) => c.key));
    for (const c of CHANNELS) this.untilLocal[c.key] = toLocal(s.maintenance[c.key].until);
    this.notices = s.notices.map((n) => ({ ...n, startsLocal: toLocal(n.startsAt), endsLocal: toLocal(n.endsAt) }));
    this.loading = false;
  }

  get maintenanceOn(): PlatformChannel[] {
    return this.status ? CHANNELS.filter((c) => this.status!.maintenance[c.key].enabled).map((c) => c.key) : [];
  }

  addNotice(): void {
    this.notices.unshift({
      id: '',
      active: true,
      channels: ['web', 'android', 'ios'],
      level: 'info',
      text: '',
      linkUrl: null,
      linkLabel: null,
      dismissible: true,
      startsAt: null,
      endsAt: null,
      startsLocal: '',
      endsLocal: '',
    });
  }

  removeNotice(i: number): void {
    this.notices.splice(i, 1);
  }

  hasChannel(n: NoticeForm, c: PlatformChannel): boolean {
    return n.channels.includes(c);
  }

  toggleChannel(n: NoticeForm, c: PlatformChannel): void {
    n.channels = this.hasChannel(n, c) ? n.channels.filter((x) => x !== c) : [...n.channels, c];
  }

  channelLabel(c: PlatformChannel): string {
    return CHANNELS.find((x) => x.key === c)?.label ?? c;
  }

  save(): void {
    if (!this.status || this.saving) return;
    const s = this.status;
    const turningOn = CHANNELS.filter((c) => s.maintenance[c.key].enabled && !this.wasOn.has(c.key)).map((c) => c.label);
    if (!turningOn.length) return this.doSave(s);
    this.dialog
      .open(ConfirmDialogComponent, {
        data: {
          title: 'Ligar o modo manutenção?',
          message: `Em manutenção: ${turningOn.join(', ')}. Os clientes deixam de conseguir usar esses canais até desligares.`,
          confirmButton: 'Sim, guardar',
        },
      })
      .afterClosed()
      .subscribe((ok) => ok && this.doSave(s));
  }

  private doSave(s: PlatformStatus): void {
    const payload: PlatformStatus = {
      ...s,
      maintenance: {
        web: { ...s.maintenance.web, until: toIso(this.untilLocal.web) },
        android: { ...s.maintenance.android, until: toIso(this.untilLocal.android) },
        ios: { ...s.maintenance.ios, until: toIso(this.untilLocal.ios) },
      },
      notices: this.notices
        .filter((n) => n.text.trim())
        .map(({ startsLocal, endsLocal, ...n }) => ({ ...n, startsAt: toIso(startsLocal), endsAt: toIso(endsLocal) })),
    };
    this.saving = true;
    this.service.save(payload).subscribe({
      next: (saved) => {
        this.saving = false;
        this.apply(saved);
        this.snack.open('Estado da plataforma guardado. Os clientes veem a mudança em menos de 1 minuto.', 'OK', { duration: 5000 });
      },
      error: (e) => {
        this.saving = false;
        this.snack.open(e?.status === 403 ? 'Só administradores podem alterar.' : 'Não foi possível guardar.', 'OK', { duration: 5000 });
      },
    });
  }
}
