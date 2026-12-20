import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type PlatformChannel = 'web' | 'android' | 'ios';
export type NoticeLevel = 'info' | 'warning' | 'critical';

export interface MaintenanceState {
  enabled: boolean;
  title: string;
  message: string;
  until: string | null;
}

export interface PlatformNotice {
  id: string;
  active: boolean;
  channels: PlatformChannel[];
  level: NoticeLevel;
  text: string;
  linkUrl: string | null;
  linkLabel: string | null;
  dismissible: boolean;
  startsAt: string | null;
  endsAt: string | null;
}

export interface AppVersionRule {
  minVersion: string | null;
  recommendedVersion: string | null;
  message: string;
  storeUrl: string;
}

export interface PlatformStatus {
  maintenance: Record<PlatformChannel, MaintenanceState>;
  notices: PlatformNotice[];
  apps: { android: AppVersionRule; ios: AppVersionRule };
  updatedAt: string | null;
  updatedBy: string | null;
}

export const CHANNELS: { key: PlatformChannel; label: string; icon: string }[] = [
  { key: 'web', label: 'Site', icon: 'language' },
  { key: 'android', label: 'App Android', icon: 'android' },
  { key: 'ios', label: 'App iOS', icon: 'phone_iphone' },
];

@Injectable({ providedIn: 'root' })
export class PlatformStatusService {
  private apiUrl = `${environment.apiUrl}/platform/status`;

  constructor(private http: HttpClient) {}

  get(): Observable<PlatformStatus> {
    return this.http.get<PlatformStatus>(`${this.apiUrl}/admin`, { withCredentials: true });
  }

  save(status: PlatformStatus): Observable<PlatformStatus> {
    return this.http.put<PlatformStatus>(this.apiUrl, status, { withCredentials: true });
  }
}
