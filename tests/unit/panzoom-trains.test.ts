import { describe, expect, it } from 'vitest';
import { NETWORK } from '../../src/data/metro';
import { pathLength, poseAt, project, type Pt } from '../../src/scripts/metro/geometry';
import {
  DRAG_THRESHOLD,
  KEY_PAN,
  RUBBER_LIMIT,
  STEP_ZOOM,
  exceedsThreshold,
  keyAction,
  pinchFactor,
  rubberScale,
  wheelFactor,
} from '../../src/scripts/metro/panzoom';
import {
  CAR_GAP,
  CAR_LENGTH,
  DWELL_S,
  END_MARGIN,
  LANE_OFFSET,
  LEG_SLOWDOWN,
  TRAIN_PHASES,
  TRAIN_SPEED,
  carPoses,
  reachEnds,
  scheduleFor,
  trainCars,
  trainDistance,
  trainState,
} from '../../src/scripts/metro/trains';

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

describe('efecto liga', () => {
  const [min, max] = [0.6, 2.4];

  it('no cambia la escala dentro de los límites', () => {
    for (const s of [min, 1, 1.7, max]) expect(rubberScale(s, min, max)).toBeCloseTo(s);
  });

  it('cede cada vez menos y nunca pasa del tope', () => {
    let prev = max;
    let prevGain = Infinity;
    for (let raw = max * 1.05; raw < max * 20; raw *= 1.05) {
      const shown = rubberScale(raw, min, max);
      expect(shown).toBeGreaterThan(prev);
      expect(shown).toBeLessThan(max * Math.exp(RUBBER_LIMIT));
      expect(shown - prev).toBeLessThan(prevGain + 1e-12);
      prevGain = shown - prev;
      prev = shown;
    }
  });

  it('se comporta igual al alejar más allá del mínimo', () => {
    const below = rubberScale(min / 2, min, max);
    expect(below).toBeLessThan(min);
    expect(below).toBeGreaterThan(min / Math.exp(RUBBER_LIMIT));
    expect(rubberScale(min / 1.1, min, max)).toBeGreaterThan(rubberScale(min / 1.5, min, max));
  });
});

