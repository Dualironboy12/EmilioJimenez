import { pathLength, poseAt, project, type Pose, type Pt } from './geometry';

export const CAR_LENGTH = 17;
export const CAR_GAP = 3;
/** Unidades del mapa por segundo (velocidad media de un tramo sin contar la parada). */
export const TRAIN_SPEED = 38;
/** Segundos detenido en cada parada: Central, estaciones y terminal. */
export const DWELL_S = 2;
/** Los tramos aceleran y frenan, así que duran más que a velocidad constante. */
export const LEG_SLOWDOWN = 1.25;
/** Fases de los dos trenes de cada línea, desfasados entre sí. */
export const TRAIN_PHASES = [0.08, 0.58] as const;
/** Margen en los extremos para que los vagones no se monten en la Central ni en la terminal. */
export const END_MARGIN = CAR_LENGTH + CAR_GAP + 8;

export interface Leg {
  /** Inicio del tramo dentro del periodo, en segundos. */
  t0: number;
  from: number;
  to: number;
  /** Segundos en movimiento; después el tren espera `DWELL_S` en `to`. */
  travel: number;
}

export interface Schedule {
  /** Distancias de las paradas a lo largo del trazado, de la Central a la terminal. */
  stops: number[];
  legs: Leg[];
  period: number;
}

interface RouteLine {
  path: readonly Pt[];
  stations: readonly { x: number; y: number }[];
}

const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

/** Horario de ida y vuelta con parada en la Central, en cada estación y en la terminal. */
export function scheduleFor(line: RouteLine, speed = TRAIN_SPEED, dwell = DWELL_S): Schedule {
  const length = pathLength(line.path);
  const lo = Math.min(END_MARGIN, length / 2);
  const hi = Math.max(length - END_MARGIN, length / 2);
  const stops = [lo, ...line.stations.map((s) => Math.min(hi, Math.max(lo, project(line.path, [s.x, s.y]).along))), hi]
    .sort((a, b) => a - b)
    .filter((d, i, all) => i === 0 || d - all[i - 1]! > 1);
  const route = [...stops, ...stops.slice(0, -1).reverse()];
  const legs: Leg[] = [];
  let t = 0;
  for (let i = 1; i < route.length; i++) {
    const from = route[i - 1]!;
    const to = route[i]!;
    const travel = (Math.abs(to - from) / speed) * LEG_SLOWDOWN;
    legs.push({ t0: t, from, to, travel });
    t += travel + dwell;
  }
  return { stops, legs, period: Math.max(t, dwell) };
}

/** Distancia del centro del tren a lo largo del trazado en el instante `t`. */
export function trainDistance(t: number, schedule: Schedule, phase: number): number {
  const { legs, period, stops } = schedule;
  if (legs.length === 0) return stops[0] ?? 0;
  const u = (((t + phase * period) % period) + period) % period;
  let leg = legs[0]!;
  for (const l of legs) {
    if (l.t0 > u) break;
    leg = l;
  }
  const local = u - leg.t0;
  if (local >= leg.travel) return leg.to;
  return leg.from + (leg.to - leg.from) * easeInOutSine(local / leg.travel);
}

/**
 * Posición de los dos vagones, uno a cada lado del centro del tren, siguiendo las curvas del trazado.
 * `g` es el factor con el que se dibujan los vagones (`--g`); la separación debe escalar igual.
 */
export function carPoses(path: readonly Pt[], d: number, g = 1): [Pose, Pose] {
  const off = ((CAR_LENGTH + CAR_GAP) / 2) * g;
  return [poseAt(path, d - off), poseAt(path, d + off)];
}

export function trainCars(line: RouteLine, t: number, phase: number, schedule = scheduleFor(line), g = 1): [Pose, Pose] {
  return carPoses(line.path, trainDistance(t, schedule, phase), g);
}
