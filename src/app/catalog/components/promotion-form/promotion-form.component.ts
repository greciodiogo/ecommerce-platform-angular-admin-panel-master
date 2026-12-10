import { Component, EventEmitter, Input, OnChanges, OnInit, Output } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { Promotion } from 'src/app/core/api';

export interface PromotionFormValue {
  name: string;
  slug: string;
  description: string;
  startDate: string; // ISO
  endDate: string; // ISO
  discount: number;
  isActive: boolean;
}

/** Fim tem de ser depois do início. */
function periodValidator(g: AbstractControl): ValidationErrors | null {
  const s = g.get('startDate')?.value;
  const e = g.get('endDate')?.value;
  return s && e && new Date(e) <= new Date(s) ? { period: true } : null;
}

export function slugify(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/** Formulário de promoção partilhado (criar e editar). */
@Component({
  selector: 'app-promotion-form',
  templateUrl: './promotion-form.component.html',
  styleUrls: ['./promotion-form.component.scss'],
})
export class PromotionFormComponent implements OnInit, OnChanges {
  @Input() promotion: Promotion | null = null;
  @Input() submitLabel = 'Guardar';
  @Input() busy = false;
  @Input() error = '';
  @Output() save = new EventEmitter<PromotionFormValue>();
  @Output() cancel = new EventEmitter<void>();

  /** Na edição o slug não muda sozinho (mudar o endereço parte ligações já partilhadas). */
  private slugTouched = false;
  readonly examplePrice = 10000;

  form = new FormGroup(
    {
      name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(60)] }),
      slug: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^[a-z0-9]+(-[a-z0-9]+)*$/)] }),
      description: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(450)] }),
      discount: new FormControl<number>(10, { nonNullable: true, validators: [Validators.required, Validators.min(1), Validators.max(90)] }),
      startDate: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
      endDate: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
      isActive: new FormControl(true, { nonNullable: true }),
    },
    { validators: periodValidator },
  );

  ngOnInit() {
    this.form.controls.name.valueChanges.subscribe((name) => {
      if (!this.promotion && !this.slugTouched) {
        this.form.controls.slug.setValue(slugify(name), { emitEvent: false });
      }
    });
    if (!this.promotion) {
      const start = new Date();
      start.setMinutes(0, 0, 0);
      const end = new Date(start.getTime() + 7 * 86400000);
      this.form.patchValue({ startDate: this.toLocal(start), endDate: this.toLocal(end) });
    }
  }

  ngOnChanges() {
    if (this.promotion) {
      this.form.reset({
        name: this.promotion.name,
        slug: this.promotion.slug,
        description: this.promotion.description || '',
        discount: Number(this.promotion.discount),
        startDate: this.toLocal(new Date(this.promotion.startDate)),
        endDate: this.toLocal(new Date(this.promotion.endDate)),
        isActive: this.promotion.isActive,
      });
    }
  }

  onSlugInput() {
    this.slugTouched = true;
  }

  invalid(name: string): boolean {
    const c = this.form.get(name)!;
    return c.invalid && (c.touched || c.dirty);
  }

  get periodError(): boolean {
    return this.form.hasError('period') && (this.form.controls.endDate.touched || this.form.controls.endDate.dirty);
  }

  get previewPrice(): number {
    const d = Number(this.form.value.discount) || 0;
    return Math.round(this.examplePrice * (1 - d / 100));
  }

  get days(): number | null {
    const s = this.form.value.startDate;
    const e = this.form.value.endDate;
    if (!s || !e) return null;
    return Math.max(0, Math.round((new Date(e).getTime() - new Date(s).getTime()) / 86400000));
  }

  /** "2026-12-20T09:00" na hora local, para o input datetime-local. */
  private toLocal(d: Date): string {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.save.emit({
      ...v,
      discount: Number(v.discount),
      // Converte a hora local para ISO (antes a edição enviava sem fuso e a hora mudava)
      startDate: new Date(v.startDate).toISOString(),
      endDate: new Date(v.endDate).toISOString(),
    });
  }
}
