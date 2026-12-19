export const THEME_KEY = 'metro:theme';
export const TRAINS_KEY = 'metro:trains';
export const HINT_KEY = 'metro:hint-seen';
export const TRAINS_EVENT = 'metro:trains-change';

export function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Sin almacenamiento (modo privado): la preferencia dura solo esta visita. */
  }
}

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Los trenes empiezan en pausa con movimiento reducido, salvo que la persona los haya reanudado antes. */
export function trainsPaused(): boolean {
  const stored = read(TRAINS_KEY);
  if (stored === 'paused') return true;
  if (stored === 'running') return false;
  return prefersReducedMotion();
}

export function setTrainsPaused(paused: boolean): void {
  write(TRAINS_KEY, paused ? 'paused' : 'running');
  document.dispatchEvent(new CustomEvent(TRAINS_EVENT, { detail: { paused } }));
}
