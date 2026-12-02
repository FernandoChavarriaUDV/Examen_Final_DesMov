import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonChip,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
  NavController,
  ToastController,
} from '@ionic/angular';
import type { RefresherCustomEvent, SearchbarCustomEvent, SegmentCustomEvent } from '@ionic/angular';
import { add } from 'ionicons/icons';
import { Subject, catchError, combineLatest, finalize, map, merge, of, startWith, switchMap } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { estados, severidades } from '../inspections/inspection-labels';
import { InspectionPhotoComponent } from '../inspections/inspection-photo.component';
import type { EstadoInspeccion } from '../inspections/inspections.service';
import { InspectionsService } from '../inspections/inspections.service';

function searchable(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
  imports: [
    RouterLink,
    InspectionPhotoComponent,
    IonButton,
    IonButtons,
    IonCard,
    IonCardContent,
    IonChip,
    IonContent,
    IonFab,
    IonFabButton,
    IonHeader,
    IonIcon,
    IonRefresher,
    IonRefresherContent,
    IonSearchbar,
    IonSegment,
    IonSegmentButton,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class HomePage {
  private readonly auth = inject(AuthService);
  private readonly nav = inject(NavController);
  private readonly toasts = inject(ToastController);
  private readonly inspections = inject(InspectionsService);
  private readonly reload = new Subject<RefresherCustomEvent['target'] | null>();
  private readonly search = signal('');

  readonly profile = this.auth.profile;
  readonly addIcon = add;
  readonly estados = estados;
  readonly severidades = severidades;
  readonly filter = signal<'todas' | EstadoInspeccion>('todas');
  readonly list = toSignal(
    merge(
      combineLatest([toObservable(this.filter), toObservable(this.inspections.changes)]).pipe(map(() => null)),
      this.reload,
    ).pipe(
      switchMap((refresher) => {
        const filter = this.filter();
        return this.inspections.listar(filter === 'todas' ? undefined : filter).pipe(
          map((items) => ({ items, loading: false, error: false })),
          startWith({ items: [], loading: true, error: false }),
          catchError((error: unknown) => {
            if (error instanceof HttpErrorResponse && error.status === 401) {
              void this.logout('Tu sesión venció. Ingresa de nuevo.');
            }
            return of({ items: [], loading: false, error: true });
          }),
          finalize(() => {
            void refresher?.complete();
          }),
        );
      }),
    ),
    { initialValue: { items: [], loading: true, error: false } },
  );

  readonly visibleItems = computed(() => {
    const search = this.search();
    return this.list().items.filter(
      (item) => searchable(item.sitio).includes(search) || searchable(item.codigo).includes(search),
    );
  });

  changeFilter(event: SegmentCustomEvent): void {
    const value = event.detail.value;
    if (value === 'todas' || value === 'conforme' || value === 'no_conforme') this.filter.set(value);
  }

  changeSearch(event: SearchbarCustomEvent): void {
    this.search.set(searchable(event.detail.value ?? ''));
  }

  refresh(event?: RefresherCustomEvent): void {
    this.reload.next(event?.target ?? null);
  }

  async logout(reason?: string): Promise<void> {
    try {
      await this.auth.logout();
      await this.nav.navigateRoot('/login', { replaceUrl: true });
      if (reason) await this.notify(reason);
    } catch {
      await this.notify('No se pudo cerrar la sesión. Inténtalo de nuevo.');
    }
  }

  private async notify(message: string): Promise<void> {
    const toast = await this.toasts.create({ message, color: 'danger', duration: 3000 });
    await toast.present();
  }
}
