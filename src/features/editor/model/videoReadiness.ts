import type { UploadState, VideoAsset } from './types';

/** Why a backend operation cannot start yet, or null when it can. */
export function exportBlocker(video: VideoAsset | null, isTusEnabled: boolean, uploadState: UploadState): string | null {
  if (!video) return 'Carga un video para lanzar operaciones de backend.';
  if (isTusEnabled && !video.uploadId) {
    return uploadState === 'uploading'
      ? 'La subida aun esta en progreso. Espera a que llegue al 100% antes de exportar.'
      : 'No se obtuvo uploadId del archivo. Vuelve a subir el video para continuar.';
  }
  if (video.duration <= 0) return 'Esperando metadata del video. Intenta nuevamente en unos segundos.';
  return null;
}
