import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import type { OnInit } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type { AbstractControl } from '@angular/forms';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonDatetime,
  IonDatetimeButton,
  IonHeader,
  IonInput,
  IonModal,
  IonRadio,
  IonRadioGroup,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTextarea,
  IonTitle,
  IonToggle,
  IonToolbar,
  LoadingController,
  NavController,
  ToastController,
} from '@ionic/angular';

import { AuthService } from '../auth/auth.service';

import { InspectionCameraService } from './inspection-camera.service';
import {
  dateOnly,
  followUpAfterInspection,
  minTrimmedLength,
  notFuture,
  photoCount,
  todayInGuatemala,
} from './inspection.validators';
import type { EstadoInspeccion, Severidad, TipoInspeccion } from './inspections.service';
import { InspectionsService } from './inspections.service';

@Component({
  selector: 'app-inspection-form',
  templateUrl: './inspection-form.page.html',
  styleUrl: './inspection-form.page.scss',
  imports: [
    ReactiveFormsModule,
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonDatetime,
    IonDatetimeButton,
    IonHeader,
    IonInput,
    IonModal,
    IonRadio,
    IonRadioGroup,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTextarea,
    IonTitle,
    IonToggle,
    IonToolbar,
  ],
})
export class InspectionFormPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroy = inject(DestroyRef);
  private readonly service = inject(InspectionsService);
  private readonly camera = inject(InspectionCameraService);
  private readonly auth = inject(AuthService);
  private readonly nav = inject(NavController);
  private readonly loaders = inject(LoadingController);
  private readonly toasts = inject(ToastController);

  readonly today = todayInGuatemala();
  readonly tipos = signal<TipoInspeccion[]>([]);
  readonly catalogLoading = signal(false);
  readonly catalogError = signal(false);
  readonly saving = signal(false);
  readonly capturing = signal(false);
  readonly form = this.fb.nonNullable.group(
    {
      sitio: ['', [Validators.required, minTrimmedLength(5), Validators.maxLength(60)]],
      tipoId: ['', Validators.required],
      fechaInspeccion: [this.today, [Validators.required, notFuture]],
      estado: this.fb.nonNullable.control<EstadoInspeccion | ''>('', Validators.required),
      severidad: this.fb.nonNullable.control<Severidad | ''>(''),
      observaciones: ['', Validators.maxLength(2000)],
      requiereSeguimiento: false,
      fechaSeguimiento: '',
      fotografias: this.fb.nonNullable.control<string[]>([], photoCount(1)),
    },
    { validators: followUpAfterInspection },
  );
  readonly fields = this.form.controls;
  readonly photos = toSignal(this.fields.fotografias.valueChanges, { initialValue: this.fields.fotografias.value });

  ngOnInit(): void {
    this.fields.estado.valueChanges.pipe(takeUntilDestroyed(this.destroy)).subscribe((state) => {
      const nonConforming = state === 'no_conforme';
      this.fields.severidad.setValidators(nonConforming ? Validators.required : null);
      this.fields.observaciones.setValidators(
        nonConforming
          ? [Validators.required, minTrimmedLength(20), Validators.maxLength(2000)]
          : Validators.maxLength(2000),
      );
      if (!nonConforming) this.fields.severidad.reset('');
      this.fields.severidad.updateValueAndValidity({ emitEvent: false });
      this.fields.observaciones.updateValueAndValidity({ emitEvent: false });
      this.validatePhotoCount();
    });

    this.fields.severidad.valueChanges
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe(() => this.validatePhotoCount());

    this.fields.requiereSeguimiento.valueChanges.pipe(takeUntilDestroyed(this.destroy)).subscribe((enabled) => {
      this.fields.fechaSeguimiento.setValidators(enabled ? Validators.required : null);
      if (!enabled) this.fields.fechaSeguimiento.reset('');
      this.fields.fechaSeguimiento.updateValueAndValidity({ emitEvent: false });
    });

    void this.loadCatalog();
  }

  touched(control: AbstractControl): boolean {
    return control.touched || control.dirty;
  }

  get minimumPhotos(): number {
    return this.fields.estado.value === 'no_conforme' && this.fields.severidad.value === 'critica' ? 2 : 1;
  }

  private validatePhotoCount(): void {
    this.fields.fotografias.setValidators(photoCount(this.minimumPhotos));
    this.fields.fotografias.updateValueAndValidity({ emitEvent: false });
  }

  async loadCatalog(): Promise<void> {
    if (this.catalogLoading()) return;
    this.catalogLoading.set(true);
    this.catalogError.set(false);
    try {
      this.tipos.set(await this.service.tipos());
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        await this.expiredSession();
        return;
      }
      this.catalogError.set(true);
      await this.notify('No se pudieron cargar los tipos de inspección.', 'danger');
    } finally {
      this.catalogLoading.set(false);
    }
  }

  async takePhoto(): Promise<void> {
    if (this.capturing() || this.photos().length >= 3) return;
    this.capturing.set(true);
    try {
      const photo = await this.camera.capture();
      if (photo) {
        this.fields.fotografias.markAsDirty();
        this.fields.fotografias.setValue([...this.fields.fotografias.value, photo]);
      }
    } catch (error) {
      await this.notify(error instanceof Error ? error.message : 'No se pudo capturar la foto.', 'danger');
    } finally {
      this.capturing.set(false);
    }
  }

  removePhoto(index: number): void {
    this.fields.fotografias.markAsDirty();
    this.fields.fotografias.setValue(this.fields.fotografias.value.filter((_photo, current) => current !== index));
  }

  async save(): Promise<void> {
    const values = this.form.getRawValue();
    if (this.form.invalid || !values.estado || this.saving() || this.capturing() || !this.tipos().length) return;

    this.saving.set(true);
    try {
      const loader = await this.loaders.create({ message: 'Guardando inspección…' });
      await loader.present();
      const created = await this.service
        .crear({
          ...values,
          sitio: values.sitio.trim(),
          estado: values.estado,
          fechaInspeccion: dateOnly(values.fechaInspeccion),
          fechaSeguimiento: values.requiereSeguimiento ? dateOnly(values.fechaSeguimiento) : null,
          severidad: values.estado === 'no_conforme' ? values.severidad || null : null,
          observaciones: values.observaciones.trim(),
        })
        .finally(() => loader.dismiss());
      await this.nav.navigateRoot('/home', { replaceUrl: true });
      await this.notify('Inspección guardada · ' + created.codigo, 'success');
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        await this.expiredSession();
        return;
      }
      const message = error instanceof HttpErrorResponse && error.error?.mensaje;
      await this.notify(
        typeof message === 'string' ? message : 'No se pudo guardar la inspección. Inténtalo de nuevo.',
        'danger',
      );
    } finally {
      this.saving.set(false);
    }
  }

  private async expiredSession(): Promise<void> {
    await this.auth.logout();
    await this.nav.navigateRoot('/login', { replaceUrl: true });
    await this.notify('Tu sesión venció. Ingresa de nuevo.', 'danger');
  }

  private async notify(message: string, color: 'success' | 'danger'): Promise<void> {
    const toast = await this.toasts.create({ message, color, duration: 3500 });
    await toast.present();
  }
}
