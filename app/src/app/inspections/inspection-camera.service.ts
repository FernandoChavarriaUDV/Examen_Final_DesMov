import { Injectable } from '@angular/core';
import { Camera, EncodingType } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';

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

    const photo = await response.blob();
    if (photo.size > 1024 * 1024) {
      throw new Error('La foto supera 1 MiB. Intenta tomarla de nuevo.');
    }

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
}
