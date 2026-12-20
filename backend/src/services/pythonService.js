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
      const payload = JSON.stringify({
        image_base64: imageBase64,
        prompt_type: promptType,
        points,
        labels,
        box,
      });

      // Use Gradio's native ZeroGPU API (/gradio_api/call/sam_detect on Gradio 5, fallback to /call/sam_detect on Gradio 4, or /sam/detect for local FastAPI)
      let callBase = `${this.baseUrl}/gradio_api/call/sam_detect`;
      let initRes = await fetch(callBase, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: [payload] }),
        signal: AbortSignal.timeout(this.timeout),
      });

      if (initRes.status === 404) {
        callBase = `${this.baseUrl}/call/sam_detect`;
        initRes = await fetch(callBase, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: [payload] }),
          signal: AbortSignal.timeout(this.timeout),
        });
      }

      if (initRes.status === 404) {
        // Local FastAPI fallback (non-Gradio)
        const directRes = await fetch(`${this.baseUrl}/sam/detect`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          signal: AbortSignal.timeout(this.timeout),
        });
        const directText = await directRes.text();
        return JSON.parse(directText);
      }

      const initText = await initRes.text();
      let initData;
      try {
        initData = JSON.parse(initText);
      } catch {
        throw new Error(`HTTP ${initRes.status}: ${initText.slice(0, 200)}`);
      }
      if (!initRes.ok || !initData?.event_id) {
        throw new Error(initData?.error || initData?.detail || `HTTP ${initRes.status}`);
      }

      const streamRes = await fetch(`${callBase}/${initData.event_id}`, {
        method: 'GET',
        signal: AbortSignal.timeout(this.timeout),
      });
      const sseText = await streamRes.text();
      const lines = sseText.split(/\r?\n/);
      let currentEvent = '';
      for (const line of lines) {
        if (line.startsWith('event:')) {
          currentEvent = line.slice(6).trim();
        } else if (line.startsWith('data:') && currentEvent === 'complete') {
          const outer = JSON.parse(line.slice(5).trim());
          const resultStr = Array.isArray(outer) ? outer[0] : outer;
          const parsed = typeof resultStr === 'string' ? JSON.parse(resultStr) : resultStr;
          if (parsed?.success === false) {
            return { success: false, error: parsed.error || 'Boundary detection failed', boundaries: [] };
          }
          return parsed;
        } else if (line.startsWith('data:') && currentEvent === 'error') {
          throw new Error(line.slice(5).trim());
        }
      }
      throw new Error(`Unexpected Gradio SSE response: ${sseText.slice(0, 200)}`);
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