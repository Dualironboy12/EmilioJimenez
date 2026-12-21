/** Un movimiento mayor a este umbral entre presionar y soltar es un arrastre, no un clic. */
export const DRAG_THRESHOLD = 5;
export const KEY_PAN = 80;
export const STEP_ZOOM = 1.5;

export type MapAction =
  | { type: 'pan'; dx: number; dy: number }
  | { type: 'zoom'; factor: number }
  | { type: 'fit' };

export const exceedsThreshold = (dx: number, dy: number) => Math.hypot(dx, dy) > DRAG_THRESHOLD;

/** Acción de teclado con el mapa enfocado; `null` si la tecla no controla el mapa. */
export function keyAction(key: string): MapAction | null {
  switch (key) {
    case 'ArrowLeft':
      return { type: 'pan', dx: KEY_PAN, dy: 0 };
    case 'ArrowRight':
      return { type: 'pan', dx: -KEY_PAN, dy: 0 };
    case 'ArrowUp':
      return { type: 'pan', dx: 0, dy: KEY_PAN };
    case 'ArrowDown':
      return { type: 'pan', dx: 0, dy: -KEY_PAN };
    case '+':
    case '=':
      return { type: 'zoom', factor: STEP_ZOOM };
    case '-':
    case '_':
      return { type: 'zoom', factor: 1 / STEP_ZOOM };
    case '0':
      return { type: 'fit' };
    default:
      return null;
  }
}

/** Factor de zoom de un evento de rueda; acotado para que un trackpad no dé saltos. */
export function wheelFactor(deltaY: number, deltaMode = 0): number {
  const px = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 400 : deltaY;
  return Math.exp(-Math.max(-120, Math.min(120, px)) * 0.002);
}

/** Exceso máximo, en escala logarítmica, que permite el efecto liga (≈ ±20%). */
export const RUBBER_LIMIT = 0.18;
/** Pausa sin eventos de rueda que da por terminado el gesto. */
export const WHEEL_IDLE_MS = 160;
export const SETTLE_MS = 280;

/**
 * Escala mostrada para una escala pedida `raw`: igual dentro de los límites; fuera de ellos cede
 * cada vez menos y nunca pasa de `RUBBER_LIMIT`, como una liga que se tensa.
 */
export function rubberScale(raw: number, min: number, max: number): number {
  if (raw > max) {
    const e = Math.log(raw / max);
    return max * Math.exp((RUBBER_LIMIT * e) / (RUBBER_LIMIT + e));
  }
  if (raw < min) {
    const e = Math.log(min / raw);
    return min / Math.exp((RUBBER_LIMIT * e) / (RUBBER_LIMIT + e));
  }
  return raw;
}

export function pinchFactor(prevDistance: number, distance: number): number {
  return prevDistance > 0 ? distance / prevDistance : 1;
}
