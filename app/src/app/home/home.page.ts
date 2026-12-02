import { Component, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFab,
  IonFabButton,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonSpinner,
  IonHeader,
  IonTitle,
  IonToolbar,
  NavController,
  ToastController,
} from '@ionic/angular';
import { add } from 'ionicons/icons';
import { catchError, map, of, startWith, switchMap } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { InspectionsService } from '../inspections/inspections.service';

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  imports: [
    RouterLink,
    IonButton,
    IonButtons,
    IonContent,
    IonFab,
    IonFabButton,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonSpinner,
    IonHeader,
    IonTitle,
    IonToolbar,
  ],
})
export class HomePage {
  private readonly auth = inject(AuthService);
  private readonly nav = inject(NavController);
  private readonly toasts = inject(ToastController);
  readonly profile = this.auth.profile;

  private readonly inspections = inject(InspectionsService);
  readonly addIcon = add;
  readonly list = toSignal(
    toObservable(this.inspections.changes).pipe(
      switchMap(() =>
        this.inspections.listar().pipe(
          map((items) => ({ items, loading: false, error: false })),
          startWith({ items: [], loading: true, error: false }),
          catchError(() => of({ items: [], loading: false, error: true })),
        ),
      ),
    ),
    { initialValue: { items: [], loading: true, error: false } },
  );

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
