import { describe, expect, it } from 'vitest';
import { NETWORK, findStation, getLine, type Network } from '../../src/data/metro';
import { assertValidNetwork, validateNetwork } from '../../src/lib/validate';

const clone = (): Network => structuredClone(NETWORK);

describe('validateNetwork', () => {
  it('acepta la red real', () => {
    expect(validateNetwork(NETWORK)).toEqual([]);
    expect(() => assertValidNetwork(NETWORK)).not.toThrow();
  });

  it('tiene las seis líneas con al menos tres estaciones', () => {
    expect(NETWORK.lines.map((l) => l.id)).toEqual(['L1', 'L2', 'L3', 'L4', 'L5', 'L6']);
    for (const line of NETWORK.lines) expect(line.stations.length).toBeGreaterThanOrEqual(3);
  });

  it('detecta líneas y estaciones duplicadas', () => {
    const n = clone();
    n.lines[1]!.id = 'L1';
    n.lines[2]!.stations[0]!.id = 'quien-soy';
    const errors = validateNetwork(n);
    expect(errors).toContain('Línea duplicada: L1');
    expect(errors).toContain('Estación duplicada: quien-soy');
  });

  it('detecta textos faltantes en un idioma', () => {
    const n = clone();
    n.lines[0]!.name.en = '  ';
    n.lines[0]!.stations[0]!.name.es = '';
    const errors = validateNetwork(n);
    expect(errors).toContain('L1: falta name en en');
    expect(errors).toContain('quien-soy: falta el nombre en es');
  });

  it('detecta slugs inválidos y colisiones de rutas', () => {
    const n = clone();
    n.lines[0]!.slug.es = 'Sobre Mí';
    n.lines[2]!.slug.en = 'education';
    n.lines[0]!.stations[1]!.slug.en = 'who-am-i';
    const errors = validateNetwork(n);
    expect(errors.some((e) => e.startsWith('L1: slug inválido'))).toBe(true);
    expect(errors).toContain('L3: la ruta /en/education/ colisiona con otra línea');
    expect(errors).toContain('historia: la ruta colisiona dentro de L1 (en)');
  });

  it('exige que el trazado vaya de la Central a la terminal', () => {
    const n = clone();
    n.lines[0]!.path[0] = [0, 0];
    n.lines[1]!.term.x = 1;
    const errors = validateNetwork(n);
    expect(errors).toContain('L1: el trazado debe empezar en la Estación Central');
    expect(errors).toContain('L2: el trazado debe terminar en su terminal');
  });

  it('exige estaciones sobre el trazado y en orden', () => {
    const n = clone();
    n.lines[0]!.stations[0]!.x += 20;
    const swapped = n.lines[1]!.stations;
    [swapped[0], swapped[1]] = [swapped[1]!, swapped[0]!];
    const errors = validateNetwork(n);
    expect(errors).toContain('quien-soy: no está sobre el trazado de L1');
    expect(errors.some((e) => e.includes('fuera de orden en L2'))).toBe(true);
  });

  it('rechaza una línea sin estaciones', () => {
    const n = clone();
    n.lines[4]!.stations = [];
    expect(validateNetwork(n)).toContain('L5: no tiene estaciones');
    expect(() => assertValidNetwork(n)).toThrow(/no es válida/);
  });
});

describe('búsquedas', () => {
  it('encuentra líneas y estaciones', () => {
    expect(getLine('L4').slug).toEqual({ es: 'proyectos', en: 'projects' });
    const { line, station, index } = findStation('certificaciones');
    expect(line.id).toBe('L2');
    expect(station.slug.en).toBe('certifications');
    expect(index).toBe(2);
  });

  it('lanza un error con identificadores desconocidos', () => {
    expect(() => getLine('L9')).toThrow();
    expect(() => findStation('no-existe')).toThrow();
  });
});
