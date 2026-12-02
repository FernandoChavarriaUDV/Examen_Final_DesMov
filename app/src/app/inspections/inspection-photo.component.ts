import { Component, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Observable, catchError, of, startWith, switchMap } from 'rxjs';

import { InspectionsService } from './inspections.service';

@Component({
  selector: 'app-inspection-photo',
  template: `
    @if (picture().src; as src) {
      <img [src]="src" [alt]="alt()" />
    } @else if (picture().failed) {
      <span role="status">Foto no disponible</span>
    } @else {
      <span aria-hidden="true">Cargando foto…</span>
    }
  `,
  styles: `
    :host {
      display: grid;
      place-items: center;
      width: 100%;
      height: 100%;
      background: var(--ion-color-light);
      color: var(--ion-color-medium-shade);
      overflow: hidden;
    }

    img {
      width: 100%;
      height: 100%;
      min-height: 0;
      object-fit: var(--photo-fit, cover);
    }

    span {
      padding: 0.25rem;
      font-size: 0.75rem;
      text-align: center;
    }
  `,
})
export class InspectionPhotoComponent {
  private readonly inspections = inject(InspectionsService);
  readonly path = input.required<string>();
  readonly alt = input.required<string>();
  readonly picture = toSignal(
    toObservable(this.path).pipe(
      switchMap((path) =>
        this.inspections.foto(path).pipe(
          switchMap(
            (blob) =>
              new Observable<{ src: string; failed: boolean }>((subscriber) => {
                const src = URL.createObjectURL(blob);
                subscriber.next({ src, failed: false });
                return () => URL.revokeObjectURL(src);
              }),
          ),
          startWith({ src: '', failed: false }),
          catchError(() => of({ src: '', failed: true })),
        ),
      ),
    ),
    { initialValue: { src: '', failed: false } },
  );
}
