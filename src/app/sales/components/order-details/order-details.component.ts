import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { Order } from '../../../core/api';
import { ReturnAddDialogComponent } from '../return-add-dialog/return-add-dialog.component';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { orderSource } from 'src/app/shared/ui/order-labels';

interface OrderSourceDetails {
  user_agent?: string;
  platform_type?: string;
  app_version?: string;
  ip_address?: string;
  referer?: string;
}

@Component({
  selector: 'app-order-details',
  templateUrl: './order-details.component.html',
  styleUrls: ['./order-details.component.scss'],
})
export class OrderDetailsComponent implements OnChanges {
  @Input() order: Order | null = null;

  constructor(private dialog: MatDialog, private router: Router) {}

  ngOnChanges(_: SimpleChanges): void {}

  formatScheduledDate(dateStr: string | undefined): string {
    if (!dateStr) return '';
    
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) {
        return dateStr; // Retorna string original se não for data válida
      }
      
      const options: Intl.DateTimeFormatOptions = {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      };
      
      return new Intl.DateTimeFormat('pt-PT', options).format(date);
    } catch (e) {
      console.error('Error formatting date:', e);
      return dateStr;
    }
  }

  get source() {
    return orderSource(this.order?.source);
  }

  getSourceDetails(): OrderSourceDetails | null {
    return this.order?.source_details as OrderSourceDetails || null;
  }

  addReturn() {
    const dialogRef = this.dialog.open(ReturnAddDialogComponent, {
      data: {
        orderId: this.order?.id,
      },
      width: '360px',
    });

    dialogRef.afterClosed().subscribe(async (result) => {
      if (result) {
        await this.router.navigate(['/sales/returns']);
      }
    });
  }
}
