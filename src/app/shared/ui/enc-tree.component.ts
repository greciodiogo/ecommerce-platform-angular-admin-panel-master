import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';

export interface EncTreeNode {
  id: number;
  name: string;
  children: EncTreeNode[];
  /** Texto à direita (ex.: preço da zona). */
  meta?: string;
  /** Etiqueta curta (ex.: "Oculta"). */
  badge?: string;
  link?: any[] | string;
}

export interface EncTreeAdd {
  parentId: number | null;
  name: string;
  extra: string;
}

/**
 * Árvore do design system (categorias, moradas…): pesquisa, abrir/fechar tudo,
 * abrir o detalhe e adicionar um subnível na própria linha.
 */
@Component({
  selector: 'enc-tree',
  templateUrl: './enc-tree.component.html',
  styleUrls: ['./enc-tree.component.scss'],
})
export class EncTreeComponent implements OnChanges {
  @Input() nodes: EncTreeNode[] = [];
  @Input() itemLabel = 'item';
  @Input() canAdd = true;
  /** Campo extra no formulário de adicionar (ex.: preço, slug). */
  @Input() extraLabel = '';
  @Input() extraPlaceholder = '';
  @Input() extraType: 'text' | 'number' = 'text';
  @Input() extraRequired = false;
  @Input() extraSuffix = '';
  @Output() add = new EventEmitter<EncTreeAdd>();

  expanded = new Set<number>();
  query = '';
  /** null = raiz; número = adicionar dentro desse nó; undefined = fechado. */
  addingTo: number | null | undefined = undefined;
  newName = '';
  newExtra = '';
  total = 0;

  ngOnChanges() {
    this.total = this.count(this.nodes);
  }

  private count(list: EncTreeNode[]): number {
    return list.reduce((a, n) => a + 1 + this.count(n.children || []), 0);
  }

  private matches(n: EncTreeNode, q: string): boolean {
    return n.name.toLowerCase().includes(q) || (n.children || []).some((c) => this.matches(c, q));
  }

  /** Nós visíveis com a pesquisa (mantém os pais de quem corresponde). */
  visible(list: EncTreeNode[]): EncTreeNode[] {
    const q = this.query.trim().toLowerCase();
    return q ? list.filter((n) => this.matches(n, q)) : list;
  }

  isOpen(n: EncTreeNode): boolean {
    return !!this.query.trim() || this.expanded.has(n.id);
  }

  toggle(n: EncTreeNode) {
    this.expanded.has(n.id) ? this.expanded.delete(n.id) : this.expanded.add(n.id);
  }

  expandAll() {
    const walk = (l: EncTreeNode[]) => l.forEach((n) => (n.children?.length ? (this.expanded.add(n.id), walk(n.children)) : null));
    walk(this.nodes);
  }

  collapseAll() {
    this.expanded.clear();
  }

  hit(name: string): boolean {
    const q = this.query.trim().toLowerCase();
    return !!q && name.toLowerCase().includes(q);
  }

  startAdd(parentId: number | null) {
    this.addingTo = parentId;
    this.newName = '';
    this.newExtra = '';
    if (parentId !== null) this.expanded.add(parentId);
  }

  cancelAdd() {
    this.addingTo = undefined;
  }

  canSubmit(): boolean {
    return !!this.newName.trim() && (!this.extraRequired || !!String(this.newExtra).trim());
  }

  submit() {
    if (!this.canSubmit() || this.addingTo === undefined) return;
    this.add.emit({ parentId: this.addingTo, name: this.newName.trim(), extra: String(this.newExtra ?? '').trim() });
    this.newName = '';
    this.newExtra = '';
  }
}
