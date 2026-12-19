import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NETWORK, findStation } from '../../src/data/metro';
import { LANGS, isLang, type Lang } from '../../src/i18n/langs';
import { UI } from '../../src/i18n/ui';
import {
  alternateFor,
  entryUrl,
  homeUrl,
  lineUrl,
  routeTable,
  stationUrl,
  urlFor,
  validateSite,
  type ContentRef,
  type EntryRef,
} from '../../src/lib/routes';

const CONTENT = join(import.meta.dirname, '../../src/content');

function frontmatter(file: string): Record<string, string> {
  const text = readFileSync(file, 'utf8');
  const block = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '';
  const out: Record<string, string> = {};
  for (const line of block.split('\n')) {
    const m = /^(\w+):\s*['"]?(.*?)['"]?\s*$/.exec(line);
    if (m) out[m[1]!] = m[2]!;
  }
  return out;
}

function collection(name: string): Record<string, string>[] {
  return LANGS.flatMap((lang) =>
    readdirSync(join(CONTENT, name, lang))
      .filter((f) => f.endsWith('.md'))
      .map((f) => frontmatter(join(CONTENT, name, lang, f))),
  );
}

const asLang = (v: string | undefined): Lang => {
  if (!v || !isLang(v)) throw new Error(`Idioma inválido: ${v}`);
  return v;
};

const content = {
  lines: collection('lines').map((d): ContentRef => ({ id: d['lineId']!, lang: asLang(d['lang']) })),
  stations: collection('stations').map((d): ContentRef => ({ id: d['stationId']!, lang: asLang(d['lang']) })),
  entries: collection('entries').map(
    (d): EntryRef => ({ key: d['key']!, lang: asLang(d['lang']), slug: d['slug']!, stationId: d['stationId']! }),
  ),
};

describe('URL', () => {
  it('construye rutas localizadas con barra final', () => {
    expect(homeUrl('es')).toBe('/es/');
    expect(lineUrl('en', 'L2')).toBe('/en/education/');
    expect(stationUrl('es', 'certificaciones')).toBe('/es/educacion/certificaciones/');
    expect(stationUrl('en', 'certificaciones')).toBe('/en/education/certifications/');
    expect(entryUrl('en', { slug: 'project-alpha', stationId: 'destacados' })).toBe('/en/projects/featured/project-alpha/');
  });
});

describe('tabla de rutas', () => {
  const table = routeTable(NETWORK, content.entries);

  it('no tiene URL repetidas', () => {
    const urls = table.map((r) => r.url);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it('cubre portada, líneas y estaciones en ambos idiomas', () => {
    const stations = NETWORK.lines.reduce((n, l) => n + l.stations.length, 0);
    for (const lang of LANGS) {
      const own = table.filter((r) => r.lang === lang && r.route.type !== 'entry');
      expect(own).toHaveLength(1 + NETWORK.lines.length + stations);
    }
  });

  it('todas las URL empiezan por su idioma y usan slugs válidos', () => {
    for (const { url, lang } of table) {
      expect(url).toMatch(new RegExp(`^/${lang}/([a-z0-9-]+/)*$`));
    }
  });

  it('cada página tiene su equivalente en el otro idioma', () => {
    for (const { route, lang } of table) {
      for (const other of LANGS) {
        const alt = alternateFor(route, other, content.entries);
        expect(alt.href.startsWith(`/${other}/`)).toBe(true);
        if (other === lang) expect(alt.translated).toBe(true);
      }
    }
  });
});

describe('contenido de muestra', () => {
  it('cubre toda la red en ES y EN sin colisiones', () => {
    expect(validateSite(NETWORK, content)).toEqual([]);
  });

  it('cada entrada existe en los dos idiomas', () => {
    const keys = new Set(content.entries.map((e) => e.key));
    for (const key of keys) {
      for (const lang of LANGS) expect(content.entries.some((e) => e.key === key && e.lang === lang), `${key} (${lang})`).toBe(true);
    }
  });

  it('las seis líneas tienen contenido en ambos idiomas', () => {
    for (const lang of LANGS) {
      expect(content.lines.filter((l) => l.lang === lang).map((l) => l.id).sort()).toEqual(['L1', 'L2', 'L3', 'L4', 'L5', 'L6']);
    }
  });

  it('detecta fichas faltantes y referencias rotas', () => {
    const broken = {
      lines: content.lines.filter((l) => !(l.id === 'L3' && l.lang === 'en')),
      stations: [...content.stations, { id: 'fantasma', lang: 'es' as const }],
      entries: content.entries,
    };
    const errors = validateSite(NETWORK, broken);
    expect(errors).toContain('Falta la ficha de la línea L3 en en');
    expect(errors).toContain('Ficha de una estación inexistente: fantasma');
  });

  it('detecta URL que colisionan', () => {
    const dup = content.entries.find((e) => e.lang === 'es')!;
    const errors = validateSite(NETWORK, { ...content, entries: [...content.entries, { ...dup, key: 'otra' }] });
    expect(errors.some((e) => e.includes('colisiona'))).toBe(true);
  });
});

describe('equivalencia de idioma', () => {
  const entries: EntryRef[] = [
    { key: 'solo-es', lang: 'es', slug: 'solo-espanol', stationId: 'articulos' },
    { key: 'ambas', lang: 'es', slug: 'ambas-es', stationId: 'articulos' },
    { key: 'ambas', lang: 'en', slug: 'both-en', stationId: 'articulos' },
  ];

  it('conserva la página al cambiar de idioma', () => {
    expect(urlFor({ type: 'line', lineId: 'L5' }, 'en', entries)).toBe('/en/contact/');
    expect(urlFor({ type: 'station', lineId: 'L4', stationId: 'destacados' }, 'en', entries)).toBe('/en/projects/featured/');
    expect(alternateFor({ type: 'entry', lineId: 'L6', stationId: 'articulos', key: 'ambas' }, 'en', entries)).toEqual({
      href: '/en/blog/articles/both-en/',
      translated: true,
    });
  });

  it('una entrada sin traducción lleva a su estación', () => {
    expect(urlFor({ type: 'entry', lineId: 'L6', stationId: 'articulos', key: 'solo-es' }, 'en', entries)).toBeNull();
    expect(alternateFor({ type: 'entry', lineId: 'L6', stationId: 'articulos', key: 'solo-es' }, 'en', entries)).toEqual({
      href: '/en/blog/articles/',
      translated: false,
    });
  });

  it('los textos de interfaz existen en ambos idiomas', () => {
    const keys = (lang: Lang) => Object.keys(UI[lang]).sort();
    expect(keys('en')).toEqual(keys('es'));
    for (const lang of LANGS) {
      for (const [k, v] of Object.entries(UI[lang])) {
        if (typeof v === 'string') expect(v.trim(), `${lang}.${k}`).not.toBe('');
      }
    }
    expect(UI.es.stationLabel('Educación', 'Cursos', 4, 4)).toBe('Cursos, estación 4 de 4 de Educación');
    expect(findStation('cursos').line.name.en).toBe('Education');
  });
});
