import { Injectable } from '@angular/core';
import { Camera, EncodingType } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';

const maxPhotoBytes = 1024 * 1024;
const cameraPermissionMessage = 'El permiso de cámara está denegado. Actívalo en los ajustes de InspectaApp.';

@Injectable({ providedIn: 'root' })
export class InspectionCameraService {
  async capture(): Promise<string | null> {
    if (!Capacitor.isNativePlatform()) {
      throw new Error('Abre InspectaApp en el dispositivo Android para tomar una foto.');
    }

    let { camera } = await Camera.checkPermissions();
    if (camera === 'prompt' || camera === 'prompt-with-rationale') {
      ({ camera } = await Camera.requestPermissions({ permissions: ['camera'] }));
    }
    if (camera !== 'granted') {
      throw new Error(cameraPermissionMessage);
    }

    let webPath: string | undefined;
    try {
      ({ webPath } = await Camera.takePhoto({
        quality: 70,
        targetWidth: 1280,
        targetHeight: 1280,
        encodingType: EncodingType.JPEG,
        saveToGallery: false,
      }));
    } catch (error) {
      const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
      if (code === 'OS-PLUG-CAMR-0006') return null;
      if (code === 'OS-PLUG-CAMR-0003') throw new Error(cameraPermissionMessage, { cause: error });
      throw new Error('No se pudo abrir la cámara. Inténtalo de nuevo.', { cause: error });
    }

    if (!webPath) throw new Error('No se pudo leer la fotografía.');
    const response = await fetch(webPath);
    if (!response.ok) throw new Error('No se pudo leer la fotografía.');

    const captured = await response.blob();
    const photo = captured.size > maxPhotoBytes ? await this.compress(captured) : captured;

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = typeof reader.result === 'string' ? reader.result.split(',')[1] : '';
        if (base64) resolve(base64);
        else reject(new Error('No se pudo procesar la fotografía.'));
      };
      reader.onerror = () => reject(new Error('No se pudo procesar la fotografía.'));
      reader.readAsDataURL(photo);
    });
  }

  private async compress(photo: Blob): Promise<Blob> {
    const bitmap = await createImageBitmap(photo).catch((error: unknown) => {
      throw new Error('No se pudo abrir la fotografía para reducirla.', { cause: error });
    });
    try {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (!context) throw new Error('No se pudo preparar la fotografía.');

      const originalSide = Math.max(bitmap.width, bitmap.height);
      for (const { side, quality } of [
        { side: 1280, quality: 0.72 },
        { side: 960, quality: 0.62 },
        { side: 640, quality: 0.52 },
      ]) {
        const scale = Math.min(1, side / originalSide);
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const compressed = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (result) => (result ? resolve(result) : reject(new Error('No se pudo generar la foto JPEG.'))),
            'image/jpeg',
            quality,
          );
        });
        if (compressed.size <= maxPhotoBytes) return compressed;
      }

      throw new Error('No se pudo reducir la fotografía a 1 MiB.');
    } finally {
      bitmap.close();
    }
  }
}
