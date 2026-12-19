import { pathLength, poseAt, type Pose, type Pt } from './geometry';

export const CAR_LENGTH = 17;
export const CAR_GAP = 3;
/** Unidades del mapa por segundo. */
export const TRAIN_SPEED = 38;
/** Fases de los dos trenes de cada línea, desfasados entre sí. */
export const TRAIN_PHASES = [0.08, 0.58] as const;

/**
 * Distancia recorrida por un tren de ida y vuelta entre la Central y la terminal.
 * Se deja un margen en los extremos para que los vagones no se monten en la Central ni en la terminal.
 */
export function trainDistance(t: number, length: number, phase: number, speed = TRAIN_SPEED): number {
  const margin = CAR_LENGTH + CAR_GAP + 8;
  const run = Math.max(0, length - 2 * margin);
  if (run === 0) return length / 2;
  const period = (2 * run) / speed;
  const u = (((t / period + phase) % 1) + 1) % 1;
  return margin + (u < 0.5 ? u * 2 : (1 - u) * 2) * run;
}

/** Posición de los dos vagones, uno a cada lado del centro del tren, siguiendo las curvas del trazado. */
export function carPoses(path: readonly Pt[], d: number): [Pose, Pose] {
  const off = (CAR_LENGTH + CAR_GAP) / 2;
  return [poseAt(path, d - off), poseAt(path, d + off)];
}

export function trainCars(path: readonly Pt[], t: number, phase: number): [Pose, Pose] {
  return carPoses(path, trainDistance(t, pathLength(path), phase));
}
