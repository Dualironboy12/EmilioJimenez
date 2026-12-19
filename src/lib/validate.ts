import type { Network } from '../data/metro';
import { LANGS } from '../i18n/langs';
import { project } from '../scripts/metro/geometry';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Revisa la red y devuelve la lista de problemas; una lista vacía significa que es válida. */
export function validateNetwork(network: Network): string[] {
  const errors: string[] = [];
  const lineIds = new Set<string>();
  const stationIds = new Set<string>();
  const lineSlugs = Object.fromEntries(LANGS.map((l) => [l, new Set<string>()]));
  const { central } = network;

  for (const line of network.lines) {
    if (lineIds.has(line.id)) errors.push(`Línea duplicada: ${line.id}`);
    lineIds.add(line.id);

    for (const lang of LANGS) {
      for (const field of ['name', 'desc', 'terminal', 'slug'] as const) {
        if (!line[field][lang]?.trim()) errors.push(`${line.id}: falta ${field} en ${lang}`);
      }
      const slug = line.slug[lang];
      if (slug && !SLUG.test(slug)) errors.push(`${line.id}: slug inválido «${slug}» (${lang})`);
      if (slug && lineSlugs[lang]!.has(slug)) errors.push(`${line.id}: la ruta /${lang}/${slug}/ colisiona con otra línea`);
      if (slug) lineSlugs[lang]!.add(slug);
    }

    const start = line.path[0];
    if (!start || start[0] !== central.x || start[1] !== central.y) {
      errors.push(`${line.id}: el trazado debe empezar en la Estación Central`);
    }
    const end = line.path[line.path.length - 1];
    if (!end || end[0] !== line.term.x || end[1] !== line.term.y) {
      errors.push(`${line.id}: el trazado debe terminar en su terminal`);
    }
    if (line.stations.length === 0) errors.push(`${line.id}: no tiene estaciones`);

    const stationSlugs = Object.fromEntries(LANGS.map((l) => [l, new Set<string>()]));
    let prevAlong = 0;
    for (const station of line.stations) {
      if (stationIds.has(station.id)) errors.push(`Estación duplicada: ${station.id}`);
      stationIds.add(station.id);
      for (const lang of LANGS) {
        if (!station.name[lang]?.trim()) errors.push(`${station.id}: falta el nombre en ${lang}`);
        const slug = station.slug[lang];
        if (!slug || !SLUG.test(slug)) errors.push(`${station.id}: slug inválido «${slug ?? ''}» (${lang})`);
        else if (stationSlugs[lang]!.has(slug)) errors.push(`${station.id}: la ruta colisiona dentro de ${line.id} (${lang})`);
        else stationSlugs[lang]!.add(slug);
      }
      const { along, offset } = project(line.path, [station.x, station.y]);
      if (offset > 1) errors.push(`${station.id}: no está sobre el trazado de ${line.id}`);
      if (along <= prevAlong) errors.push(`${station.id}: está fuera de orden en ${line.id}`);
      prevAlong = along;
    }
  }
  return errors;
}

export function assertValidNetwork(network: Network): void {
  const errors = validateNetwork(network);
  if (errors.length) throw new Error(`La red del metro no es válida:\n- ${errors.join('\n- ')}`);
}
