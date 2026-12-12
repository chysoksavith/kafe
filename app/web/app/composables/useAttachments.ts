import type { ApiResponse } from '~/types/auth';
import type { Place } from '~/types/map';

export interface UploadedAttachment {
  id: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  createdAt: string;
}

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Manages place image uploads with progress, deletion, and reordering. */
export function useAttachments() {
  const api = useApi();
  const config = useRuntimeConfig();
  const token = useCookie<string | null>('kafe_token');

  /** Validates file size and MIME type client-side before uploading. */
  function validateImageFile(file: File): 'INVALID_TYPE' | 'FILE_TOO_LARGE' | null {
    if (file.type && !ALLOWED_IMAGE_MIME_TYPES.includes(file.type)) {
      return 'INVALID_TYPE';
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      return 'FILE_TOO_LARGE';
    }
    return null;
  }

  /** Uploads a single image file via XHR to report real upload progress. */
  function uploadImage(
    file: File,
    onProgress?: (percent: number) => void,
  ): Promise<UploadedAttachment> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const formData = new FormData();
      formData.append('file', file);

      xhr.open('POST', `${config.public.apiBase}/attachments`);
      if (token.value) {
        xhr.setRequestHeader('Authorization', `Bearer ${token.value}`);
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText) as
            | ApiResponse<UploadedAttachment>
            | { code?: string; message?: string };
          if (xhr.status >= 200 && xhr.status < 300 && 'data' in parsed) {
            resolve(parsed.data);
            return;
          }
          reject({ statusCode: xhr.status, data: parsed });
        } catch {
          reject({ statusCode: xhr.status, data: { message: 'Upload failed' } });
        }
      };

      xhr.onerror = () => {
        reject({ statusCode: 0, data: { message: 'Network error during upload' } });
      };

      xhr.send(formData);
    });
  }

  /** Deletes an uploaded attachment by ID. */
  async function deleteAttachment(id: string): Promise<void> {
    await api<ApiResponse<{ id: string; deleted: true }>>(`/attachments/${id}`, {
      method: 'DELETE',
    });
  }

  /** Reorders all attached images for a place (index 0 becomes cover). */
  async function reorderPlaceImages(placeId: string, attachmentIds: string[]): Promise<Place> {
    const res = await api<ApiResponse<Place>>(`/places/${placeId}/attachments/order`, {
      method: 'PATCH',
      body: { attachmentIds },
    });
    return res.data;
  }

  return {
    validateImageFile,
    uploadImage,
    deleteAttachment,
    reorderPlaceImages,
  };
}
