import { describe, expect, it } from 'vitest';
import { NETWORK } from '../../src/data/metro';
import { pathLength, poseAt, project, type Pt } from '../../src/scripts/metro/geometry';
import { DRAG_THRESHOLD, KEY_PAN, STEP_ZOOM, exceedsThreshold, keyAction, pinchFactor, wheelFactor } from '../../src/scripts/metro/panzoom';
import { CAR_GAP, CAR_LENGTH, TRAIN_PHASES, TRAIN_SPEED, carPoses, trainCars, trainDistance } from '../../src/scripts/metro/trains';

describe('panzoom', () => {
  it('un movimiento de hasta 5 px sigue siendo un clic', () => {
    expect(DRAG_THRESHOLD).toBe(5);
    expect(exceedsThreshold(3, 4)).toBe(false);
    expect(exceedsThreshold(5, 0)).toBe(false);
    expect(exceedsThreshold(4, 4)).toBe(true);
    expect(exceedsThreshold(-6, 0)).toBe(true);
  });

  it('las flechas desplazan el mapa', () => {
    expect(keyAction('ArrowLeft')).toEqual({ type: 'pan', dx: KEY_PAN, dy: 0 });
    expect(keyAction('ArrowRight')).toEqual({ type: 'pan', dx: -KEY_PAN, dy: 0 });
    expect(keyAction('ArrowUp')).toEqual({ type: 'pan', dx: 0, dy: KEY_PAN });
    expect(keyAction('ArrowDown')).toEqual({ type: 'pan', dx: 0, dy: -KEY_PAN });
  });

  it('+, - y 0 controlan el zoom', () => {
    expect(keyAction('+')).toEqual({ type: 'zoom', factor: STEP_ZOOM });
    expect(keyAction('=')).toEqual({ type: 'zoom', factor: STEP_ZOOM });
    expect(keyAction('-')).toEqual({ type: 'zoom', factor: 1 / STEP_ZOOM });
    expect(keyAction('0')).toEqual({ type: 'fit' });
  });

  it('las demás teclas no se interceptan', () => {
    for (const key of ['Tab', 'Enter', ' ', 'a', 'Escape']) expect(keyAction(key)).toBeNull();
  });

  it('la rueda acerca hacia arriba y aleja hacia abajo, con saltos acotados', () => {
    expect(wheelFactor(-100)).toBeGreaterThan(1);
    expect(wheelFactor(100)).toBeLessThan(1);
    expect(wheelFactor(0)).toBe(1);
    expect(wheelFactor(-10_000)).toBeCloseTo(wheelFactor(-120));
    expect(wheelFactor(-3, 1)).toBeCloseTo(wheelFactor(-48));
    expect(wheelFactor(100) * wheelFactor(-100)).toBeCloseTo(1);
  });

  it('el pellizco escala con la distancia entre dedos', () => {
    expect(pinchFactor(100, 150)).toBeCloseTo(1.5);
    expect(pinchFactor(200, 100)).toBeCloseTo(0.5);
    expect(pinchFactor(0, 100)).toBe(1);
  });
});

describe('geometría', () => {
  const path: Pt[] = [[0, 0], [100, 0], [100, 50]];

  it('mide y recorre el trazado', () => {
    expect(pathLength(path)).toBe(150);
    expect(poseAt(path, 50)).toEqual({ x: 50, y: 0, angle: 0 });
    expect(poseAt(path, 125)).toEqual({ x: 100, y: 25, angle: 90 });
    expect(poseAt(path, -10)).toMatchObject({ x: 0, y: 0 });
    expect(poseAt(path, 999)).toMatchObject({ x: 100, y: 50 });
  });

  it('proyecta puntos sobre el trazado', () => {
    expect(project(path, [40, 3])).toEqual({ along: 40, offset: 3 });
    expect(project(path, [100, 30]).along).toBe(130);
  });
});

describe('trenes', () => {
  it('recorren la línea de ida y vuelta sin pisar los extremos', () => {
    for (const line of NETWORK.lines) {
      const length = pathLength(line.path);
      const margin = CAR_LENGTH + CAR_GAP + 8;
      for (let t = 0; t < 200; t += 0.7) {
        for (const phase of TRAIN_PHASES) {
          const d = trainDistance(t, length, phase);
          expect(d).toBeGreaterThanOrEqual(margin - 1e-9);
          expect(d).toBeLessThanOrEqual(length - margin + 1e-9);
        }
      }
    }
  });

  it('avanzan a velocidad constante y regresan con el periodo esperado', () => {
    const length = 500;
    const run = length - 2 * (CAR_LENGTH + CAR_GAP + 8);
    const d0 = trainDistance(0, length, 0);
    expect(trainDistance(1, length, 0) - d0).toBeCloseTo(TRAIN_SPEED);
    const period = (2 * run) / TRAIN_SPEED;
    expect(trainDistance(period, length, 0)).toBeCloseTo(d0);
    expect(trainDistance(period / 2, length, 0)).toBeCloseTo(length - (CAR_LENGTH + CAR_GAP + 8));
  });

  it('los dos trenes de una línea van desfasados', () => {
    const line = NETWORK.lines[2]!;
    const length = pathLength(line.path);
    const [a, b] = TRAIN_PHASES.map((p) => trainDistance(0, length, p));
    expect(Math.abs(a! - b!)).toBeGreaterThan(CAR_LENGTH * 2);
  });

  it('los vagones quedan sobre el trazado y separados', () => {
    for (const line of NETWORK.lines) {
      for (const t of [0, 3.3, 17, 42]) {
        for (const phase of TRAIN_PHASES) {
          const [c1, c2] = trainCars(line.path, t, phase);
          expect(project(line.path, [c1.x, c1.y]).offset).toBeLessThan(1e-6);
          expect(project(line.path, [c2.x, c2.y]).offset).toBeLessThan(1e-6);
          // En una curva la distancia en línea recta es menor que la del trazado, pero nunca se solapan.
          expect(Math.hypot(c1.x - c2.x, c1.y - c2.y)).toBeGreaterThan(CAR_LENGTH * 0.6);
        }
      }
    }
  });

  it('carPoses sigue la orientación del tramo', () => {
    const [a, b] = carPoses([[0, 0], [0, 100]], 50);
    expect(a.angle).toBe(90);
    expect(b.y - a.y).toBeCloseTo(CAR_LENGTH + CAR_GAP);
  });
});
