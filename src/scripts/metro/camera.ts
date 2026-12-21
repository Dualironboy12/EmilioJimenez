import type { Network } from '../../data/metro';
import { boundsOf, type Bounds, type Pt } from './geometry';
import { labelOverhang, legibleScale } from './labels';

/** Encuadre en coordenadas del mundo: es el `viewBox` del SVG. */
export interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Size {
  w: number;
  h: number;
}

/** Márgenes en píxeles ocupados por paneles encima del mapa. */
export interface Insets {
  l: number;
  r: number;
  t: number;
  b: number;
}

export interface Limits {
  minScale: number;
  maxScale: number;
  /** El centro del encuadre no puede salir de esta zona. */
  bounds: Bounds;
}

export interface Focus {
  lineId?: string | undefined;
  stationId?: string | undefined;
}

export const NO_INSETS: Insets = { l: 0, r: 0, t: 0, b: 0 };
export const MAX_ZOOM = 3;
/** Escala mínima absoluta; el zoom out máximo real sube hasta que ningún rótulo se encime (`legibleScale`). */
export const LEGIBLE_SCALE = 0.55;

export const scaleOf = (view: View, size: Size) => size.w / view.w;

function innerCenter(size: Size, insets: Insets): [number, number] {
  return [insets.l + (size.w - insets.l - insets.r) / 2, insets.t + (size.h - insets.t - insets.b) / 2];
}

/** Encuadre de escala `s` que coloca el punto (cx, cy) en el centro del área libre de paneles. */
export function viewAt(cx: number, cy: number, s: number, size: Size, insets: Insets = NO_INSETS): View {
  const [px, py] = innerCenter(size, insets);
  return { x: cx - px / s, y: cy - py / s, w: size.w / s, h: size.h / s };
}

/** Punto del mundo que está en el centro del área libre. */
export function centerOf(view: View, size: Size, insets: Insets = NO_INSETS): [number, number] {
  const s = scaleOf(view, size);
  const [px, py] = innerCenter(size, insets);
  return [view.x + px / s, view.y + py / s];
}

/** Encuadre que muestra `bounds` completo dentro del área libre, con `pad` píxeles de margen. */
export function frame(bounds: Bounds, size: Size, insets: Insets = NO_INSETS, pad: { x: number; y: number } = { x: 0, y: 0 }): View {
  const iw = Math.max(1, size.w - insets.l - insets.r - 2 * pad.x);
  const ih = Math.max(1, size.h - insets.t - insets.b - 2 * pad.y);
  const s = Math.min(iw / Math.max(bounds.w, 1), ih / Math.max(bounds.h, 1));
  return viewAt(bounds.x + bounds.w / 2, bounds.y + bounds.h / 2, s, size, insets);
}

export function screenToWorld(view: View, size: Size, px: number, py: number): [number, number] {
  const s = scaleOf(view, size);
  return [view.x + px / s, view.y + py / s];
}

/** Acerca o aleja por `factor` manteniendo fijo el punto de pantalla (px, py). */
export function zoomAt(view: View, factor: number, px: number, py: number, size: Size): View {
  const s = scaleOf(view, size);
  const [wx, wy] = screenToWorld(view, size, px, py);
  const s2 = s * factor;
  return { x: wx - px / s2, y: wy - py / s2, w: size.w / s2, h: size.h / s2 };
}

/** Desplaza el encuadre como si se arrastrara el mapa (dx, dy) píxeles. */
export function pan(view: View, dx: number, dy: number, size: Size): View {
  const s = scaleOf(view, size);
  return { ...view, x: view.x - dx / s, y: view.y - dy / s };
}

/** Aplica los límites de zoom (conservando el centro) y de desplazamiento. */
export function clampView(view: View, size: Size, limits: Limits, insets: Insets = NO_INSETS): View {
  const s = Math.min(limits.maxScale, Math.max(limits.minScale, scaleOf(view, size)));
  const [cx, cy] = centerOf(view, size, insets);
  const b = limits.bounds;
  return viewAt(Math.min(b.x + b.w, Math.max(b.x, cx)), Math.min(b.y + b.h, Math.max(b.y, cy)), s, size, insets);
}

