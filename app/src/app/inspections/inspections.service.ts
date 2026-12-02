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

@Injectable({ providedIn: 'root' })
export class InspectionsService {
  private readonly http = inject(HttpClient);
  private readonly revision = signal(0);
  readonly changes = this.revision.asReadonly();

  tipos(): Promise<TipoInspeccion[]> {
    return firstValueFrom(this.http.get<TipoInspeccion[]>(environment.apiUrl + '/tipos-inspeccion'));
  }

  listar(): Observable<ResumenInspeccion[]> {
    return this.http.get<ResumenInspeccion[]>(environment.apiUrl + '/inspecciones');
  }

  async crear(inspection: NuevaInspeccion): Promise<{ codigo: string }> {
    const created = await firstValueFrom(
      this.http.post<{ codigo: string }>(environment.apiUrl + '/inspecciones', inspection),
    );
    this.revision.update((value) => value + 1);
    return created;
  }
}
