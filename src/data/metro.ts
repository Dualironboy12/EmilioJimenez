import type { Lang } from '../i18n/langs';

export type Side = 'l' | 'r' | 't' | 'b';
export type Point = readonly [number, number];
export type Localized = Record<Lang, string>;

export interface Station {
  id: string;
  x: number;
  y: number;
  side: Side;
  name: Localized;
  slug: Localized;
}

export interface Line {
  id: string;
  num: number;
  published: boolean;
  name: Localized;
  desc: Localized;
  terminal: Localized;
  slug: Localized;
  path: Point[];
  stations: Station[];
  term: { x: number; y: number; side: Side };
}

export interface Network {
  central: { x: number; y: number };
  lines: Line[];
}

const st = (id: string, x: number, y: number, side: Side, es: string, en: string, enSlug: string): Station => ({
  id,
  x,
  y,
  side,
  name: { es, en },
  slug: { es: id, en: enSlug },
});

export const NETWORK: Network = {
  central: { x: 700, y: 470 },
  lines: [
    {
      id: 'L1',
      num: 1,
      published: true,
      name: { es: 'Sobre mí', en: 'About me' },
      desc: { es: 'Historia, perfil y habilidades', en: 'Story, profile and skills' },
      terminal: { es: 'Terminal Perfil', en: 'Profile Terminal' },
      slug: { es: 'sobre-mi', en: 'about' },
      path: [[700, 470], [700, 115]],
      stations: [
        st('quien-soy', 700, 360, 'r', '¿Quién soy?', 'Who am I?', 'who-am-i'),
        st('historia', 700, 300, 'r', 'Mi historia', 'My story', 'story'),
        st('habilidades', 700, 240, 'r', 'Habilidades', 'Skills', 'skills'),
        st('intereses', 700, 180, 'r', 'Intereses', 'Interests', 'interests'),
      ],
      term: { x: 700, y: 115, side: 't' },
    },
    {
      id: 'L2',
      num: 2,
      published: false,
      name: { es: 'Educación', en: 'Education' },
      desc: { es: 'Universidad, cursos y certificados', en: 'University, courses and certificates' },
      terminal: { es: 'Terminal Académica', en: 'Academic Terminal' },
      slug: { es: 'educacion', en: 'education' },
      path: [[700, 470], [880, 290], [880, 115]],
      stations: [
        st('licenciatura', 770, 400, 'r', 'Licenciatura', 'Bachelor’s degree', 'degree'),
        st('diplomado', 825, 345, 'r', 'Diplomado', 'Diploma program', 'diploma'),
        st('certificaciones', 880, 290, 'r', 'Certificaciones', 'Certifications', 'certifications'),
        st('cursos', 880, 200, 'r', 'Cursos', 'Courses', 'courses'),
      ],
      term: { x: 880, y: 115, side: 't' },
    },
    {
      id: 'L3',
      num: 3,
      published: false,
      name: { es: 'Experiencia laboral', en: 'Work experience' },
      desc: { es: 'Trayectoria, puestos y logros', en: 'Career, roles and achievements' },
      terminal: { es: 'Terminal Trayectoria', en: 'Career Terminal' },
      slug: { es: 'experiencia', en: 'experience' },
      path: [[700, 470], [1210, 470]],
      stations: [
        st('practicas', 785, 470, 'b', 'Prácticas', 'Internships', 'internships'),
        st('puestos', 870, 470, 't', 'Puestos previos', 'Previous roles', 'previous-roles'),
        st('logros', 955, 470, 'b', 'Logros', 'Achievements', 'achievements'),
        st('empresas', 1040, 470, 't', 'Empresas', 'Companies', 'companies'),
        st('rol-actual', 1125, 470, 'b', 'Rol actual', 'Current role', 'current-role'),
      ],
      term: { x: 1210, y: 470, side: 'r' },
    },
    {
      id: 'L4',
      num: 4,
      published: false,
      name: { es: 'Proyectos', en: 'Projects' },
      desc: { es: 'Portafolio web, apps y diseño', en: 'Web portfolio, apps and design' },
      terminal: { es: 'Terminal Portafolio', en: 'Portfolio Terminal' },
      slug: { es: 'proyectos', en: 'projects' },
      path: [[700, 470], [860, 630], [860, 840]],
      stations: [
        st('destacados', 760, 530, 'r', 'Destacados', 'Featured', 'featured'),
        st('apps-web', 815, 585, 'r', 'Apps y web', 'Apps and web', 'apps-web'),
        st('codigo-abierto', 860, 670, 'r', 'Código abierto', 'Open source', 'open-source'),
        st('diseno', 860, 750, 'r', 'Diseño', 'Design', 'design'),
      ],
      term: { x: 860, y: 840, side: 'b' },
    },
    {
      id: 'L5',
      num: 5,
      published: false,
      name: { es: 'Contacto', en: 'Contact' },
      desc: { es: 'Correo, redes y ubicación', en: 'Email, social and location' },
      terminal: { es: 'Terminal Conexión', en: 'Connection Terminal' },
      slug: { es: 'contacto', en: 'contact' },
      path: [[700, 470], [560, 610], [290, 610]],
      stations: [
        st('correo', 635, 535, 'l', 'Correo', 'Email', 'email'),
        st('redes', 560, 610, 'b', 'Redes sociales', 'Social media', 'social'),
        st('ubicacion', 440, 610, 'b', 'Ubicación', 'Location', 'location'),
      ],
      term: { x: 290, y: 610, side: 'l' },
    },
    {
      id: 'L6',
      num: 6,
      published: false,
      name: { es: 'Blog', en: 'Blog' },
      desc: { es: 'Artículos, tutoriales y notas', en: 'Articles, tutorials and notes' },
      terminal: { es: 'Terminal Lecturas', en: 'Reading Terminal' },
      slug: { es: 'blog', en: 'blog' },
      path: [[700, 470], [540, 310], [270, 310]],
      stations: [
        st('articulos', 630, 400, 'l', 'Artículos', 'Articles', 'articles'),
        st('tutoriales', 585, 355, 'l', 'Tutoriales', 'Tutorials', 'tutorials'),
        st('reflexiones', 540, 310, 't', 'Reflexiones', 'Reflections', 'reflections'),
        st('guias', 420, 310, 't', 'Guías', 'Guides', 'guides'),
      ],
      term: { x: 270, y: 310, side: 'l' },
    },
  ],
};

export function publishedLines(network: Network = NETWORK): Line[] {
  return network.lines.filter((l) => l.published);
}

export function getLine(id: string, network: Network = NETWORK): Line {
  const line = network.lines.find((l) => l.id === id);
  if (!line) throw new Error(`Línea desconocida: ${id}`);
  return line;
}

export function findStation(stationId: string, network: Network = NETWORK): { line: Line; station: Station; index: number } {
  for (const line of network.lines) {
    const index = line.stations.findIndex((s) => s.id === stationId);
    const station = line.stations[index];
    if (station) return { line, station, index };
  }
  throw new Error(`Estación desconocida: ${stationId}`);
}