describe('trenes', () => {
  const schedules = NETWORK.lines.map((line) => ({ line, schedule: scheduleFor(line) }));

  it('recorren la línea de ida y vuelta sin pisar los extremos', () => {
    for (const { line, schedule } of schedules) {
      const length = pathLength(line.path);
      for (let t = 0; t < 200; t += 0.7) {
        for (const phase of TRAIN_PHASES) {
          const d = trainDistance(t, schedule, phase);
          expect(d).toBeGreaterThanOrEqual(END_MARGIN - 1e-9);
          expect(d).toBeLessThanOrEqual(length - END_MARGIN + 1e-9);
        }
      }
    }
  });

  it('paran en la Central, en cada estación y en la terminal', () => {
    for (const { line, schedule } of schedules) {
      const length = pathLength(line.path);
      expect(schedule.stops[0]).toBeCloseTo(END_MARGIN);
      expect(schedule.stops.at(-1)).toBeCloseTo(length - END_MARGIN);
      for (const s of line.stations) {
        const along = project(line.path, [s.x, s.y]).along;
        expect(schedule.stops.some((d) => Math.abs(d - along) < 1e-6)).toBe(true);
      }
      // Ida y vuelta: cada parada intermedia aparece dos veces, cada extremo una.
      const arrivals = schedule.legs.map((l) => l.to);
      expect(arrivals).toHaveLength(2 * (schedule.stops.length - 1));
    }
  });

  it('se detienen entre 1 y 5 segundos en cada parada', () => {
    expect(DWELL_S).toBeGreaterThan(1);
    expect(DWELL_S).toBeLessThan(5);
    const { schedule } = schedules[0]!;
    for (const leg of schedule.legs) {
      const arrive = leg.t0 + leg.travel;
      for (const dt of [0.01, DWELL_S / 2, DWELL_S - 0.01]) {
        expect(trainDistance(arrive + dt, schedule, 0)).toBeCloseTo(leg.to);
      }
      // A mitad de tramo el tren sí está en movimiento.
      const mid = trainDistance(leg.t0 + leg.travel / 2, schedule, 0);
      expect(mid).toBeCloseTo((leg.from + leg.to) / 2);
    }
  });

  it('se mueven sin saltos y repiten el recorrido con su periodo', () => {
    const { schedule } = schedules[2]!;
    // Velocidad pico de easeInOutSine: π/2 veces la velocidad media del tramo.
    const maxStep = ((TRAIN_SPEED / LEG_SLOWDOWN) * Math.PI) / 2 / 50;
    let prev = trainDistance(0, schedule, 0);
    for (let t = 0.02; t < schedule.period; t += 0.02) {
      const d = trainDistance(t, schedule, 0);
      expect(Math.abs(d - prev)).toBeLessThan(maxStep * 1.05);
      prev = d;
    }
    for (const t of [0, 3.3, 17]) {
      expect(trainDistance(t + schedule.period, schedule, 0)).toBeCloseTo(trainDistance(t, schedule, 0));
    }
    const travel = schedule.legs.reduce((sum, l) => sum + l.travel, 0);
    expect(schedule.period).toBeCloseTo(travel + schedule.legs.length * DWELL_S);
  });

  it('los cuatro trenes de una línea van desfasados', () => {
    expect(TRAIN_PHASES).toHaveLength(4);
    const { schedule } = schedules[2]!;
    const ds = TRAIN_PHASES.map((p) => trainDistance(0, schedule, p));
    for (let i = 0; i < ds.length; i++) {
      for (let j = i + 1; j < ds.length; j++) expect(Math.abs(ds[i]! - ds[j]!)).toBeGreaterThan(CAR_LENGTH * 2);
    }
  });

  it('con zoom llegan igual de pegados a la Central y a la terminal, sin mover las paradas intermedias', () => {
    for (const { line, schedule } of schedules) {
      const g = 0.5;
      expect(reachEnds(schedule.stops[0]!, schedule, g)).toBeCloseTo(END_MARGIN * g);
      expect(reachEnds(schedule.stops.at(-1)!, schedule, g)).toBeCloseTo(schedule.length - END_MARGIN * g);
      for (const d of schedule.stops.slice(1, -1)) expect(reachEnds(d, schedule, g)).toBeCloseTo(d);
      expect(reachEnds(schedule.stops[0]!, schedule, 1)).toBeCloseTo(END_MARGIN);
      expect(pathLength(line.path)).toBeCloseTo(schedule.length);
    }
  });

  it('cada sentido va en su carril y el desvío ocurre al salir de cada extremo, un vagón tras otro', () => {
    const { line, schedule } = schedules[0]!;
    const out = schedule.legs[0]!;
    const back = schedule.legs.find((l) => l.to < l.from)!;
    // En plena marcha (después del desvío) cada sentido va en su carril.
    expect(trainState(out.t0 + out.travel * 0.85, schedule, 0).side).toBeCloseTo(1);
    expect(trainState(back.t0 + back.travel * 0.85, schedule, 0).side).toBeCloseTo(-1);

    // Durante la parada en la terminal, el tren no se desliza de lado.
    const turn = schedule.legs[schedule.legs.indexOf(back) - 1]!;
    const arrive = turn.t0 + turn.travel;
    for (let dt = 0; dt < DWELL_S - 0.05; dt += 0.25) {
      expect(trainState(arrive + dt, schedule, 0).side).toBe(1);
    }

    // Al salir de la terminal, el vagón delantero entra al desvío antes que el trasero y sin saltos.
    let [prevA, prevB] = trainCars(line, back.t0, 0, schedule, 1);
    let sawStagger = false;
    for (let dt = 0.05; dt <= back.travel; dt += 0.05) {
      const [a, b] = trainCars(line, back.t0 + dt, 0, schedule, 1);
      expect(Math.hypot(a.x - prevA.x, a.y - prevA.y)).toBeLessThan(6);
      expect(Math.hypot(b.x - prevB.x, b.y - prevB.y)).toBeLessThan(6);
      // En L1 (vertical hacia arriba), el carril se ve en x; el vagón delantero (b) cambia antes que el trasero (a).
      if (Math.abs(a.x - b.x) > 0.5) sawStagger = true;
      prevA = a;
      prevB = b;
    }
    expect(sawStagger).toBe(true);
    expect(trainState(back.t0 + back.travel - 0.01, schedule, 0).side).toBeCloseTo(-1, 2);
  });

  it('dos trenes en sentidos opuestos en el mismo punto no se enciman', () => {
    const path: Pt[] = [[0, 0], [100, 0]];
    for (const g of [1, 0.5]) {
      const [a] = carPoses(path, 50, g, 1);
      const [b] = carPoses(path, 50, g, -1);
      // Vagones de 6 de alto a tamaño 1: separados al menos su alto, escalado igual que el dibujo.
      expect(Math.abs(a.y - b.y)).toBeCloseTo(2 * LANE_OFFSET * g);
      expect(2 * LANE_OFFSET).toBeGreaterThanOrEqual(6);
    }
  });

  it('los vagones quedan sobre el trazado y separados', () => {
    for (const line of NETWORK.lines) {
      for (const t of [0, 3.3, 17, 42]) {
        for (const phase of TRAIN_PHASES) {
          const [c1, c2] = trainCars(line, t, phase);
          // Cada sentido va a un lado del eje, a no más que el carril.
          expect(project(line.path, [c1.x, c1.y]).offset).toBeLessThanOrEqual(LANE_OFFSET + 1e-6);
          expect(project(line.path, [c2.x, c2.y]).offset).toBeLessThanOrEqual(LANE_OFFSET + 1e-6);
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

  it('la separación de los vagones escala igual que su tamaño (--g)', () => {
    const [a, b] = carPoses([[0, 0], [0, 100]], 50, 0.5);
    expect(b.y - a.y).toBeCloseTo((CAR_LENGTH + CAR_GAP) * 0.5);
  });
});
