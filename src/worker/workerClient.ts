import type { Stroke } from '../canvas/types';
import type { EvaluatedLineResult, WorkerRequest, WorkerResponse } from './inference.worker';
import { processStrokes } from './inference.worker';

export class InferenceClient {
  private worker: Worker | null = null;
  private requestIdCounter = 0;
  private pendingCallbacks = new Map<number, (results: EvaluatedLineResult[]) => void>();

  constructor() {
    this.initWorker();
  }

  private initWorker() {
    if (typeof window !== 'undefined' && typeof Worker !== 'undefined') {
      try {
        this.worker = new Worker(new URL('./inference.worker.ts', import.meta.url), {
          type: 'module',
        });

        // Inform background worker of exact origin and base URL for asset resolution
        const base = import.meta.env.BASE_URL || '/';
        const fullBaseUrl = new URL(base, window.location.origin).href;
        this.worker.postMessage({
          type: 'INIT',
          baseUrl: fullBaseUrl,
        });

        this.worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
          const { requestId, lines } = e.data;
          const callback = this.pendingCallbacks.get(requestId);
          if (callback) {
            callback(lines);
            this.pendingCallbacks.delete(requestId);
          }
        };

        this.worker.onerror = err => {
          console.warn('Worker error, will use direct execution fallback:', err);
        };
      } catch (err) {
        console.warn('Could not spawn Web Worker, falling back to direct mode:', err);
        this.worker = null;
      }
    }
  }

  public recognize(strokes: Stroke[]): Promise<EvaluatedLineResult[]> {
    return new Promise(resolve => {
      const requestId = ++this.requestIdCounter;

      if (this.worker) {
        this.pendingCallbacks.set(requestId, resolve);
        const req: WorkerRequest = {
          type: 'RECOGNIZE',
          requestId,
          strokes,
        };
        this.worker.postMessage(req);
      } else {
        // Fallback for tests or environments without worker support
        processStrokes(strokes).then(results => resolve(results));
      }
    });
  }

  public destroy() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.pendingCallbacks.clear();
  }
}
