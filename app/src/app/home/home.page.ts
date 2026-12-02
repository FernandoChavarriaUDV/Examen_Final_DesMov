import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  NavController,
  ToastController,
} from '@ionic/angular';

import { AuthService } from '../auth/auth.service';

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  imports: [RouterLink, IonButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar],
})
export class HomePage {
  private readonly auth = inject(AuthService);
  private readonly nav = inject(NavController);
  private readonly toasts = inject(ToastController);
  readonly profile = this.auth.profile;

  async logout(): Promise<void> {
    try {
      await this.auth.logout();
      await this.nav.navigateRoot('/login', { replaceUrl: true });
    } catch {
      const toast = await this.toasts.create({
        message: 'No se pudo cerrar la sesión. Inténtalo de nuevo.',
        color: 'danger',
        duration: 3000,
      });
      await toast.present();
    }
  }
}
