import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';

export interface Perfil {
  nombreCompleto: string;
  telefono: string;
  cargo: string;
  zonaAsignada: string;
  carne: string;
}

export type PerfilEditable = Omit<Perfil, 'carne'>;

const tokenKey = 'inspectaapp.session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly currentProfile = signal<Perfil | null>(null);
  readonly profile = this.currentProfile.asReadonly();

  async token(): Promise<string | null> {
    const { value } = await Preferences.get({ key: tokenKey });
    return value;
  }

  async login(correo: string, contrasena: string): Promise<void> {
    const { token } = await firstValueFrom(
      this.http.post<{ token: string }>(environment.apiUrl + '/auth/login', { correo, contrasena }),
    );
    await Preferences.set({ key: tokenKey, value: token });
  }

  async validateSession(): Promise<boolean> {
    if (!(await this.token())) return false;

    try {
      const profile = await firstValueFrom(this.http.get<Perfil>(environment.apiUrl + '/perfil'));
      this.currentProfile.set(profile);
      return true;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        await this.logout();
        return false;
      }
      throw error;
    }
  }

  async updateProfile(values: PerfilEditable): Promise<Perfil> {
    const profile = await firstValueFrom(this.http.put<Perfil>(environment.apiUrl + '/perfil', values));
    this.currentProfile.set(profile);
    return profile;
  }

  async logout(): Promise<void> {
    await Preferences.remove({ key: tokenKey });
    this.currentProfile.set(null);
  }
}
