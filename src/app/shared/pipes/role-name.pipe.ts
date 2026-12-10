import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'roleName',
})
export class RoleNamePipe implements PipeTransform {
  roleNames: Record<string, string> = {
    customer: 'Cliente',
    sales: 'Sales (loja)',
    manager: 'Manager',
    seller: 'Vendedor',
    shoper: 'Vendedor',
    admin: 'Admin',
    disabled: 'Conta desativada',
  };

  transform(value: string): string {
    return this.roleNames[value] ?? value;
  }
}
