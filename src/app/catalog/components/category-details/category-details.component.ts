import { MatSnackBar } from '@angular/material/snack-bar';
import { Component, ElementRef, Input, OnInit, ViewChild } from '@angular/core';
import { Category } from '../../../core/api';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Store } from '@ngrx/store';
import { CategoriesActions, selectCategoriesGroups } from '../../store';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { Router } from '@angular/router';
import { MatChipInputEvent } from '@angular/material/chips';
import { combineLatestWith, map } from 'rxjs';
import { MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { selectUserRole } from 'src/app/core/auth/store';
import { CategoryPhotoInputComponent } from '../category-photo-input/category-photo-input.component';

@Component({
  selector: 'app-category-details',
  templateUrl: './category-details.component.html',
  styleUrls: ['./category-details.component.scss'],
})
export class CategoryDetailsComponent implements OnInit {
  role$ = this.store.select(selectUserRole);
  @Input() category: Category | null = null;
  @ViewChild('categoryPhotoInput') categoryPhotoInput?: CategoryPhotoInputComponent;

  editForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    name_en: new FormControl('', {
      nonNullable: false,
    }),
    description: new FormControl('', {
      nonNullable: true,
    }),
    description_en: new FormControl('', {
      nonNullable: false,
    }),
    slug: new FormControl('', {
      validators: [Validators.pattern(/^[A-Za-z0-9_-]*$/)],
      nonNullable: true,
    }),
    seo_slug: new FormControl('', {
      validators: [Validators.pattern(/^[A-Za-z0-9_-]*$/)],
      nonNullable: false,
    }),
    groups: new FormControl<string[]>([], {
      nonNullable: true,
    }),
    service_fee: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(0)],
    }),
    active: new FormControl(true, { nonNullable: true }),
    hideProducts: new FormControl(true, { nonNullable: true }),
    newGroup: new FormControl(''),
  });

  allGroups$ = this.store.select(selectCategoriesGroups);

  filteredGroups$ = this.allGroups$.pipe(
    combineLatestWith(this.editForm.controls.groups.valueChanges),
    combineLatestWith(this.editForm.controls.newGroup.valueChanges),
    map(([[allGroups, groups], newGroup]) => {
      return allGroups
        .filter((g) => !groups.includes(g.name.toLowerCase()))
        .filter((group) =>
          group.name.toLowerCase().includes(newGroup?.toLowerCase() ?? ''),
        );
    }),
  );

  @ViewChild('groupInput') groupInput!: ElementRef<HTMLInputElement>;

  constructor(
    private store: Store,
    private dialog: MatDialog,
    private router: Router,
    private snackBar: MatSnackBar,
  ) {}

  async ngOnInit() {
    await this.resetValues();
    this.editForm.controls.groups.setValue(
      this.category?.groups.map((g) => g.name) ?? [],
    );
  }

  async resetValues() {
    if (!this.category) {
      return;
    }
    this.editForm.reset({
      name: this.category.name,
      name_en: this.category.name_en || '',
      description: this.category.description,
      description_en: this.category.description_en || '',
      slug: this.category.slug,
      seo_slug: this.category.seo_slug || '',
      // Antes o "Cancelar" esvaziava os grupos e a taxa ficava a 0
      groups: this.category.groups?.map((g) => g.name) ?? [],
      service_fee: Number(this.category.service_fee ?? 0),
      active: (this.category as any).active ?? true,
      hideProducts: (this.category as any).hideProducts ?? true,
    });
  }

  /** Slugs sem espaços nem acentos: "Moda Vestuário" → "Moda-Vestuario" (enquanto se escreve). */
  sanitizeSlug(name: 'slug' | 'seo_slug', input: HTMLInputElement) {
    // Mantém maiúsculas e "_" (há slugs antigos assim); tira espaços, acentos e símbolos
    const clean = input.value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, '-')
      .replace(/[^A-Za-z0-9_-]+/g, '')
      .replace(/-{2,}/g, '-')
      .replace(/^-/, '');
    if (clean !== input.value) {
      input.value = clean;
      this.editForm.controls[name].setValue(clean);
    }
  }

  /** Grupo escrito no campo (Enter) ou escolhido nas sugestões. */
  addGroupText(input: HTMLInputElement) {
    const value = (input.value || '').trim().toLowerCase();
    if (value) {
      const groups = this.editForm.getRawValue().groups;
      if (!groups.includes(value)) {
        this.editForm.patchValue({ groups: [...groups, value] });
        this.editForm.markAsDirty();
      }
    }
    input.value = '';
    this.editForm.controls.newGroup.setValue('');
  }

  removeGroup(group: string) {
    const groups = this.editForm
      .getRawValue()
      .groups.filter((g: string) => g !== group);
    this.editForm.patchValue({ groups });
  }

  addGroup(event: MatChipInputEvent) {
    const value = (event.value || '').trim();

    if (value) {
      const groups = this.editForm.getRawValue().groups;
      if (!groups.includes(value)) {
        groups.push(value.toLowerCase());
        this.editForm.patchValue({ groups });
      }
    }

    event.chipInput!.clear();
    this.editForm.patchValue({ newGroup: '' });
  }

  selected(event: MatAutocompleteSelectedEvent) {
    const groups = this.editForm.getRawValue().groups;
    if (!groups.includes(event.option.value)) {
      groups.push(event.option.value);
      this.editForm.patchValue({ groups });
    }
    this.editForm.patchValue({ newGroup: '' });
    this.groupInput.nativeElement.value = '';
  }

  async save() {
    if (!this.category) {
      return;
    }
    
    // Salvar fotos primeiro
    if (this.categoryPhotoInput) {
      await this.categoryPhotoInput.save();
    }
    
    // Depois salvar os dados da categoria
    this.store.dispatch(
      CategoriesActions.updateCategory({
        id: this.category.id,
        data: {
          name: this.editForm.value.name,
          name_en: this.editForm.value.name_en,
          description: this.editForm.value.description,
          description_en: this.editForm.value.description_en,
          slug: (this.editForm.value.slug || '').replace(/-+$/, ''),
          seo_slug: (this.editForm.value.seo_slug || '').replace(/-+$/, '') || undefined,
          groups: this.editForm.getRawValue().groups.map((g) => ({ name: g })),
          // A taxa de serviço aparecia no formulário mas nunca era enviada
          service_fee: Number(this.editForm.value.service_fee ?? 0),
          active: this.editForm.getRawValue().active,
          hideProducts: this.editForm.getRawValue().hideProducts,
        } as any,
      }),
    );
    this.editForm.markAsPristine();
    this.snackBar?.open('Categoria guardada', '', { duration: 2500 });
  }

  async delete() {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Eliminar categoria',
        message: `Eliminar a categoria «${this.category?.name}»? As subcategorias e a ligação aos produtos podem ser afetadas. Não se pode desfazer.`,
        confirmButton: 'Eliminar',
      },
    });
    dialogRef.afterClosed().subscribe((result) => {
      if (result && this.category) {
        this.store.dispatch(
          CategoriesActions.deleteCategory({ id: this.category.id }),
        );
        this.router.navigate(['/catalog/categories']);
      }
    });
  }
}
