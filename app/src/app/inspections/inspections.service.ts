import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Observable } from 'rxjs';

import { environment } from '../../environments/environment';

export type EstadoInspeccion = 'conforme' | 'no_conforme';
export type Severidad = 'baja' | 'media' | 'alta' | 'critica';

export interface TipoInspeccion {
  id: string;
  nombre: string;
}

export interface NuevaInspeccion {
  sitio: string;
  tipoId: string;
  fechaInspeccion: string;
  estado: EstadoInspeccion;
  severidad: Severidad | null;
  observaciones: string;
  requiereSeguimiento: boolean;
  fechaSeguimiento: string | null;
  fotografias: string[];
}

export interface ResumenInspeccion {
  id: string;
  codigo: string;
  sitio: string;
  tipo: string;
  fechaInspeccion: string;
  estado: EstadoInspeccion;
  severidad: Severidad | null;
  miniaturaUrl: string;
}

export interface FotoInspeccion {
  posicion: number;
  url: string;
}

export interface DetalleInspeccion extends Omit<ResumenInspeccion, 'miniaturaUrl'> {
  tipoId: string;
  observaciones: string;
  requiereSeguimiento: boolean;
  fechaSeguimiento: string | null;
  fotografias: FotoInspeccion[];
}

@Injectable({ providedIn: 'root' })
export class InspectionsService {
  private readonly http = inject(HttpClient);
  private readonly revision = signal(0);
  readonly changes = this.revision.asReadonly();

  tipos(): Promise<TipoInspeccion[]> {
    return firstValueFrom(this.http.get<TipoInspeccion[]>(environment.apiUrl + '/tipos-inspeccion'));
  }

  listar(estado?: EstadoInspeccion): Observable<ResumenInspeccion[]> {
    return this.http.get<ResumenInspeccion[]>(environment.apiUrl + '/inspecciones', {
      params: estado ? { estado } : {},
    });
  }

  detalle(id: string): Observable<DetalleInspeccion> {
    return this.http.get<DetalleInspeccion>(environment.apiUrl + '/inspecciones/' + encodeURIComponent(id));
  }

  foto(path: string): Observable<Blob> {
    return this.http.get(environment.apiUrl + path, { responseType: 'blob' });
  }

  async eliminar(id: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(environment.apiUrl + '/inspecciones/' + encodeURIComponent(id)));
    this.revision.update((value) => value + 1);
  }

  async crear(inspection: NuevaInspeccion): Promise<{ codigo: string }> {
    const created = await firstValueFrom(
      this.http.post<{ codigo: string }>(environment.apiUrl + '/inspecciones', inspection),
    );
    this.revision.update((value) => value + 1);
    return created;
  }
}
