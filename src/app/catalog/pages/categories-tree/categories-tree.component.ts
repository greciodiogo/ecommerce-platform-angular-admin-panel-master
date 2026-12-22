import { Component } from '@angular/core';
import { Store } from '@ngrx/store';
import { map } from 'rxjs/operators';
import { Category } from '../../../core/api';
import { selectUserRole } from 'src/app/core/auth/store';
import { EncTreeAdd, EncTreeNode } from 'src/app/shared/ui/enc-tree.component';
import { CategoriesActions, selectCategoriesList } from '../../store';

/** Categorias internas que não se mostram na árvore (têm páginas próprias). */
const HIDDEN = ['trending', 'promotions'];

@Component({
  selector: 'app-categories-tree',
  templateUrl: './categories-tree.component.html',
  styleUrls: ['./categories-tree.component.scss'],
})
export class CategoriesTreeComponent {
  role$ = this.store.select(selectUserRole);
  tree$ = this.store.select(selectCategoriesList).pipe(
    map((cats) => CategoriesTreeComponent.toTree((cats || []).filter((c) => !HIDDEN.includes((c.name || '').toLowerCase())))),
  );
  loaded$ = this.store.select(selectCategoriesList).pipe(map((c) => !!c?.length));

  constructor(private store: Store) {}

  static toTree(categories: Category[]): EncTreeNode[] {
    const byId = new Map<number, EncTreeNode>();
    categories.forEach((c) => byId.set(c.id, { id: c.id, name: c.name, children: [], link: ['/catalog/categories', c.id], meta: c.seo_slug ? '/' + c.seo_slug : undefined, badge: (c as any).active === false ? 'Desativada' : undefined }));
    const roots: EncTreeNode[] = [];
    categories.forEach((c) => {
      const node = byId.get(c.id)!;
      const parent = c.parentCategory?.id ? byId.get(c.parentCategory.id) : undefined;
      parent ? parent.children.push(node) : roots.push(node);
    });
    const sort = (l: EncTreeNode[]) => (l.sort((a, b) => a.name.localeCompare(b.name)), l.forEach((n) => sort(n.children)));
    sort(roots);
    return roots;
  }

  /** SEO slug sem espaços nem acentos ("Moda Vestuário" → "moda-vestuario"). */
  static slug(v: string): string {
    return (v || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }

  add(e: EncTreeAdd) {
    this.store.dispatch(
      CategoriesActions.addCategory({
        data: { name: e.name, description: '', seo_slug: CategoriesTreeComponent.slug(e.extra) || undefined, parentCategoryId: e.parentId ?? undefined },
      }),
    );
  }
}
