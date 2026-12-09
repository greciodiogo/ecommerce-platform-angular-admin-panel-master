import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DeliveryZonesService } from '../../../services/delivery-zones.service';
import { DeliveryZone } from '../../../models/delivery-zone.model';

@Component({
  selector: 'app-delivery-zone-form-dialog',
  templateUrl: './delivery-zone-form-dialog.component.html',
  styleUrls: ['./delivery-zone-form-dialog.component.scss']
})
export class DeliveryZoneFormDialogComponent implements OnInit {
  form: FormGroup;
  saving = false;
  isEditMode = false;

  constructor(
    private fb: FormBuilder,
    private deliveryZonesService: DeliveryZonesService,
    private snackBar: MatSnackBar,
    public dialogRef: MatDialogRef<DeliveryZoneFormDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: DeliveryZone | null
  ) {
    this.isEditMode = !!data;
    
    this.form = this.fb.group(
      {
        name: ['', [Validators.required, Validators.maxLength(80)]],
        // Preço de entrega: 0 (grátis) ou pelo menos 100 Kz (houve uma zona gravada com 0,01 Kz)
        price: ['', [Validators.required, (c: any) => (c.value === '' || c.value == null || Number(c.value) === 0 || Number(c.value) >= 100 ? null : { tooLow: true })]],
        latitude: ['', [Validators.min(-90), Validators.max(90)]],
        longitude: ['', [Validators.min(-180), Validators.max(180)]],
        radius_km: [5, [Validators.min(0.1), Validators.max(100)]],
        is_zone: [false],
        visible: [true],
      },
      { validators: (g: any) => (g.get('is_zone')?.value && (g.get('latitude')?.value === '' || g.get('latitude')?.value == null || g.get('longitude')?.value === '' || g.get('longitude')?.value == null) ? { gpsRequired: true } : null) },
    );
  }

  ngOnInit(): void {
    if (this.data) {
      this.form.patchValue(this.data);
    }
  }

  /** Colar "-8.9408, 13.3727" (do Google Maps) preenche latitude e longitude. */
  pasteCoords(text: string) {
    const m = (text || '').match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
    if (m) {
      this.form.patchValue({ latitude: Number(m[1]), longitude: Number(m[2]) });
      this.form.markAsDirty();
    }
  }

  get mapLink(): string | null {
    const { latitude, longitude } = this.form.value;
    return latitude !== '' && latitude != null && longitude !== '' && longitude != null ? `https://www.google.com/maps?q=${latitude},${longitude}` : null;
  }

  invalid(name: string): boolean {
    const c = this.form.get(name)!;
    return c.invalid && (c.touched || c.dirty);
  }

  onSave(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving = true;
    const v = this.form.value;
    const num = (x: any) => (x === '' || x == null ? null : Number(x));
    // Números como números (antes iam como texto vazio quando não havia GPS)
    const formData = { ...v, price: Number(v.price), latitude: num(v.latitude), longitude: num(v.longitude), radius_km: num(v.radius_km) };

    const observable = this.isEditMode
      ? this.deliveryZonesService.update(this.data!.id, formData)
      : this.deliveryZonesService.create(formData);

    observable.subscribe({
      next: (response) => {
        if (response.success) {
          this.snackBar.open(this.isEditMode ? 'Zona guardada' : 'Zona criada', '', { duration: 2500 });
          this.dialogRef.close(true);
        }
        this.saving = false;
      },
      error: (error) => {
        console.error('Erro ao salvar zona:', error);
        this.snackBar.open('Não foi possível guardar a zona', '', { duration: 3000 });
        this.saving = false;
      }
    });
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }
}
