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

  async detectBoundary(imagePathOrUrl, options = {}) {
    const { promptType = 'auto', points, labels, box } = options;

    try {
      const formData = new FormData();
      const { blob, filename } = await this._readImageBlob(imagePathOrUrl);
      formData.append('file', blob, filename);

      let endpoint = '/detect-boundary/auto';

      if (promptType === 'points' && points && labels) {
        endpoint = '/detect-boundary/points';
        formData.append('points', JSON.stringify(points));
        formData.append('labels', JSON.stringify(labels));
      } else if (promptType === 'box' && box) {
        endpoint = '/detect-boundary/box';
        formData.append('box', JSON.stringify(box));
      }

      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        method: 'POST',
        body: formData,
        signal: AbortSignal.timeout(this.timeout),
      });

      return await response.json();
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