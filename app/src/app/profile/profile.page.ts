import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import type { OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { NgForm } from '@angular/forms';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonTitle,
  IonToast,
  IonToolbar,
  LoadingController,
  NavController,
  ToastController,
} from '@ionic/angular';

import type { PerfilEditable } from '../auth/auth.service';
import { AuthService } from '../auth/auth.service';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrl: './profile.page.scss',
  imports: [
    FormsModule,
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonInput,
    IonTitle,
    IonToast,
    IonToolbar,
  ],
})
export class ProfilePage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly nav = inject(NavController);
  private readonly loaders = inject(LoadingController);
  private readonly toasts = inject(ToastController);

  readonly saving = signal(false);
  readonly result = signal<{ message: string; color: 'success' | 'danger' } | null>(null);
  draft: PerfilEditable = { nombreCompleto: '', telefono: '', cargo: '', zonaAsignada: '' };

  ngOnInit(): void {
    const profile = this.auth.profile();
    if (profile) {
      const { nombreCompleto, telefono, cargo, zonaAsignada } = profile;
      this.draft = { nombreCompleto, telefono, cargo, zonaAsignada };
    }
  }

  async save(form: NgForm): Promise<void> {
    if (form.invalid || this.saving()) return;

    this.saving.set(true);
    try {
      const loader = await this.loaders.create({ message: 'Guardando perfil…' });
      await loader.present();
      const profile = await this.auth.updateProfile(this.draft).finally(() => loader.dismiss());
      const { nombreCompleto, telefono, cargo, zonaAsignada } = profile;
      form.resetForm({ nombreCompleto, telefono, cargo, zonaAsignada });
      this.result.set({ message: 'Perfil actualizado.', color: 'success' });
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        await this.auth.logout();
        await this.nav.navigateRoot('/login', { replaceUrl: true });
        const toast = await this.toasts.create({
          message: 'Tu sesión venció. Ingresa de nuevo.',
          color: 'danger',
          duration: 3000,
        });
        await toast.present();
        return;
      }

      const apiMessage = error instanceof HttpErrorResponse && error.error?.mensaje;
      this.result.set({
        message: typeof apiMessage === 'string' ? apiMessage : 'No se pudo guardar el perfil. Inténtalo de nuevo.',
        color: 'danger',
      });
    } finally {
      this.saving.set(false);
    }
  }
}
