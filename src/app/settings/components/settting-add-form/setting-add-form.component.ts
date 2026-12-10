import { Component } from '@angular/core';
import { Setting } from '../../../core/api';
import TypeEnum = Setting.TypeEnum;
import { Store } from '@ngrx/store';
import { SettingsActions } from '../../store';

const TYPE_LABELS: Record<string, string> = {
  string: 'Texto',
  number: 'Número',
  boolean: 'Sim / Não',
  country: 'País',
  countriesList: 'Lista de países',
  currencyCode: 'Moeda',
  currenciesList: 'Lista de moedas',
};

@Component({
  selector: 'app-setting-add-form',
  templateUrl: './setting-add-form.component.html',
  styleUrls: ['./setting-add-form.component.scss'],
})
export class SettingAddFormComponent {
  types = Object.values(TypeEnum).map((t) => ({ value: t, label: TYPE_LABELS[t] ?? t }));
  type: TypeEnum = TypeEnum.String;
  name: string = '';
  description: string = '';
  defaultValue: string | string[] = '';
  tried = false;

  constructor(private store: Store) {}

  changeType(type: TypeEnum) {
    this.type = type;
    this.defaultValue = type.endsWith('List') ? [] : type === 'boolean' ? 'false' : '';
  }

  get valueMissing() {
    return Array.isArray(this.defaultValue) ? !this.defaultValue.length : this.defaultValue === '' || this.defaultValue == null;
  }

  get valid() {
    return !!this.type && !!this.name.trim() && !this.valueMissing;
  }

  save() {
    this.tried = true;
    if (!this.valid) return;
    this.store.dispatch(
      SettingsActions.createSetting({
        data: {
          type: this.type,
          name: this.name.trim(),
          description: this.description.trim(),
          defaultValue: Array.isArray(this.defaultValue) ? this.defaultValue.join(',') : String(this.defaultValue),
        },
      }),
    );
    this.name = '';
    this.description = '';
    this.changeType(this.type);
    this.tried = false;
  }
}
