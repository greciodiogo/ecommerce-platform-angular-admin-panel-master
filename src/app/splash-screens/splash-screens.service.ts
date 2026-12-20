import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface SplashScreen {
  id: number;
  title: string;
  description?: string;
  imageUrl: string;
  /** Endereço completo devolvido pela API (fonte única das imagens). */
  imageSrc?: string | null;
  order: number;
  duration: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SplashScreenCreateDto {
  title: string;
  description?: string;
  imageUrl: string;
  order?: number;
  duration?: number;
  isActive?: boolean;
}

export interface SplashScreenUpdateDto extends Partial<SplashScreenCreateDto> {}

@Injectable({
  providedIn: 'root',
})
export class SplashScreensService {
  private apiUrl = `${environment.apiUrl}/splash-screens`;

  constructor(private http: HttpClient) {}

  findAll(): Observable<SplashScreen[]> {
    return this.http.get<SplashScreen[]>(this.apiUrl, { withCredentials: true });
  }

  findOne(id: number): Observable<SplashScreen> {
    return this.http.get<SplashScreen>(`${this.apiUrl}/${id}`, { withCredentials: true });
  }

  create(data: FormData): Observable<SplashScreen> {
    return this.http.post<SplashScreen>(this.apiUrl, data, { withCredentials: true });
  }

  update(id: number, data: FormData): Observable<SplashScreen> {
    return this.http.patch<SplashScreen>(`${this.apiUrl}/${id}`, data, { withCredentials: true });
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`, { withCredentials: true });
  }

  deleteImage(id: number): Observable<SplashScreen> {
    return this.http.delete<SplashScreen>(`${this.apiUrl}/${id}/image`, { withCredentials: true });
  }

  reorder(ids: number[]): Observable<SplashScreen[]> {
    return this.http.put<SplashScreen[]>(`${this.apiUrl}/reorder`, { ids }, { withCredentials: true });
  }

  /** Prefere o endereço que a API devolve; o caminho relativo só serve enquanto a API antiga estiver no ar. */
  getImageUrl(path?: string, src?: string | null): string {
    if (src) return src;
    if (!path) return '';
    if (/^https?:\/\//.test(path)) return path;
    const supabaseUrl = 'https://opfiripapiqozvbopcdc.supabase.co/storage/v1/object/public/uploads/';
    return `${supabaseUrl}${path}`;
  }
}
