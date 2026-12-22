import { Component, Input, OnInit, ViewChild } from '@angular/core';
import { Store } from '@ngrx/store';
import { ProductsActions } from '../../store';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { ProductPhotosInputComponent } from '../product-photos-input/product-photos-input.component';
import { Product, ProductUpdateDto } from '../../../core/api';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { Router } from '@angular/router';
import { selectUserRole } from 'src/app/core/auth/store';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Actions, ofType } from '@ngrx/effects';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-product-details',
  templateUrl: './product-details.component.html',
  styleUrls: ['./product-details.component.scss'],
})
export class ProductDetailsComponent implements OnInit {
    role$ = this.store.select(selectUserRole);  
  @Input() product: Product | null = null;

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
    purchasePrice: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(100)],
    }),
    price: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(100)],
    }),
    stock: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1)],
    }),
    // comission: new FormControl(0, {
    //   nonNullable: true,
    //   validators: [Validators.required, Validators.min(0), Validators.max(100)],
    // }),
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

  @ViewChild(ProductPhotosInputComponent)
  photosInput!: ProductPhotosInputComponent;

  photosInputDirty = false;

  constructor(
    private store: Store,
    private dialog: MatDialog,
    private router: Router,
    private snackBar: MatSnackBar,
    private actions$: Actions,
  ) {}

  async ngOnInit() {
    await this.resetValues();
  }

  async resetValues() {
    if (!this.product) {
      return;
    }
    this.editForm.reset({
      name: this.product.name,
      name_en: this.product.name_en || '',
      description: this.product.description,
      description_en: this.product.description_en || '',
      purchasePrice: this.product.purchasePrice,
      price: this.product.price,
      stock: this.product.stock,
      // comission: this.product.stock,
      visible: this.product.visible.toString(),
      unit: this.product.unit || 'unidade',
      minimumOrderQuantity: this.product.minimumOrderQuantity || 1,
    });
  }

  invalid(name: string): boolean {
    const c = this.editForm.get(name)!;
    return c.invalid && (c.touched || c.dirty);
  }

  setVisible(visible: boolean) {
    this.editForm.controls.visible.setValue(visible ? 'true' : 'false');
    this.editForm.controls.visible.markAsDirty();
  }

  /**
   * Estimativa do preço de venda: compra + 10%. A API usa a margem da loja (ou a global "Comissão"),
   * que não vem com o produto, por isso o valor gravado pode ser outro.
   */
  get salePreview(): number {
    return Math.round(Number(this.editForm.value.purchasePrice || 0) * 1.1);
  }

  /** Margem sobre o preço de venda, em %. */
  margin(): number | null {
    const buy = Number(this.editForm.value.purchasePrice);
    const sell = Number(this.editForm.value.price);
    if (!buy || !sell) return null;
    return ((sell - buy) / sell) * 100;
  }

  async save() {
    if (!this.product) {
      return;
    }
    // a confirmação só aparece depois da resposta da API
    const result = firstValueFrom(this.actions$.pipe(ofType(ProductsActions.updateProductSuccess, ProductsActions.updateProductFailure)));
    this.store.dispatch(
      ProductsActions.updateProduct({
        id: this.product.id,
        data: {
          name: this.editForm.value.name,
          name_en: this.editForm.value.name_en,
          description: this.editForm.value.description,
          description_en: this.editForm.value.description_en,
          purchasePrice: this.editForm.value.purchasePrice,
          price: this.editForm.value.price,
          stock: this.editForm.value.stock,
          // comission: this.editForm.value.comission,
          visible: this.editForm.value.visible === 'true',
          unit: this.editForm.value.unit as ProductUpdateDto.UnitEnum,
          minimumOrderQuantity: this.editForm.value.minimumOrderQuantity,
        },
      }),
    );
    await this.photosInput.save();
    const a = await result;
    if (a.type !== ProductsActions.updateProductSuccess.type) {
      this.snackBar.open((a as { error?: string }).error || 'Não foi possível guardar o produto.', 'Fechar', { duration: 6000 });
      return;
    }
    this.editForm.markAsPristine();
    this.snackBar.open('Produto guardado', '', { duration: 2000 });
  }

  delete() {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Eliminar produto',
        message: `Eliminar "${this.product?.name}"? Esta ação não se pode desfazer.`,
        confirmButton: 'Eliminar',
      },
    });

    dialogRef.afterClosed().subscribe(async (result) => {
      if (result && this.product) {
        const res = firstValueFrom(this.actions$.pipe(ofType(ProductsActions.deleteProductSuccess, ProductsActions.deleteProductFailure)));
        this.store.dispatch(
          ProductsActions.deleteProduct({ id: this.product.id }),
        );
        const a = await res;
        if (a.type !== ProductsActions.deleteProductSuccess.type) {
          this.snackBar.open((a as { error?: string }).error || 'Não foi possível eliminar o produto.', 'Fechar', { duration: 6000 });
          return;
        }
        this.snackBar.open('Produto eliminado', '', { duration: 2000 });
        await this.router.navigate(['/catalog/products']);
      }
    });
  }
}
