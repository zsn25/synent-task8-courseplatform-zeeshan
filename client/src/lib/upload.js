// Direct, signed upload from the browser to Cloudinary, with progress.
import { api } from './api.js';

const MAX_MB = { video: 100, image: 10 };

/**
 * @param {File} file
 * @param {'video'|'image'} resourceType
 * @param {(percent: number) => void} onProgress
 * @returns {Promise<{ url: string, publicId: string, durationSec: number }>}
 */
export async function uploadToCloudinary(file, resourceType, onProgress = () => {}) {
  if (!file.type.startsWith(`${resourceType}/`)) throw new Error(`Please choose a ${resourceType} file.`);
  if (file.size > MAX_MB[resourceType] * 1024 * 1024) throw new Error(`File is too large — the limit is ${MAX_MB[resourceType]} MB.`);

  const { data: sig } = await api.post('/admin/uploads/sign', { resourceType });

  const form = new FormData();
  form.append('file', file);
  form.append('api_key', sig.apiKey);
  form.append('timestamp', sig.timestamp);
  form.append('signature', sig.signature);
  form.append('folder', sig.folder);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${sig.cloudName}/${resourceType}/upload`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let body = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* ignore */
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({ url: body.secure_url, publicId: body.public_id, durationSec: Math.round(body.duration ?? 0) });
      } else {
        reject(new Error(body?.error?.message ?? 'Upload failed. Please try again.'));
      }
    };
    xhr.onerror = () => reject(new Error('Upload failed — check your connection.'));
    xhr.send(form);
  });
}