/** Solo acota el desplazamiento; la escala queda como está (útil durante el efecto liga). */
export function clampCenter(view: View, size: Size, limits: Limits, insets: Insets = NO_INSETS): View {
  const s = scaleOf(view, size);
  const [cx, cy] = centerOf(view, size, insets);
  const b = limits.bounds;
  return viewAt(Math.min(b.x + b.w, Math.max(b.x, cx)), Math.min(b.y + b.h, Math.max(b.y, cy)), s, size, insets);
}

/** Factor de zoom que deja la escala `s * factor` dentro de los límites. */
export function limitFactor(s: number, factor: number, limits: Limits): number {
  return Math.min(limits.maxScale, Math.max(limits.minScale, s * factor)) / s;
}

export function lerpView(a: View, b: View, t: number): View {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t, h: a.h + (b.h - a.h) * t };
}

export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function networkPoints(network: Network): Pt[] {
  return [[network.central.x, network.central.y], ...network.lines.flatMap((l) => l.path)];
}

/**
 * Red completa con margen; si así las etiquetas quedarían ilegibles, se queda en la escala legible
 * centrada en la red y el resto se alcanza arrastrando.
 */
/** Como `frame`, pero deja espacio para los rótulos que sobresalen del trazado (las terminales de los bordes). */
function frameWithLabels(b: Bounds, network: Network, size: Size, insets: Insets, pad: { x: number; y: number }): View {
  let view = frame(b, size, insets, pad);
  // La holgura depende de la escala y la escala de la holgura; dos pasadas bastan para estabilizarla.
  for (let i = 0; i < 2; i++) {
    const o = labelOverhang(network, b, scaleOf(view, size));
    view = frame(b, size, { l: insets.l + o.l, r: insets.r + o.r, t: insets.t + o.t, b: insets.b + o.b }, pad);
  }
  return view;
}

export function overviewView(network: Network, size: Size, insets: Insets, mobile: boolean): View {
  const b = boundsOf(networkPoints(network));
  const view = frameWithLabels(b, network, size, insets, mobile ? { x: 16, y: 16 } : { x: 32, y: 24 });
  const legible = legibleScale(network, LEGIBLE_SCALE);
  if (scaleOf(view, size) >= legible) return view;
  return viewAt(b.x + b.w / 2, b.y + b.h / 2, legible, size, insets);
}

/** Encuadre automático de una ruta: red completa, una línea o el entorno de una estación. */
export function cameraFor(focus: Focus, network: Network, size: Size, insets: Insets, mobile: boolean): View {
  const limits = limitsFor(network, size, insets, mobile);
  let view: View;
  if (focus.stationId) {
    const station = network.lines.flatMap((l) => l.stations).find((s) => s.id === focus.stationId);
    if (!station) throw new Error(`Estación desconocida: ${focus.stationId}`);
    view = viewAt(station.x, station.y, mobile ? 1.5 : 1.6, size, insets);
  } else if (focus.lineId) {
    const line = network.lines.find((l) => l.id === focus.lineId);
    if (!line) throw new Error(`Línea desconocida: ${focus.lineId}`);
    const lineOnly = { ...network, lines: [line] };
    view = frameWithLabels(boundsOf(line.path), lineOnly, size, insets, mobile ? { x: 24, y: 24 } : { x: 64, y: 56 });
  } else {
    return overviewView(network, size, insets, mobile);
  }
  return clampView(view, size, limits, insets);
}

/** De la vista general (nunca por debajo de la escala legible) a 300%, sin que el centro se aleje de la red. */
export function limitsFor(network: Network, size: Size, insets: Insets, mobile: boolean): Limits {
  const minScale = scaleOf(overviewView(network, size, insets, mobile), size);
  const b = boundsOf(networkPoints(network));
  return {
    minScale,
    maxScale: Math.max(minScale * MAX_ZOOM, mobile ? 1.8 : 2.4),
    bounds: { x: b.x - 40, y: b.y - 40, w: b.w + 80, h: b.h + 80 },
  };
}

/** Factor para que los elementos del mapa tengan un tamaño en pantalla acotado sea cual sea el zoom. */
export function geometryFactor(scale: number): number {
  return Math.min(1.4, Math.max(0.55, scale)) / scale;
}
