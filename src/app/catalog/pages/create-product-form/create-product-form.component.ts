import { ProductCreateDto } from '../../../core/api';
import { Component, ViewChild } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Store } from '@ngrx/store';
import { NewProductPhotosInputComponent } from '../../components/new-product-photos-input/new-product-photos-input.component';
import {
  ProductsActions,
  selectCatalogLoading,
  selectCatalogNewProductId,
} from '../../store';
import { first } from 'rxjs';
import { Router } from '@angular/router';
import { selectUserRole } from 'src/app/core/auth/store';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Actions, ofType } from '@ngrx/effects';

@Component({
  selector: 'app-create-product-form',
  templateUrl: './create-product-form.component.html',
  styleUrls: ['./create-product-form.component.scss'],
})
export class CreateProductFormComponent {
    role$ = this.store.select(selectUserRole);
  addForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    description: new FormControl('', {
      nonNullable: true,
    }),
    price: new FormControl(0, {
      nonNullable: true,
      validators: [],
    }),
    purchasePrice: new FormControl(0, {
      nonNullable: false,
      validators: [Validators.required, Validators.min(100)],
    }),
    comission: new FormControl(0, {
      nonNullable: false,
      validators: [],
    }),
    stock: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1)],
    }),
    visible: new FormControl('true', {
      nonNullable: true,
    }),
    unit: new FormControl('unidade', {
      nonNullable: true,
    }),
    minimumOrderQuantity: new FormControl(1, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1)],
    }),
  });
  
  // Unidades de medida disponíveis
  availableUnits = [
    { value: 'kg', label: 'Quilograma (kg)' },
    { value: 'g', label: 'Grama (g)' },
    { value: 'mg', label: 'Miligrama (mg)' },
    { value: 'litro', label: 'Litro' },
    { value: 'ml', label: 'Mililitro (ml)' },
    { value: 'unidade', label: 'Unidade' },
    { value: 'pacote', label: 'Pacote' },
    { value: 'caixa', label: 'Caixa' },
    { value: 'duzia', label: 'Dúzia' },
    { value: 'metro', label: 'Metro (m)' },
    { value: 'cm', label: 'Centímetro (cm)' },
  ];
  newProductId$ = this.store.select(selectCatalogNewProductId);

  @ViewChild(NewProductPhotosInputComponent)
  photosInput!: NewProductPhotosInputComponent;

  constructor(private store: Store, private router: Router, private snackBar: MatSnackBar, private actions$: Actions,
  ) {}

  invalid(name: string): boolean {
    const c = this.addForm.get(name)!;
    return c.invalid && (c.touched || c.dirty);
  }

  setVisible(visible: boolean) {
    this.addForm.controls.visible.setValue(visible ? 'true' : 'false');
    this.addForm.controls.visible.markAsDirty();
  }

  async save() {
    // só limpa o formulário (e grava as fotos) depois de a API criar o produto; se falhar, o que foi escrito fica
    this.actions$
      .pipe(ofType(ProductsActions.addProductSuccess, ProductsActions.addProductFailure), first())
      .subscribe(async (a) => {
        if (a.type !== ProductsActions.addProductSuccess.type) {
          this.snackBar.open((a as { error?: string }).error || 'Não foi possível criar o produto.', 'Fechar', { duration: 6000 });
          return;
        }
        this.snackBar.open('Produto criado', '', { duration: 2000 });
        this.addForm.reset();
        const id = (a as { product?: { id?: number } }).product?.id;
        if (id) await this.savePhotos(id);
      });
    this.store.dispatch(
      ProductsActions.addProduct({
        data: {
          ...this.addForm.getRawValue(),
          price: this.addForm.value.purchasePrice,
          visible: this.addForm.value.visible === 'true',
          unit: this.addForm.value.unit as ProductCreateDto.UnitEnum,
        },
      }),
    );
  }

  private async savePhotos(productId: number) {
    for (const file of this.photosInput.photosToSave.value.files) {
      this.store.dispatch(
        ProductsActions.addProductPhoto({
          productId,
          data: file,
        }),
      );
    }
    this.store
      .select(selectCatalogLoading)
      .pipe(first((v) => !v))
      .subscribe(() => {
        this.router.navigate(['/catalog/products']);
      });
  }
}
