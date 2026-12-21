import { describe, expect, it } from 'vitest';
import { NETWORK, findStation } from '../../src/data/metro';
import {
  LEGIBLE_SCALE,
  MAX_ZOOM,
  NO_INSETS,
  cameraFor,
  centerOf,
  clampCenter,
  clampView,
  limitFactor,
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
import { legibleScale, terminalLabel } from '../../src/scripts/metro/labels';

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
    it(`va de la vista general a 300% (${name})`, () => {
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

  it('el zoom out nunca baja de la escala legible', () => {
    const legible = legibleScale(NETWORK, LEGIBLE_SCALE);
    expect(legible).toBeGreaterThanOrEqual(LEGIBLE_SCALE);
    for (const [size, insets, mobile] of [
      [DESKTOP, LEFT, false],
      [{ w: 1024, h: 640 }, LEFT, false],
      [MOBILE, NO_INSETS, true],
    ] as const) {
      expect(limitsFor(NETWORK, size, insets, mobile).minScale).toBeGreaterThanOrEqual(legible - 1e-9);
    }
    // En un escritorio amplio la red completa ya es legible y el límite es el encuadre completo.
    const overview = overviewView(NETWORK, DESKTOP, LEFT, false);
    expect(scaleOf(overview, DESKTOP)).toBeGreaterThan(legible);
    expect(limitsFor(NETWORK, DESKTOP, LEFT, false).minScale).toBeCloseTo(scaleOf(overview, DESKTOP));
    expect(limitsFor(NETWORK, MOBILE, NO_INSETS, true).minScale).toBeCloseTo(legible);
  });

  it('la vista general de escritorio no corta los rótulos de las terminales', () => {
    const v = overviewView(NETWORK, DESKTOP, LEFT, false);
    const s = scaleOf(v, DESKTOP);
    for (const lang of ['es', 'en'] as const) {
      for (const l of NETWORK.lines) {
        const t = terminalLabel(l.term.side, l.name[lang], l.terminal[lang]);
        const px = (l.term.x - v.x) * s;
        const py = (l.term.y - v.y) * s;
        expect(px + t.x).toBeGreaterThanOrEqual(LEFT.l);
        expect(px + t.x + t.w).toBeLessThanOrEqual(DESKTOP.w);
        expect(py + t.y).toBeGreaterThanOrEqual(0);
        expect(py + t.y + 36).toBeLessThanOrEqual(DESKTOP.h);
      }
    }
  });

  it('a la escala legible ningún rótulo se encima y un poco menos sí', () => {
    const legible = legibleScale(NETWORK, LEGIBLE_SCALE);
    // «Redes sociales» y «Ubicación» están a 120 unidades: son el par que fija el límite de esta red.
    expect(legible).toBeGreaterThan(LEGIBLE_SCALE);
    const crowded = { ...NETWORK, lines: NETWORK.lines.map((l) => ({ ...l })) };
    expect(legibleScale(crowded, legible + 0.05)).toBeCloseTo(legible + 0.05);
    expect(legibleScale(crowded, 0.1)).toBeCloseTo(legible);
  });

  it('limitFactor recorta el factor en los límites', () => {
    const limits = limitsFor(NETWORK, DESKTOP, LEFT, false);
    const s = limits.minScale * 1.2;
    expect(s * limitFactor(s, 0.1, limits)).toBeCloseTo(limits.minScale);
    expect(s * limitFactor(s, 100, limits)).toBeCloseTo(limits.maxScale);
    expect(limitFactor(s, 1.1, limits)).toBeCloseTo(1.1);
  });

  it('al topar con el límite el zoom no desplaza el mapa', () => {
    const limits = limitsFor(NETWORK, DESKTOP, LEFT, false);
    const at = viewAt(740, 470, limits.minScale, DESKTOP, LEFT);
    // Alejar con el puntero en una esquina: la escala ya es la mínima, así que nada debe moverse.
    const s = scaleOf(at, DESKTOP);
    const z = clampCenter(zoomAt(at, limitFactor(s, 0.5, limits), 1400, 60, DESKTOP), DESKTOP, limits, LEFT);
    expect(z.x).toBeCloseTo(at.x);
    expect(z.y).toBeCloseTo(at.y);
    expect(z.w).toBeCloseTo(at.w);
  });

  it('clampCenter acota el centro sin cambiar la escala', () => {
    const limits = limitsFor(NETWORK, DESKTOP, LEFT, false);
    const v = clampCenter(viewAt(-5000, 470, limits.minScale * 0.9, DESKTOP, LEFT), DESKTOP, limits, LEFT);
    expect(scaleOf(v, DESKTOP)).toBeCloseTo(limits.minScale * 0.9);
    expect(centerOf(v, DESKTOP, LEFT)[0]).toBeCloseTo(limits.bounds.x);
  });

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
