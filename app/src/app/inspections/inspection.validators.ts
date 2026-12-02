import type { ValidatorFn } from '@angular/forms';

const localDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Guatemala',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function todayInGuatemala(): string {
  return localDate.format(new Date());
}

export function dateOnly(value: string): string {
  return value.split('T')[0];
}

export const notFuture: ValidatorFn = (control) => {
  const value = dateOnly(control.value || '');
  return value && value > todayInGuatemala() ? { futureDate: true } : null;
};

export const followUpAfterInspection: ValidatorFn = (form) => {
  const inspection = dateOnly(form.get('fechaInspeccion')?.value || '');
  const followUp = dateOnly(form.get('fechaSeguimiento')?.value || '');
  return form.get('requiereSeguimiento')?.value && inspection && followUp && followUp <= inspection
    ? { followUpOrder: true }
    : null;
};

export function minTrimmedLength(minimum: number): ValidatorFn {
  return (control) =>
    (typeof control.value === 'string' ? control.value.trim().length : 0) < minimum ? { minlength: true } : null;
}

export function photoCount(minimum: number): ValidatorFn {
  return (control) => {
    const length = control.value.length;
    return length < minimum || length > 3 ? { photoCount: true } : null;
  };
}
