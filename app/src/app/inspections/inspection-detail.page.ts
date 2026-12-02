import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import {
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonChip,
  IonCol,
  IonContent,
  IonGrid,
  IonHeader,
  IonModal,
  IonRow,
  IonSpinner,
  IonTitle,
  IonToolbar,
  LoadingController,
  NavController,
  ToastController,
} from '@ionic/angular';
import { Subject, catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';

import { AuthService } from '../auth/auth.service';

import { estados, severidades } from './inspection-labels';
import { InspectionPhotoComponent } from './inspection-photo.component';
import type { DetalleInspeccion, FotoInspeccion } from './inspections.service';
import { InspectionsService } from './inspections.service';

@Component({
  selector: 'app-inspection-detail',
  templateUrl: './inspection-detail.page.html',
  styleUrl: './inspection-detail.page.scss',
  imports: [
    InspectionPhotoComponent,
    IonBackButton,
    IonButton,
    IonButtons,
    IonChip,
    IonCol,
    IonContent,
    IonGrid,
    IonHeader,
    IonModal,
    IonRow,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class InspectionDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly inspections = inject(InspectionsService);
  private readonly auth = inject(AuthService);
  private readonly nav = inject(NavController);
  private readonly alerts = inject(AlertController);
  private readonly loaders = inject(LoadingController);
  private readonly toasts = inject(ToastController);
  private readonly reload = new Subject<void>();

  readonly estados = estados;
  readonly severidades = severidades;
  readonly deleting = signal(false);
  readonly selectedPhoto = signal<FotoInspeccion | null>(null);
  readonly state = toSignal(
    combineLatest([this.route.paramMap, this.reload.pipe(startWith(undefined))]).pipe(
      switchMap(([params]) =>
        this.inspections.detalle(params.get('id') ?? '').pipe(
          map((inspection) => ({ inspection, loading: false, error: false })),
          startWith({ inspection: null, loading: true, error: false }),
          catchError((error: unknown) => {
            void this.handleUnavailable(error);
            return of({ inspection: null, loading: false, error: true });
          }),
        ),
      ),
    ),
    { initialValue: { inspection: null, loading: true, error: false } },
  );

  retry(): void {
    this.reload.next();
  }

  async confirmDelete(inspection: DetalleInspeccion): Promise<void> {
    if (this.deleting()) return;

    this.deleting.set(true);
    try {
      const alert = await this.alerts.create({
        header: 'Eliminar inspección',
        message: '¿Quieres eliminar la inspección ' + inspection.codigo + ' y sus fotografías?',
        buttons: [
          { text: 'Cancelar', role: 'cancel' },
          { text: 'Eliminar', role: 'destructive' },
        ],
      });
      await alert.present();
      const { role } = await alert.onDidDismiss();
      if (role !== 'destructive') return;

      const loader = await this.loaders.create({ message: 'Eliminando inspección…' });
      await loader.present();
      await this.inspections.eliminar(inspection.id).finally(() => loader.dismiss());
      await this.nav.navigateBack('/home');
      await this.notify('Inspección eliminada.', 'success');
    } catch (error) {
      if (!(await this.handleUnavailable(error))) {
        await this.notify('No se pudo eliminar la inspección. Inténtalo de nuevo.', 'danger');
      }
    } finally {
      this.deleting.set(false);
    }
  }

  private async handleUnavailable(error: unknown): Promise<boolean> {
    if (!(error instanceof HttpErrorResponse)) return false;

    if (error.status === 401) {
      await this.auth.logout();
      await this.nav.navigateRoot('/login', { replaceUrl: true });
      await this.notify('Tu sesión venció. Ingresa de nuevo.', 'danger');
      return true;
    }
    if (error.status === 404 || error.status === 403) {
      await this.nav.navigateBack('/home', { replaceUrl: true });
      const message = error.status === 404 ? 'No se encontró la inspección.' : 'No tienes acceso a esta inspección.';
      await this.notify(message, 'danger');
      return true;
    }
    return false;
  }

  private async notify(message: string, color: 'success' | 'danger'): Promise<void> {
    const toast = await this.toasts.create({ message, color, duration: 3500 });
    await toast.present();
  }
}
