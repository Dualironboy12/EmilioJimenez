import { findStation, getLine, type Network } from '../data/metro';
import { LANGS, type Lang } from '../i18n/langs';

export type RouteKey =
  | { type: 'home' }
  | { type: 'line'; lineId: string }
  | { type: 'station'; lineId: string; stationId: string }
  | { type: 'entry'; lineId: string; stationId: string; key: string };

export interface EntryRef {
  key: string;
  lang: Lang;
  slug: string;
  stationId: string;
}

export interface ContentRef {
  lang: Lang;
  /** Identificador de línea o estación que describe la ficha. */
  id: string;
}

export const BASE = (import.meta.env?.BASE_URL ?? '/').replace(/\/$/, '');

export const homeUrl = (lang: Lang) => `${BASE}/${lang}/`;

export function lineUrl(lang: Lang, lineId: string, network?: Network): string {
  return `${BASE}/${lang}/${getLine(lineId, network).slug[lang]}/`;
}

export function stationUrl(lang: Lang, stationId: string, network?: Network): string {
  const { line, station } = findStation(stationId, network);
  return `${BASE}/${lang}/${line.slug[lang]}/${station.slug[lang]}/`;
}

export function entryUrl(lang: Lang, entry: Pick<EntryRef, 'slug' | 'stationId'>, network?: Network): string {
  return `${stationUrl(lang, entry.stationId, network)}${entry.slug}/`;
}

/** URL de una ruta en un idioma; `null` si esa entrada no existe en ese idioma. */
export function urlFor(route: RouteKey, lang: Lang, entries: readonly EntryRef[], network?: Network): string | null {
  switch (route.type) {
    case 'home':
      return homeUrl(lang);
    case 'line':
      return lineUrl(lang, route.lineId, network);
    case 'station':
      return stationUrl(lang, route.stationId, network);
    case 'entry': {
      const entry = entries.find((e) => e.key === route.key && e.lang === lang);
      return entry ? entryUrl(lang, entry, network) : null;
    }
  }
}

/** Destino del selector de idioma: la página equivalente o, si una entrada no está traducida, su estación. */
export function alternateFor(
  route: RouteKey,
  lang: Lang,
  entries: readonly EntryRef[],
  network?: Network,
): { href: string; translated: boolean } {
  const href = urlFor(route, lang, entries, network);
  if (href) return { href, translated: true };
  if (route.type !== 'entry') throw new Error('Solo las entradas pueden carecer de traducción');
  return { href: stationUrl(lang, route.stationId, network), translated: false };
}

/** Todas las URL del sitio con su ruta; útil para generar páginas y comprobar colisiones. */
export function routeTable(network: Network, entries: readonly EntryRef[]): { url: string; lang: Lang; route: RouteKey }[] {
  const out: { url: string; lang: Lang; route: RouteKey }[] = [];
  for (const lang of LANGS) {
    out.push({ url: homeUrl(lang), lang, route: { type: 'home' } });
    for (const line of network.lines) {
      out.push({ url: lineUrl(lang, line.id, network), lang, route: { type: 'line', lineId: line.id } });
      for (const station of line.stations) {
        out.push({
          url: stationUrl(lang, station.id, network),
          lang,
          route: { type: 'station', lineId: line.id, stationId: station.id },
        });
      }
    }
    for (const entry of entries.filter((e) => e.lang === lang)) {
      const { line } = findStation(entry.stationId, network);
      out.push({
        url: entryUrl(lang, entry, network),
        lang,
        route: { type: 'entry', lineId: line.id, stationId: entry.stationId, key: entry.key },
      });
    }
  }
  return out;
}

/** Revisa que el contenido cubra la red y que ninguna URL colisione. */
export function validateSite(
  network: Network,
  content: { lines: readonly ContentRef[]; stations: readonly ContentRef[]; entries: readonly EntryRef[] },
): string[] {
  const errors: string[] = [];
  const stationIds = new Set(network.lines.flatMap((l) => l.stations.map((s) => s.id)));
  for (const lang of LANGS) {
    for (const line of network.lines) {
      if (!content.lines.some((c) => c.id === line.id && c.lang === lang)) errors.push(`Falta la ficha de la línea ${line.id} en ${lang}`);
      for (const station of line.stations) {
        if (!content.stations.some((c) => c.id === station.id && c.lang === lang)) {
          errors.push(`Falta la ficha de la estación ${station.id} en ${lang}`);
        }
      }
    }
  }
  for (const c of content.stations) if (!stationIds.has(c.id)) errors.push(`Ficha de una estación inexistente: ${c.id}`);
  for (const e of content.entries) if (!stationIds.has(e.stationId)) errors.push(`La entrada ${e.key} apunta a una estación inexistente: ${e.stationId}`);
  if (errors.length) return errors;

  const seen = new Map<string, string>();
  for (const { url, route } of routeTable(network, content.entries)) {
    const label = JSON.stringify(route);
    const prev = seen.get(url);
    if (prev) errors.push(`La URL ${url} colisiona: ${prev} y ${label}`);
    else seen.set(url, label);
  }
  return errors;
}
