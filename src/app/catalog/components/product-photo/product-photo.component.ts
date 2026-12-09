import { ChangeDetectionStrategy, Component, Input, OnChanges } from '@angular/core';
import { Product } from '../../../core/api';
import { environment } from '../../../../environments/environment';

/**
 * Foto de produto. Usa o URL da API diretamente num <img loading="lazy">:
 * o browser só pede as fotos que aparecem no ecrã e guarda-as em cache
 * (a API responde com Cache-Control: max-age=86400).
 * Antes, o admin descarregava todas as fotos de todos os produtos sempre que carregava a lista.
 */
@Component({
  selector: 'app-product-photo',
  templateUrl: './product-photo.component.html',
  styleUrls: ['./product-photo.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductPhotoComponent implements OnChanges {
  @Input() product!: Product;
  @Input() photoId: number | null = null;
  /** Miniatura (rápida) por defeito; false para a imagem original. */
  @Input() thumbnail = true;
  photoUrl = '';

  ngOnChanges(): void {
    if (!this.product) {
      this.photoUrl = '';
      return;
    }
    let id = this.photoId;
    if (!id) {
      const order = this.product.photosOrder?.split(',').map((x) => parseInt(x, 10)) ?? null;
      id = (order && this.product.photos?.find((p) => p.id === order[0])?.id) || this.product.photos?.[0]?.id || null;
    }
    this.photoUrl = id
      ? `${environment.apiUrl}/products/${this.product.id}/photos/${id}${this.thumbnail ? '?thumbnail=true' : ''}`
      : '';
  }
}
