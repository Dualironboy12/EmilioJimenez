import { getCollection, type CollectionEntry } from 'astro:content';
import type { Crumb } from '../components/Topbar.astro';
import { NETWORK, findStation, getLine } from '../data/metro';
import { LANGS, type Lang } from '../i18n/langs';
import { UI } from '../i18n/ui';
import { assertValidNetwork } from './validate';
import { alternateFor, homeUrl, lineUrl, stationUrl, validateSite, type EntryRef, type RouteKey } from './routes';

export interface Site {
  lines: CollectionEntry<'lines'>[];
  stations: CollectionEntry<'stations'>[];
  entries: CollectionEntry<'entries'>[];
  entryRefs: EntryRef[];
}

let cache: Promise<Site> | undefined;

/** Carga y valida una sola vez la red y el contenido; un error detiene la compilación. */
export function loadSite(): Promise<Site> {
  cache ??= (async () => {
    assertValidNetwork(NETWORK);
    const [lines, stations, entries] = await Promise.all([
      getCollection('lines'),
      getCollection('stations'),
      getCollection('entries'),
    ]);
    const entryRefs: EntryRef[] = entries.map((e) => ({
      key: e.data.key,
      lang: e.data.lang,
      slug: e.data.slug,
      stationId: e.data.stationId,
    }));
    const errors = validateSite(NETWORK, {
      lines: lines.map((l) => ({ id: l.data.lineId, lang: l.data.lang })),
      stations: stations.map((s) => ({ id: s.data.stationId, lang: s.data.lang })),
      entries: entryRefs,
    });
    if (errors.length) throw new Error(`El contenido no cubre la red:\n- ${errors.join('\n- ')}`);
    return { lines, stations, entries, entryRefs };
  })();
  return cache;
}

export function lineContent(site: Site, lineId: string, lang: Lang) {
  const entry = site.lines.find((l) => l.data.lineId === lineId && l.data.lang === lang);
  if (!entry) throw new Error(`Sin ficha para ${lineId} (${lang})`);
  return entry;
}

export function stationContent(site: Site, stationId: string, lang: Lang) {
  const entry = site.stations.find((s) => s.data.stationId === stationId && s.data.lang === lang);
  if (!entry) throw new Error(`Sin ficha para ${stationId} (${lang})`);
  return entry;
}

export function alternatesFor(site: Site, route: RouteKey): Record<Lang, { href: string; translated: boolean }> {
  return Object.fromEntries(LANGS.map((l) => [l, alternateFor(route, l, site.entryRefs)])) as Record<
    Lang,
    { href: string; translated: boolean }
  >;
}

/** Migas de pan de una ruta; la última es la página actual. */
export function crumbsFor(route: RouteKey, lang: Lang, current?: string): Crumb[] {
  const t = UI[lang];
  const crumbs: Crumb[] = [{ label: t.central, href: homeUrl(lang) }];
  if (route.type !== 'home') {
    const line = getLine(route.lineId);
    crumbs.push({ label: line.name[lang], href: lineUrl(lang, line.id) });
  }
  if (route.type === 'station' || route.type === 'entry') {
    const { station } = findStation(route.stationId);
    crumbs.push({ label: station.name[lang], href: stationUrl(lang, station.id) });
  }
  if (route.type === 'entry' && current) crumbs.push({ label: current });
  const last = crumbs.at(-1)!;
  delete last.href;
  return crumbs;
}

export function entriesFor(site: Site, stationId: string, lang: Lang) {
  return site.entries
    .filter((e) => e.data.stationId === stationId && e.data.lang === lang)
    .sort((a, b) => a.data.order - b.data.order);
}
