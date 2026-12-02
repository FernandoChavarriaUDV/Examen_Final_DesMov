import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { NgForm } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonInput,
  IonToast,
  LoadingController,
  NavController,
  ToastController,
} from '@ionic/angular';

import { AuthService } from './auth.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrl: './login.page.scss',
  imports: [FormsModule, IonButton, IonContent, IonInput, IonToast],
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly nav = inject(NavController);
  private readonly route = inject(ActivatedRoute);
  private readonly loaders = inject(LoadingController);
  private readonly toasts = inject(ToastController);

  readonly loading = signal(false);
  readonly message = signal('');
  readonly connectionFailed = this.route.snapshot.queryParamMap.get('conexion') === 'fallida';
  correo = '';
  contrasena = '';

  async submit(form: NgForm): Promise<void> {
    if (form.invalid || this.loading()) return;

    this.loading.set(true);
    try {
      const loader = await this.loaders.create({ message: 'Verificando credenciales…' });
      await loader.present();
      try {
        await this.auth.login(this.correo.trim(), this.contrasena);
      } finally {
        await loader.dismiss();
      }

      this.contrasena = '';
      const navigated = await this.nav.navigateRoot('/home', { replaceUrl: true });
      if (navigated && this.auth.profile()) {
        const toast = await this.toasts.create({ message: 'Sesión iniciada.', color: 'success', duration: 3000 });
        await toast.present();
      }
    } catch (error) {
      const apiMessage = error instanceof HttpErrorResponse && error.error?.mensaje;
      this.message.set(
        typeof apiMessage === 'string'
          ? apiMessage
          : 'No se pudo iniciar sesión. Verifica tu conexión e inténtalo de nuevo.',
      );
    } finally {
      this.loading.set(false);
    }
  }
}
