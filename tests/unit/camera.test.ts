import { describe, expect, it } from 'vitest';
import { NETWORK, findStation } from '../../src/data/metro';
import {
  MAX_ZOOM,
  cameraFor,
  centerOf,
  clampView,
  easeInOutCubic,
  frame,
  geometryFactor,
  lerpView,
  limitsFor,
  overviewView,
  pan,
  scaleOf,
  screenToWorld,
  viewAt,
  zoomAt,
  type Insets,
  type Size,
} from '../../src/scripts/metro/camera';

const DESKTOP: Size = { w: 1440, h: 836 };
const MOBILE: Size = { w: 390, h: 320 };
const LEFT: Insets = { l: 348, r: 0, t: 0, b: 0 };
const BOTH: Insets = { l: 348, r: 448, t: 0, b: 0 };

describe('transformaciones', () => {
  it('viewAt centra el punto en el área libre', () => {
    const v = viewAt(700, 470, 2, DESKTOP, LEFT);
    expect(scaleOf(v, DESKTOP)).toBeCloseTo(2);
    const [cx, cy] = centerOf(v, DESKTOP, LEFT);
    expect(cx).toBeCloseTo(700);
    expect(cy).toBeCloseTo(470);
    // El centro del área libre está a la derecha del panel.
    const [wx] = screenToWorld(v, DESKTOP, 348 + (1440 - 348) / 2, 418);
    expect(wx).toBeCloseTo(700);
  });

  it('frame muestra los límites completos', () => {
    const b = { x: 100, y: 100, w: 400, h: 200 };
    const v = frame(b, DESKTOP, LEFT, { x: 20, y: 20 });
    const [x0, y0] = screenToWorld(v, DESKTOP, LEFT.l, 0);
    const [x1, y1] = screenToWorld(v, DESKTOP, DESKTOP.w, DESKTOP.h);
    expect(x0).toBeLessThanOrEqual(b.x);
    expect(y0).toBeLessThanOrEqual(b.y);
    expect(x1).toBeGreaterThanOrEqual(b.x + b.w);
    expect(y1).toBeGreaterThanOrEqual(b.y + b.h);
  });

  it('zoomAt mantiene fijo el punto bajo el puntero', () => {
    const v = viewAt(700, 470, 1, DESKTOP);
    const before = screenToWorld(v, DESKTOP, 300, 200);
    const z = zoomAt(v, 1.7, 300, 200, DESKTOP);
    expect(scaleOf(z, DESKTOP)).toBeCloseTo(1.7);
    const after = screenToWorld(z, DESKTOP, 300, 200);
    expect(after[0]).toBeCloseTo(before[0]);
    expect(after[1]).toBeCloseTo(before[1]);
  });

  it('pan mueve el mundo con el puntero', () => {
    const v = viewAt(700, 470, 2, DESKTOP);
    const p = pan(v, 100, -40, DESKTOP);
    expect(p.x).toBeCloseTo(v.x - 50);
    expect(p.y).toBeCloseTo(v.y + 20);
    expect(p.w).toBe(v.w);
  });
});

describe('límites', () => {
  for (const [name, size, insets, mobile] of [
    ['escritorio', DESKTOP, LEFT, false],
    ['móvil', MOBILE, { l: 0, r: 0, t: 0, b: 0 }, true],
  ] as const) {
    it(`va del encuadre completo a 300% (${name})`, () => {
      const limits = limitsFor(NETWORK, size, insets, mobile);
      const overview = overviewView(NETWORK, size, insets, mobile);
      expect(limits.minScale).toBeCloseTo(scaleOf(overview, size));
      expect(limits.maxScale).toBeGreaterThanOrEqual(limits.minScale * MAX_ZOOM);

      const tooFar = zoomAt(overview, 0.2, size.w / 2, size.h / 2, size);
      expect(scaleOf(clampView(tooFar, size, limits, insets), size)).toBeCloseTo(limits.minScale);
      const tooClose = zoomAt(overview, 50, size.w / 2, size.h / 2, size);
      expect(scaleOf(clampView(tooClose, size, limits, insets), size)).toBeCloseTo(limits.maxScale);
    });
  }

  it('no deja que el centro se aleje de la red', () => {
    const limits = limitsFor(NETWORK, DESKTOP, LEFT, false);
    const lost = viewAt(-5000, 9000, 1, DESKTOP, LEFT);
    const [cx, cy] = centerOf(clampView(lost, DESKTOP, limits, LEFT), DESKTOP, LEFT);
    expect(cx).toBeCloseTo(limits.bounds.x);
    expect(cy).toBeCloseTo(limits.bounds.y + limits.bounds.h);
  });

  it('un encuadre válido no cambia al limitarlo', () => {
    const limits = limitsFor(NETWORK, DESKTOP, LEFT, false);
    const v = viewAt(700, 470, 1.2, DESKTOP, LEFT);
    const c = clampView(v, DESKTOP, limits, LEFT);
    expect(c.x).toBeCloseTo(v.x);
    expect(c.w).toBeCloseTo(v.w);
  });
});

