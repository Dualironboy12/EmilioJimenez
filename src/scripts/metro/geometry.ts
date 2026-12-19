export type Pt = readonly [number, number];

export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Pose {
  x: number;
  y: number;
  /** Ángulo en grados del tramo donde está el punto. */
  angle: number;
}

export function segmentLengths(path: readonly Pt[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    out.push(Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return out;
}

export function pathLength(path: readonly Pt[]): number {
  return segmentLengths(path).reduce((s, l) => s + l, 0);
}

/** Punto y orientación a una distancia `d` desde el inicio del trazado (se limita a [0, largo]). */
export function poseAt(path: readonly Pt[], d: number): Pose {
  const lens = segmentLengths(path);
  const total = lens.reduce((s, l) => s + l, 0);
  let rest = Math.min(Math.max(d, 0), total);
  for (let i = 0; i < lens.length; i++) {
    const len = lens[i]!;
    const a = path[i]!;
    const b = path[i + 1]!;
    if (rest <= len || i === lens.length - 1) {
      const t = len === 0 ? 0 : rest / len;
      return {
        x: a[0] + (b[0] - a[0]) * t,
        y: a[1] + (b[1] - a[1]) * t,
        angle: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI,
      };
    }
    rest -= len;
  }
  const p = path[0]!;
  return { x: p[0], y: p[1], angle: 0 };
}

/** Proyecta un punto sobre el trazado: distancia recorrida hasta la proyección y separación del trazado. */
export function project(path: readonly Pt[], p: Pt): { along: number; offset: number } {
  let best = { along: 0, offset: Infinity };
  let acc = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
    const qx = a[0] + dx * t;
    const qy = a[1] + dy * t;
    const offset = Math.hypot(p[0] - qx, p[1] - qy);
    if (offset < best.offset) best = { along: acc + Math.sqrt(len2) * t, offset };
    acc += Math.sqrt(len2);
  }
  return best;
}

export function boundsOf(points: readonly Pt[]): Bounds {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of points) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function pathD(path: readonly Pt[]): string {
  return path.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
}
