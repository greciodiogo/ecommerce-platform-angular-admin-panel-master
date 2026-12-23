import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type NoteKind = 'new' | 'improved' | 'fixed';
export type NoteAudience = 'customer' | 'partner' | 'team';
export type NotePlatform = 'web' | 'android' | 'ios' | 'partner' | 'admin';
export type NoteStatus = 'draft' | 'published' | 'archived';

export interface NoteItem {
  id?: number;
  kind: NoteKind;
  text: string;
  audience: NoteAudience;
  permission: string | null;
}

export interface ReleaseNote {
  id: number;
  title: string;
  version: string | null;
  platforms: NotePlatform[];
  status: NoteStatus;
  showOnOpen: boolean;
  source: 'manual' | 'commits';
  commits?: { since: string | null; count: number; used: string[] } | null;
  createdAt: string;
  publishedAt: string | null;
  views?: number;
  itemCount?: number;
  items: NoteItem[];
}

/** O que o card recebe: só as linhas que esta pessoa pode ver */
export interface PublicNote {
  id: number;
  title: string;
  version: string | null;
  publishedAt: string;
  items: { kind: NoteKind; text: string }[];
}

export interface NoteArea {
  key: string;
  label: string;
  locked: boolean;
}

export const KINDS: { key: NoteKind; label: string }[] = [
  { key: 'new', label: 'Novo' },
  { key: 'improved', label: 'Melhorado' },
  { key: 'fixed', label: 'Corrigido' },
];
export const AUDIENCES: { key: NoteAudience; label: string }[] = [
  { key: 'customer', label: 'Clientes' },
  { key: 'partner', label: 'Lojistas' },
  { key: 'team', label: 'Equipa' },
];
export const PLATFORMS: { key: NotePlatform; label: string; icon: string }[] = [
  { key: 'web', label: 'Website', icon: 'language' },
  { key: 'android', label: 'App Android', icon: 'android' },
  { key: 'ios', label: 'App iOS', icon: 'phone_iphone' },
  { key: 'partner', label: 'App Lojista', icon: 'storefront' },
  { key: 'admin', label: 'Admin', icon: 'dashboard' },
];

@Injectable({ providedIn: 'root' })
export class ReleaseNotesService {
  private api = `${environment.apiUrl}/release-notes`;
  private opts = { withCredentials: true };

  constructor(private http: HttpClient) {}

  pending(): Observable<PublicNote | null> {
    return this.http.get<PublicNote | null>(`${this.api}/pending?platform=admin`, this.opts);
  }
  feed(): Observable<PublicNote[]> {
    return this.http.get<PublicNote[]>(`${this.api}/feed?platform=admin`, this.opts);
  }
  seen(id: number): Observable<unknown> {
    return this.http.post(`${this.api}/${id}/seen`, {}, this.opts);
  }

  list(): Observable<ReleaseNote[]> {
    return this.http.get<ReleaseNote[]>(`${this.api}/admin`, this.opts);
  }
  get(id: number): Observable<ReleaseNote> {
    return this.http.get<ReleaseNote>(`${this.api}/admin/${id}`, this.opts);
  }
  areas(): Observable<NoteArea[]> {
    return this.http.get<NoteArea[]>(`${this.api}/admin/areas`, this.opts);
  }
  create(n: Partial<ReleaseNote>): Observable<ReleaseNote> {
    return this.http.post<ReleaseNote>(`${this.api}/admin`, n, this.opts);
  }
  update(id: number, n: Partial<ReleaseNote>): Observable<ReleaseNote> {
    return this.http.put<ReleaseNote>(`${this.api}/admin/${id}`, n, this.opts);
  }
  publish(id: number): Observable<ReleaseNote> {
    return this.http.post<ReleaseNote>(`${this.api}/admin/${id}/publish`, {}, this.opts);
  }
  unpublish(id: number): Observable<ReleaseNote> {
    return this.http.post<ReleaseNote>(`${this.api}/admin/${id}/unpublish`, {}, this.opts);
  }
  remove(id: number): Observable<unknown> {
    return this.http.delete(`${this.api}/admin/${id}`, this.opts);
  }
  generate(body: { since?: string; text?: string; repoKey?: string }): Observable<{ commits: number; drafts: ReleaseNote[] }> {
    return this.http.post<{ commits: number; drafts: ReleaseNote[] }>(`${this.api}/admin/generate`, body, this.opts);
  }
}
