import type { Network, Side } from '../../data/metro';
import { LANGS } from '../../i18n/langs';

/** Ancho aproximado de un texto en px; sirve para alinear rótulos y para detectar choques entre ellos. */
export const textWidth = (s: string, size: number) => s.length * size * 0.56;

export const STATION_FONT = 12.5;

export function stationLabel(side: Side) {
  switch (side) {
    case 'r':
      return { x: 13, y: 4.5, anchor: 'start' };
    case 'l':
      return { x: -13, y: 4.5, anchor: 'end' };
    case 't':
      return { x: 0, y: -13, anchor: 'middle' };
    case 'b':
      return { x: 0, y: 22, anchor: 'middle' };
  }
}

export function terminalLabel(side: Side, name: string, sub: string) {
  const w = 36 + Math.max(textWidth(name, 13), textWidth(sub, 11));
  switch (side) {
    case 't':
      return { x: -w / 2, y: -52, w };
    case 'b':
      return { x: -w / 2, y: 16, w };
    case 'r':
      return { x: 16, y: -16, w };
    case 'l':
      return { x: -16 - w, y: -16, w };
  }
}

/** Caja de un rótulo: punto del mundo y rectángulo en px de pantalla relativo a ese punto. */
interface LabelBox {
  wx: number;
  wy: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

function labelBoxes(network: Network, lang: (typeof LANGS)[number]): LabelBox[] {
  const boxes: LabelBox[] = [];
  for (const l of network.lines) {
    for (const s of l.stations) {
      const lbl = stationLabel(s.side);
      const w = textWidth(s.name[lang], STATION_FONT);
      const x0 = lbl.anchor === 'start' ? lbl.x : lbl.anchor === 'end' ? lbl.x - w : lbl.x - w / 2;
      boxes.push({ wx: s.x, wy: s.y, x0, y0: lbl.y - STATION_FONT * 0.8, x1: x0 + w, y1: lbl.y + 3 });
    }
    const t = terminalLabel(l.term.side, l.name[lang], l.terminal[lang]);
    boxes.push({ wx: l.term.x, wy: l.term.y, x0: t.x, y0: t.y, x1: t.x + t.w, y1: t.y + 36 });
  }
  return boxes;
}

function overlaps(a: LabelBox, b: LabelBox, s: number): boolean {
  const dx = (b.wx - a.wx) * s;
  const dy = (b.wy - a.wy) * s;
  return a.x0 < b.x1 + dx && b.x0 + dx < a.x1 && a.y0 < b.y1 + dy && b.y0 + dy < a.y1;
}

const cache = new WeakMap<Network, Map<number, number>>();

/**
 * Escala mínima a la que ningún rótulo de estación o terminal se encima con otro, en ningún idioma.
 * Los rótulos miden lo mismo en pantalla a cualquier zoom, así que al alejar solo se acercan entre sí.
 */
export function legibleScale(network: Network, floor = 0.55): number {
  const byFloor = cache.get(network) ?? new Map<number, number>();
  cache.set(network, byFloor);
  const hit = byFloor.get(floor);
  if (hit !== undefined) return hit;
  const sets = LANGS.map((lang) => labelBoxes(network, lang));
  let s = floor;
  const clear = (scale: number) =>
    sets.every((boxes) => boxes.every((a, i) => boxes.every((b, j) => j <= i || !overlaps(a, b, scale))));
  while (s < 2 && !clear(s)) s += 0.01;
  const out = Number(s.toFixed(2));
  byFloor.set(floor, out);
  return out;
}
