import fs from 'fs/promises';
import path from 'path';
import { env } from '../config/env.js';

class PythonService {
  constructor() {
    this.baseUrl = env.PYTHON_SERVICE_URL;
    this.timeout = env.PYTHON_SERVICE_TIMEOUT;
  }

  async checkHealth() {
    try {
      const response = await fetch(`${this.baseUrl}/health`, {
        method: 'GET',
        timeout: 5000,
      });
      return await response.json();
    } catch (error) {
      return { status: 'unhealthy', error: error.message };
    }
  }

  async _readImageBlob(imagePathOrUrl) {
    if (typeof imagePathOrUrl === 'string' && imagePathOrUrl.startsWith('data:')) {
      const match = imagePathOrUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        throw new Error('Invalid data URL for image');
      }
      const mimeType = match[1] || 'image/jpeg';
      const buffer = Buffer.from(match[2], 'base64');
      const ext = mimeType.split('/')[1] || 'jpg';
      return {
        blob: new Blob([buffer], { type: mimeType }),
        filename: `image.${ext}`,
      };
    }

    if (/^https?:\/\//i.test(imagePathOrUrl)) {
      const imageResponse = await fetch(imagePathOrUrl);
      if (!imageResponse.ok) {
        throw new Error(`Failed to fetch image: ${imageResponse.status}`);
      }
      return {
        blob: await imageResponse.blob(),
        filename: 'image.jpg',
      };
    }

    const buffer = await fs.readFile(imagePathOrUrl);
    return {
      blob: new Blob([buffer]),
      filename: path.basename(imagePathOrUrl) || 'image.jpg',
    };
  }

  async _readImageBase64(imagePathOrUrl) {
    if (typeof imagePathOrUrl === 'string' && imagePathOrUrl.startsWith('data:')) {
      return imagePathOrUrl;
    }
    if (/^https?:\/\//i.test(imagePathOrUrl)) {
      const imageResponse = await fetch(imagePathOrUrl);
      if (!imageResponse.ok) {
        throw new Error(`Failed to fetch image: ${imageResponse.status}`);
      }
      const arrBuf = await imageResponse.arrayBuffer();
      return Buffer.from(arrBuf).toString('base64');
    }
    const buffer = await fs.readFile(imagePathOrUrl);
    return buffer.toString('base64');
  }

  async detectBoundary(imagePathOrUrl, options = {}) {
    const { promptType = 'auto', points, labels, box } = options;

    try {
      const imageBase64 = await this._readImageBase64(imagePathOrUrl);
      const response = await fetch(`${this.baseUrl}/sam/detect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_base64: imageBase64,
          prompt_type: promptType,
          points,
          labels,
          box,
        }),
        signal: AbortSignal.timeout(this.timeout),
      });

      const text = await response.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(`HTTP ${response.status}: ${text.slice(0, 200)}`);
      }
      if (!response.ok || data?.success === false) {
        const rawErr = data?.error ?? data?.detail ?? `HTTP ${response.status}`;
        const errMsg = typeof rawErr === 'string' ? rawErr : rawErr?.message || JSON.stringify(rawErr);
        return { success: false, error: errMsg, boundaries: [] };
      }
      return data;
    } catch (error) {
      const detail = error.cause?.code || error.cause?.message || error.message;
      console.error('Python service error:', detail, error);
      return { success: false, error: `Python SAM service error: ${detail}`, boundaries: [] };
    }
  }

  async detectBoundaryMulti(imageUrls, options = {}) {
    try {
      const formData = new FormData();

      for (const url of imageUrls) {
        const { blob, filename } = await this._readImageBlob(url);
        formData.append('files', blob, filename);
      }

      formData.append('prompt_type', options.promptType || 'auto');
      if (options.points) formData.append('points', JSON.stringify(options.points));
      if (options.labels) formData.append('labels', JSON.stringify(options.labels));
      if (options.box) formData.append('box', JSON.stringify(options.box));

      const response = await fetch(`${this.baseUrl}/detect-boundary/multi-image`, {
        method: 'POST',
        body: formData,
        signal: AbortSignal.timeout(this.timeout * imageUrls.length),
      });

      return await response.json();
    } catch (error) {
      console.error('Python service multi-image error:', error);
      return { success: false, error: error.message, results: [] };
    }
  }
}

export const pythonService = new PythonService();