import { Component } from '@angular/core';
import { Store } from '@ngrx/store';
import { map } from 'rxjs/operators';
import { Address } from '../../../core/api/model/address';
import { selectUserRole } from 'src/app/core/auth/store';
import { EncTreeAdd, EncTreeNode } from 'src/app/shared/ui/enc-tree.component';
import { AddressActions, selectAddressesList } from '../../store';

@Component({
  selector: 'app-addresses-tree',
  templateUrl: './addresses-tree.component.html',
  styleUrls: ['./addresses-tree.component.scss'],
})
export class AddressesTreeComponent {
  role$ = this.store.select(selectUserRole);
  tree$ = this.store.select(selectAddressesList).pipe(map((list) => AddressesTreeComponent.toTree(list || [])));
  loaded$ = this.store.select(selectAddressesList).pipe(map((l) => !!l?.length));
  error = '';

  private readonly fmt = new Intl.NumberFormat('pt-AO', { style: 'currency', currency: 'AOA' });

  constructor(private store: Store) {}

  static toTree(addresses: Address[]): EncTreeNode[] {
    const fmt = new Intl.NumberFormat('pt-AO', { style: 'currency', currency: 'AOA' });
    const byId = new Map<number, EncTreeNode>();
    addresses.forEach((a) =>
      byId.set(a.id, {
        id: a.id,
        name: a.name,
        children: [],
        link: ['/catalog/addresses', a.id],
        meta: a.price != null && Number(a.price) > 0 ? 'Entrega ' + fmt.format(Number(a.price)) : undefined,
        badge: a.visible === false ? 'Oculta' : a.is_zone ? 'Zona' : undefined,
      }),
    );
    const roots: EncTreeNode[] = [];
    addresses.forEach((a) => {
      const node = byId.get(a.id)!;
      // Pai fora da lista: mostra na raiz em vez de rebentar
      const parent = a.parentAddress?.id ? byId.get(a.parentAddress.id) : undefined;
      parent ? parent.children.push(node) : roots.push(node);
    });
    const sort = (l: EncTreeNode[]) => (l.sort((x, y) => x.name.localeCompare(y.name)), l.forEach((n) => sort(n.children)));
    sort(roots);
    return roots;
  }

  add(e: EncTreeAdd) {
    const price = Number(String(e.extra).replace(',', '.'));
    if (!(price > 0)) {
      this.error = 'Indica o preço de entrega (maior que 0).';
      return;
    }
    this.error = '';
    this.store.dispatch(
      AddressActions.createAddress({
        data: { name: e.name, price, visible: true, parentAddressId: e.parentId ?? undefined },
      }),
    );
  }
}
