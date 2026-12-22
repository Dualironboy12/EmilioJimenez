import type { Lang } from './langs';

export interface UiStrings {
  brand: string;
  brandShort: string;
  skip: string;
  lines: string;
  linesSub: string;
  allLines: string;
  central: string;
  centralSub: string;
  pause: string;
  resume: string;
  dark: string;
  light: string;
  langSwitch: string;
  prev: string;
  next: string;
  backLine: (line: string) => string;
  backTo: (name: string) => string;
  stationOf: (i: number, n: number) => string;
  here: string;
  keyCentral: string;
  keyStation: string;
  keyTerminal: string;
  close: string;
  stations: string;
  onThisPage: string;
  breadcrumb: string;
  lineLabel: (num: number, name: string) => string;
  stationLabel: (line: string, station: string, i: number, n: number) => string;
  map: string;
  mapHelp: string;
  zoomIn: string;
  zoomOut: string;
  zoomFit: string;
  hintDesktop: string;
  hintMobile: string;
  copyEmail: string;
  copied: string;
  openMail: string;
  externalLink: string;
  noTranslation: string;
  notFoundTitle: string;
  notFoundText: string;
  backCentral: string;
  homeTitle: string;
  homeDescription: string;
  imagePlaceholder: string;
  entriesIn: string;
  comingSoon: string;
}

export const UI: Record<Lang, UiStrings> = {
  es: {
    brand: 'Emilio Iván Jiménez López',
    brandShort: 'Emilio',
    skip: 'Saltar al contenido',
    lines: 'Líneas',
    linesSub: 'Elige una línea para viajar a esa página.',
    allLines: 'Todas las líneas',
    central: 'Estación Central',
    centralSub: 'Inicio',
    pause: 'Pausar trenes',
    resume: 'Reanudar trenes',
    dark: 'Tema oscuro',
    light: 'Tema claro',
    langSwitch: 'Idioma',
    prev: 'Anterior',
    next: 'Siguiente',
    backLine: (line) => `Volver a la línea · ${line}`,
    backTo: (name) => `Volver a ${name}`,
    stationOf: (i, n) => `Estación ${i} de ${n}`,
    here: 'Estás aquí',
    keyCentral: 'Central',
    keyStation: 'Estación',
    keyTerminal: 'Terminal',
    close: 'Cerrar',
    stations: 'Estaciones',
    onThisPage: 'En esta estación',
    breadcrumb: 'Ruta',
    lineLabel: (num, name) => `Línea ${num}: ${name}`,
    stationLabel: (line, station, i, n) => `${station}, estación ${i} de ${n} de ${line}`,
    map: 'Mapa de la red',
    mapHelp:
      'Tab recorre las líneas; Enter abre una línea y entonces Tab recorre la Central y sus estaciones; Escape vuelve a la línea. Arrastra para mover el mapa. Con el mapa enfocado: flechas para mover, más y menos para acercar, cero para encuadrar.',
    zoomIn: 'Acercar',
    zoomOut: 'Alejar',
    zoomFit: 'Encuadrar mapa',
    hintDesktop: 'Arrastra para mover el mapa · rueda o +/– para acercar',
    hintMobile: 'Arrastra o pellizca el mapa',
    copyEmail: 'Copiar correo',
    copied: 'Correo copiado',
    openMail: 'Abrir en mi correo',
    externalLink: '(se abre en otra pestaña)',
    noTranslation: 'Esta entrada no está disponible en español.',
    notFoundTitle: 'Estación no encontrada',
    notFoundText: 'Esta parada no existe en la red. Vuelve a la Estación Central para elegir otra línea.',
    backCentral: 'Volver a la Estación Central',
    homeTitle: 'Emilio Iván Jiménez López',
    homeDescription: 'Portafolio de Emilio con forma de mapa de metro: educación, experiencia, proyectos, contacto y blog.',
    imagePlaceholder: 'Imagen de muestra',
    entriesIn: 'Entradas en esta estación',
    comingSoon: 'Próximamente',
  },
  en: {
    brand: 'Emilio Iván Jiménez López',
    brandShort: 'Emilio',
    skip: 'Skip to content',
    lines: 'Lines',
    linesSub: 'Choose a line to travel to that page.',
    allLines: 'All lines',
    central: 'Central Station',
    centralSub: 'Home',
    pause: 'Pause trains',
    resume: 'Resume trains',
    dark: 'Dark theme',
    light: 'Light theme',
    langSwitch: 'Language',
    prev: 'Previous',
    next: 'Next',
    backLine: (line) => `Back to line · ${line}`,
    backTo: (name) => `Back to ${name}`,
    stationOf: (i, n) => `Station ${i} of ${n}`,
    here: 'You are here',
    keyCentral: 'Central',
    keyStation: 'Station',
    keyTerminal: 'Terminal',
    close: 'Close',
    stations: 'Stations',
    onThisPage: 'In this station',
    breadcrumb: 'Breadcrumb',
    lineLabel: (num, name) => `Line ${num}: ${name}`,
    stationLabel: (line, station, i, n) => `${station}, station ${i} of ${n} on ${line}`,
    map: 'Network map',
    mapHelp:
      'Tab moves through the lines; Enter opens a line, and then Tab moves through Central Station and its stations; Escape returns to the line. Drag to move the map. With the map focused: arrow keys to move, plus and minus to zoom, zero to fit.',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    zoomFit: 'Fit map',
    hintDesktop: 'Drag to move the map · scroll or +/– to zoom',
    hintMobile: 'Drag or pinch the map',
    copyEmail: 'Copy email',
    copied: 'Email copied',
    openMail: 'Open in my email app',
    externalLink: '(opens in a new tab)',
    noTranslation: 'This entry is not available in English.',
    notFoundTitle: 'Station not found',
    notFoundText: 'This stop does not exist on the network. Go back to Central Station to choose another line.',
    backCentral: 'Back to Central Station',
    homeTitle: 'Emilio Iván Jiménez López',
    homeDescription: 'Emilio’s portfolio shaped like a metro map: education, experience, projects, contact and blog.',
    imagePlaceholder: 'Sample image',
    entriesIn: 'Entries in this station',
    comingSoon: 'Coming soon',
  },
};
