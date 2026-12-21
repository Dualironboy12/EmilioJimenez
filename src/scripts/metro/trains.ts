import { pathLength, poseAt, project, type Pose, type Pt } from './geometry';

export const CAR_LENGTH = 17;
export const CAR_GAP = 3;
/** Unidades del mapa por segundo (velocidad media de un tramo sin contar la parada). */
export const TRAIN_SPEED = 38;
/** Segundos detenido en cada parada: Central, estaciones y terminal. */
export const DWELL_S = 2;
/** Los tramos aceleran y frenan, así que duran más que a velocidad constante. */
export const LEG_SLOWDOWN = 1.25;
/** Fases de los cuatro trenes de cada línea, repartidos a lo largo del recorrido. */
export const TRAIN_PHASES = [0.06, 0.31, 0.56, 0.81] as const;
/** Margen en los extremos para que los vagones no se monten en la Central ni en la terminal (a tamaño 1). */
export const END_MARGIN = CAR_LENGTH + CAR_GAP + 8;
/** Desplazamiento lateral de cada sentido respecto al eje de la vía (a tamaño 1); cada sentido va de un lado. */
export const LANE_OFFSET = 3;
/** Longitud objetivo del desvío de cambio de vía al salir de un extremo (a tamaño 1). */
export const CROSSOVER_LENGTH = 24;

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
  /** Largo del trazado. */
  length: number;
}

export interface Crossover {
  /** Distancia sobre el trazado donde comienza el desvío (posición del primer vagón al salir). */
  start: number;
  /** Largo del desvío a lo largo del trazado. */
  length: number;
  /** Sentido del avance (+1 desde Central, -1 desde terminal). */
  dir: number;
  /** Carril de origen antes del desvío. */
  fromSide: number;
  /** Carril de destino después del desvío. */
  toSide: number;
}

export interface TrainState {
  /** Distancia del centro del tren a lo largo del trazado. */
  d: number;
  /** Carril del centro del tren: 1 de ida (hacia la terminal), -1 de vuelta; entre ambos durante un desvío. */
  side: number;
  /** Desvío activo si el tren acaba de salir de la Central o de la terminal. */
  crossover?: Crossover;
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
  return { stops, legs, period: Math.max(t, dwell), length };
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
 * El horario se calcula con el margen a tamaño 1; con zoom los vagones se dibujan más chicos (`g` < 1) y el tren
 * debe llegar igual de pegado a la Central y a la terminal. Solo se estiran el primer y el último tramo, así las
 * paradas en estaciones no se mueven.
 */
export function reachEnds(d: number, schedule: Schedule, g: number): number {
  const { stops, length } = schedule;
  const lo = stops[0] ?? 0;
  const hi = stops.at(-1) ?? length;
  const m = Math.min(END_MARGIN * g, length / 2);
  const first = stops[1] ?? hi;
  const last = stops.at(-2) ?? lo;
  if (d < first && first > lo) return m + ((d - lo) * (first - m)) / (first - lo);
  if (d > last && hi > last) return last + ((d - last) * (length - m - last)) / (hi - last);
  return d;
}

function sideAt(along: number, fallbackSide: number, crossover?: Crossover): { side: number; dSideDs: number } {
  if (!crossover) return { side: fallbackSide, dSideDs: 0 };
  const raw = ((along - crossover.start) * crossover.dir) / crossover.length;
  if (raw <= 0) return { side: crossover.fromSide, dSideDs: 0 };
  if (raw >= 1) return { side: crossover.toSide, dSideDs: 0 };
  const delta = crossover.toSide - crossover.fromSide;
  const side = crossover.fromSide + delta * easeInOutSine(raw);
  const dSideDs = (delta * (Math.PI / 2) * Math.sin(Math.PI * raw) * crossover.dir) / crossover.length;
  return { side, dSideDs };
}

/** Posición, carril y desvío del tren; en los extremos cambia de vía al salir, no durante la parada. */
export function trainState(t: number, schedule: Schedule, phase: number, g = 1): TrainState {
  const { legs, period } = schedule;
  if (legs.length === 0) return { d: reachEnds(schedule.stops[0] ?? 0, schedule, g), side: 1 };
  const u = (((t + phase * period) % period) + period) % period;
  let i = 0;
  for (let k = 0; k < legs.length; k++) {
    if (legs[k]!.t0 > u) break;
    i = k;
  }
  const leg = legs[i]!;
  const prev = legs[(i - 1 + legs.length) % legs.length]!;
  const dir = Math.sign(leg.to - leg.from) || 1;
  const prevDir = Math.sign(prev.to - prev.from) || 1;
  const local = u - leg.t0;

  if (local >= leg.travel) {
    return { d: reachEnds(leg.to, schedule, g), side: dir };
  }

  const d = reachEnds(leg.from + (leg.to - leg.from) * easeInOutSine(local / leg.travel), schedule, g);
  if (prevDir !== dir) {
    const off = ((CAR_LENGTH + CAR_GAP) / 2) * g;
    const fromD = reachEnds(leg.from, schedule, g);
    const toD = reachEnds(leg.to, schedule, g);
    const avail = Math.max(8 * g, Math.abs(toD - fromD) - 2 * off - 4 * g);
    const crossover: Crossover = {
      start: fromD + dir * off,
      length: Math.min(CROSSOVER_LENGTH * g, avail),
      dir,
      fromSide: prevDir,
      toSide: dir,
    };
    return { d, side: sideAt(d, dir, crossover).side, crossover };
  }
  return { d, side: dir };
}

/**
 * Posición de los dos vagones, uno a cada lado del centro del tren, siguiendo las curvas del trazado.
 * Si hay un desvío activo, cada vagón cambia de carril por separado al pasar por el tramo de cambio.
 * `g` es el factor con el que se dibujan los vagones (`--g`); la separación y el carril escalan igual.
 */
export function carPoses(path: readonly Pt[], d: number, g = 1, side = 0, crossover?: Crossover): [Pose, Pose] {
  const off = ((CAR_LENGTH + CAR_GAP) / 2) * g;
  const place = (along: number): Pose => {
    const p = poseAt(path, along);
    const { side: carSide, dSideDs } = sideAt(along, side, crossover);
    const lane = LANE_OFFSET * g * carSide;
    if (!lane && !dSideDs) return p;
    const a = (p.angle * Math.PI) / 180;
    const yaw = dSideDs ? (Math.atan2(LANE_OFFSET * g * dSideDs, 1) * 180) / Math.PI : 0;
    return {
      x: p.x - Math.sin(a) * lane,
      y: p.y + Math.cos(a) * lane,
      angle: p.angle + yaw,
    };
  };
  return [place(d - off), place(d + off)];
}

export function trainCars(line: RouteLine, t: number, phase: number, schedule = scheduleFor(line), g = 1): [Pose, Pose] {
  const { d, side, crossover } = trainState(t, schedule, phase, g);
  return carPoses(line.path, d, g, side, crossover);
}
