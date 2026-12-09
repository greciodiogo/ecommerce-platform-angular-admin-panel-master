import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';
import { Component, OnInit, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { FormControl } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { DeliveryZonesService } from '../../../services/delivery-zones.service';
import { DeliveryZone } from '../../../models/delivery-zone.model';
import { DeliveryZoneFormDialogComponent } from '../delivery-zone-form-dialog/delivery-zone-form-dialog.component';

@Component({
  selector: 'app-delivery-zones-list',
  templateUrl: './delivery-zones-list.component.html',
  styleUrls: ['./delivery-zones-list.component.scss']
})
export class DeliveryZonesListComponent implements OnInit {
  zones: DeliveryZone[] = [];
  loading = false;
  totalZones = 0;
  pageSize = 20;
  currentPage = 1;
  
  searchControl = new FormControl('');
  hasGpsFilter = new FormControl(false);
  isZoneFilter = new FormControl(false);
  
  displayedColumns: string[] = ['name', 'price', 'gps', 'radius_km', 'is_zone', 'actions'];

  @ViewChild(MatPaginator) paginator!: MatPaginator;

  constructor(
    private deliveryZonesService: DeliveryZonesService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.loadZones();
    
    // Busca com debounce
    this.searchControl.valueChanges
      .pipe(debounceTime(500), distinctUntilChanged())
      .subscribe(() => {
        this.currentPage = 1;
        this.loadZones();
      });
    
    // Filtros
    this.hasGpsFilter.valueChanges.subscribe(() => this.loadZones());
    this.isZoneFilter.valueChanges.subscribe(() => this.loadZones());
  }

  loadZones(): void {
    this.loading = true;
    
    const params = {
      page: this.currentPage,
      perPage: this.pageSize,
      search: this.searchControl.value || undefined,
      hasGps: this.hasGpsFilter.value || undefined,
      isZone: this.isZoneFilter.value || undefined
    };

    this.deliveryZonesService.getAll(params).subscribe({
      next: (response) => {
        if (response.success) {
          this.zones = response.data.data;
          this.totalZones = response.data.total;
        }
        this.loading = false;
      },
      error: (error) => {
        console.error('Erro ao carregar zonas:', error);
        this.snackBar.open('Erro ao carregar zonas', 'Fechar', { duration: 3000 });
        this.loading = false;
      }
    });
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex + 1;
    this.pageSize = event.pageSize;
    this.loadZones();
  }

  addZone(): void {
    const dialogRef = this.dialog.open(DeliveryZoneFormDialogComponent, {
      width: '700px',
      data: null
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.loadZones();
      }
    });
  }

  editZone(zone: DeliveryZone): void {
    const dialogRef = this.dialog.open(DeliveryZoneFormDialogComponent, {
      width: '700px',
      data: { ...zone }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.loadZones();
      }
    });
  }

  /** Separador ativo (filtros do servidor). */
  tab: 'all' | 'zones' | 'nogps' = 'all';

  setTab(t: 'all' | 'zones' | 'nogps') {
    this.tab = t;
    this.isZoneFilter.setValue(t === 'zones', { emitEvent: false });
    this.hasGpsFilter.setValue(false, { emitEvent: false });
    this.currentPage = 1;
    this.loadZones();
  }

  get visibleZones(): DeliveryZone[] {
    return this.tab === 'nogps' ? this.zones.filter((z) => !this.hasGps(z)) : this.zones;
  }

  suspicious(zone: DeliveryZone): boolean {
    return zone.is_zone && Number(zone.price) < 100;
  }

  mapLink(zone: DeliveryZone): string {
    return `https://www.google.com/maps?q=${zone.latitude},${zone.longitude}`;
  }

  deleteZone(zone: DeliveryZone): void {
    this.dialog
      .open(ConfirmDialogComponent, {
        data: { title: 'Eliminar zona', message: `Eliminar «${zone.name}»? Deixa de contar para o cálculo da taxa de entrega.`, confirmButton: 'Eliminar' },
      })
      .afterClosed()
      .subscribe((ok) => ok && this.doDelete(zone));
  }

  private doDelete(zone: DeliveryZone): void {
    {
      this.deliveryZonesService.delete(zone.id).subscribe({
        next: (response) => {
          if (response.success) {
            this.snackBar.open('Zona eliminada', '', { duration: 2500 });
            this.loadZones();
          }
        },
        error: (error) => {
          console.error('Erro ao deletar zona:', error);
          this.snackBar.open('Não foi possível eliminar a zona', '', { duration: 3000 });
        }
      });
    }
  }

  hasGps(zone: DeliveryZone): boolean {
    return zone.latitude !== null && zone.latitude !== undefined &&
           zone.longitude !== null && zone.longitude !== undefined;
  }

  getGpsDisplay(zone: DeliveryZone): string {
    if (this.hasGps(zone)) {
      // A API devolve números como texto (decimal): toFixed rebentava
      return `${Number(zone.latitude).toFixed(4)}, ${Number(zone.longitude).toFixed(4)}`;
    }
    return '-';
  }
}
