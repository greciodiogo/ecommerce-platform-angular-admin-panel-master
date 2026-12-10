import { Component, OnInit } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { forkJoin } from 'rxjs';
import { calculateFee, checkZones, FeeConfig, FeeResult, ZoneIssue } from '../../../delivery/delivery-fee';
import { DeliverySetting } from '../../../models/delivery-setting.model';
import { DeliveryZone } from '../../../models/delivery-zone.model';
import { DeliverySettingsService } from '../../../services/delivery-settings.service';
import { DeliveryZonesService } from '../../../services/delivery-zones.service';

interface FieldDef {
  key: string;
  label: string;
  hint: string;
  unit: string;
  step: string;
}

/** Página "Entregas": regra da taxa, definições, simulador e verificação das zonas. */
@Component({
  selector: 'app-delivery-settings-list',
  templateUrl: './delivery-settings-list.component.html',
  styleUrls: ['./delivery-settings-list.component.scss'],
})
export class DeliverySettingsListComponent implements OnInit {
  readonly fields: FieldDef[] = [
    { key: 'delivery.default_fee', label: 'Taxa padrão', hint: 'Usada só quando não há nenhuma zona com GPS.', unit: 'Kz', step: '50' },
    { key: 'delivery.extra_km_fee', label: 'Taxa por km extra', hint: 'Por cada km além do raio da zona mais próxima.', unit: 'Kz/km', step: '10' },
    { key: 'delivery.default_radius_km', label: 'Raio padrão', hint: 'Para zonas sem raio definido.', unit: 'km', step: '0.5' },
    { key: 'delivery.base_location_lat', label: 'Base: latitude', hint: 'Ponto de partida (armazém).', unit: '°', step: '0.000001' },
    { key: 'delivery.base_location_lng', label: 'Base: longitude', hint: 'Ponto de partida (armazém).', unit: '°', step: '0.000001' },
  ];

  settings: DeliverySetting[] = [];
  values: Record<string, number> = {};
  original: Record<string, number> = {};
  zones: DeliveryZone[] = [];
  issues: ZoneIssue[] = [];
  loading = true;
  saving = false;

  /** Simulador */
  simLat: number | null = null;
  simLng: number | null = null;
  simZoneId: number | null = null;
  sim: FeeResult | null = null;

  constructor(private settingsApi: DeliverySettingsService, private zonesApi: DeliveryZonesService, private snackBar: MatSnackBar) {}

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    forkJoin([this.settingsApi.getAll(), this.zonesApi.getAll({ isZone: true, perPage: 500 })]).subscribe({
      next: ([s, z]) => {
        this.settings = Array.isArray(s.data) ? s.data : [];
        this.settings.forEach((x) => (this.values[x.key] = Number(x.value)));
        this.original = { ...this.values };
        this.zones = (z as any)?.data?.data ?? [];
        this.issues = checkZones(this.zones);
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.snackBar.open('Não foi possível carregar as definições de entrega', '', { duration: 3000 });
      },
    });
  }

  get freeDelivery(): number {
    return this.values['delivery.min_order_for_free_delivery'] ?? 0;
  }

  get cfg(): FeeConfig {
    return {
      defaultFee: this.values['delivery.default_fee'] ?? 0,
      extraKmFee: this.values['delivery.extra_km_fee'] ?? 0,
      defaultRadius: this.values['delivery.default_radius_km'] ?? 0,
    };
  }

  get dirty(): boolean {
    return Object.keys(this.values).some((k) => this.values[k] !== this.original[k]);
  }

  invalid(key: string): boolean {
    const v = this.values[key];
    if (v === null || v === undefined || isNaN(v)) return true;
    if (key.includes('lat')) return v < -90 || v > 90;
    if (key.includes('lng')) return v < -180 || v > 180;
    return v < 0;
  }

  get hasInvalid(): boolean {
    return this.fields.some((f) => this.invalid(f.key));
  }

  save() {
    if (this.hasInvalid) return;
    const changed = Object.keys(this.values).filter((k) => this.values[k] !== this.original[k]);
    if (!changed.length) return;
    this.saving = true;
    forkJoin(changed.map((k) => this.settingsApi.update(k, this.values[k]))).subscribe({
      next: () => {
        this.saving = false;
        this.original = { ...this.values };
        this.snackBar.open('Definições guardadas. A app usa os valores novos em até 5 minutos.', '', { duration: 4000 });
      },
      error: () => {
        this.saving = false;
        this.snackBar.open('Não foi possível guardar', '', { duration: 3000 });
      },
    });
  }

  discard() {
    this.values = { ...this.original };
  }

  /** Simular a partir de uma zona (o seu ponto + deslocamento) ou de coordenadas. */
  pickZone() {
    const z = this.zones.find((x) => x.id === Number(this.simZoneId));
    if (z) {
      this.simLat = Number(z.latitude);
      this.simLng = Number(z.longitude);
      this.simulate();
    }
  }

  useBase() {
    this.simLat = this.values['delivery.base_location_lat'];
    this.simLng = this.values['delivery.base_location_lng'];
    this.simulate();
  }

  simulate() {
    if (this.simLat == null || this.simLng == null) {
      this.sim = null;
      return;
    }
    this.sim = calculateFee(Number(this.simLat), Number(this.simLng), this.zones, this.cfg);
  }

  mapLink(lat: number, lng: number): string {
    return `https://www.google.com/maps?q=${lat},${lng}`;
  }
}