describe('encuadre por ruta', () => {
  it('la portada muestra toda la red', () => {
    const v = cameraFor({}, NETWORK, DESKTOP, LEFT, false);
    for (const line of NETWORK.lines) {
      for (const [x, y] of line.path) {
        expect(x).toBeGreaterThanOrEqual(v.x);
        expect(x).toBeLessThanOrEqual(v.x + v.w);
        expect(y).toBeGreaterThanOrEqual(v.y);
        expect(y).toBeLessThanOrEqual(v.y + v.h);
      }
    }
  });

  it('una línea se ve completa y más cerca que la portada', () => {
    for (const line of NETWORK.lines) {
      const v = cameraFor({ lineId: line.id }, NETWORK, DESKTOP, LEFT, false);
      const home = cameraFor({}, NETWORK, DESKTOP, LEFT, false);
      expect(scaleOf(v, DESKTOP)).toBeGreaterThanOrEqual(scaleOf(home, DESKTOP) - 1e-9);
      const [x0] = screenToWorld(v, DESKTOP, LEFT.l, 0);
      for (const [x, y] of line.path) {
        expect(x).toBeGreaterThanOrEqual(x0 - 1e-6);
        expect(x).toBeLessThanOrEqual(v.x + v.w + 1e-6);
        expect(y).toBeGreaterThanOrEqual(v.y - 1e-6);
        expect(y).toBeLessThanOrEqual(v.y + v.h + 1e-6);
      }
    }
  });

  it('una estación queda centrada entre los paneles', () => {
    const { station } = findStation('correo');
    const v = cameraFor({ lineId: 'L5', stationId: 'correo' }, NETWORK, DESKTOP, BOTH, false);
    const [cx, cy] = centerOf(v, DESKTOP, BOTH);
    expect(cx).toBeCloseTo(station.x);
    expect(cy).toBeCloseTo(station.y);
    expect(scaleOf(v, DESKTOP)).toBeCloseTo(1.6);
  });

  it('en móvil la estación usa su propia escala', () => {
    const v = cameraFor({ stationId: 'destacados' }, NETWORK, MOBILE, { l: 0, r: 0, t: 0, b: 0 }, true);
    expect(scaleOf(v, MOBILE)).toBeCloseTo(1.5);
  });

  it('rechaza focos desconocidos', () => {
    expect(() => cameraFor({ stationId: 'nada' }, NETWORK, DESKTOP, LEFT, false)).toThrow();
    expect(() => cameraFor({ lineId: 'L0' }, NETWORK, DESKTOP, LEFT, false)).toThrow();
  });
});

describe('interpolación', () => {
  it('lerpView va de un encuadre a otro', () => {
    const a = { x: 0, y: 0, w: 100, h: 50 };
    const b = { x: 100, y: 40, w: 200, h: 100 };
    expect(lerpView(a, b, 0)).toEqual(a);
    expect(lerpView(a, b, 1)).toEqual(b);
    expect(lerpView(a, b, 0.5)).toEqual({ x: 50, y: 20, w: 150, h: 75 });
  });

  it('easeInOutCubic es monótona y va de 0 a 1', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5);
    let prev = 0;
    for (let t = 0.05; t <= 1; t += 0.05) {
      expect(easeInOutCubic(t)).toBeGreaterThanOrEqual(prev);
      prev = easeInOutCubic(t);
    }
  });

  it('geometryFactor acota el tamaño en pantalla', () => {
    for (const s of [0.2, 0.4, 0.8, 1, 2, 3]) {
      const onScreen = s * geometryFactor(s);
      expect(onScreen).toBeGreaterThanOrEqual(0.55 - 1e-9);
      expect(onScreen).toBeLessThanOrEqual(1.4 + 1e-9);
    }
    expect(geometryFactor(1)).toBe(1);
  });
});
