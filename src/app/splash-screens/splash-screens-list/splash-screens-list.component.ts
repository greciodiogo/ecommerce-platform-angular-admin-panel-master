import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { SplashScreensService, SplashScreen } from '../splash-screens.service';

@Component({
  selector: 'app-splash-screens-list',
  templateUrl: './splash-screens-list.component.html',
  styleUrls: ['./splash-screens-list.component.scss'],
})
export class SplashScreensListComponent implements OnInit {
  splashScreens: SplashScreen[] = [];
  displayedColumns: string[] = ['image', 'title', 'duration', 'order', 'isActive', 'actions'];
  loading = false;

  constructor(
    private splashScreensService: SplashScreensService,
    private router: Router,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    this.loadSplashScreens();
  }

  loadSplashScreens(): void {
    this.loading = true;
    this.splashScreensService.findAll().subscribe({
      next: (data) => {
        this.splashScreens = data;
        this.loading = false;
      },
      error: (error) => {
        console.error('Erro ao carregar splash screens:', error);
        this.loading = false;
      },
    });
  }

  getImageUrl(splashScreen: SplashScreen): string {
    return splashScreen.imageUrl ? this.splashScreensService.getImageUrl(splashScreen.imageUrl, splashScreen.imageSrc) : '';
  }

  drop(event: CdkDragDrop<SplashScreen[]>): void {
    moveItemInArray(this.splashScreens, event.previousIndex, event.currentIndex);
    const ids = this.splashScreens.map(s => s.id);
    this.splashScreensService.reorder(ids).subscribe({
      next: (data) => {
        this.splashScreens = data;
      },
      error: (error) => {
        console.error('Erro ao reordenar:', error);
        this.loadSplashScreens();
      },
    });
  }

  toggleActive(splashScreen: SplashScreen): void {
    const formData = new FormData();
    formData.append('isActive', (!splashScreen.isActive).toString());
    
    this.splashScreensService.update(splashScreen.id, formData).subscribe({
      next: () => {
        this.loadSplashScreens();
      },
      error: (error) => {
        console.error('Erro ao atualizar status:', error);
      },
    });
  }

  edit(id: number): void {
    this.router.navigate(['/splash-screens', id]);
  }

  get activeCount(): number {
    return this.splashScreens.filter((s) => s.isActive).length;
  }

  get totalSeconds(): number {
    return this.splashScreens.filter((s) => s.isActive).reduce((a, s) => a + (s.duration || 0), 0) / 1000;
  }

  delete(id: number): void {
    this.dialog
      .open(ConfirmDialogComponent, { data: { title: 'Eliminar splash', message: 'Eliminar este ecrã de abertura? Deixa de aparecer na app.', confirmButton: 'Eliminar' } })
      .afterClosed()
      .subscribe((ok) => ok && this.doDelete(id));
  }

  private doDelete(id: number): void {
    {
      this.splashScreensService.remove(id).subscribe({
        next: () => {
          this.loadSplashScreens();
        },
        error: (error) => {
          console.error('Erro ao excluir:', error);
        },
      });
    }
  }

  createNew(): void {
    this.router.navigate(['/splash-screens/new']);
  }
}
