import type { ContextResult, JobProgress } from './types';

let progress: JobProgress = { phase: 'idle' };
let lastResult: ContextResult | null = null;
let abortController: AbortController | null = null;

export function getProgress(): JobProgress {
  return { ...progress };
}

export function getLastResult(): ContextResult | null {
  return lastResult;
}

export function setProgress(p: JobProgress): void {
  progress = p;
}

export function setLastResult(r: ContextResult | null): void {
  lastResult = r;
}

export function beginJob(): AbortController {
  abortController?.abort();
  abortController = new AbortController();
  progress = { phase: 'transcript' };
  lastResult = null;
  return abortController;
}

export function cancelJob(): void {
  abortController?.abort();
  abortController = null;
  progress = { phase: 'idle' };
}

export function jobSignal(): AbortSignal | undefined {
  return abortController?.signal;
}
