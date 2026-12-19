import { NETWORK, findStation } from '../../data/metro';
import { HINT_KEY, prefersReducedMotion, read, write } from '../prefs';
import {
  cameraFor,
  clampView,
  easeInOutCubic,
  geometryFactor,
  lerpView,
  limitsFor,
  overviewView,
  pan,
  scaleOf,
  zoomAt,
  type Focus,
  type Insets,
  type Limits,
  type Size,
  type View,
} from './camera';
import { STEP_ZOOM, exceedsThreshold, keyAction, pinchFactor, wheelFactor, type MapAction } from './panzoom';
import { startTrains } from './trains-controller';

const MOBILE_QUERY = '(max-width: 760px)';
const PANEL_GAP = 24;
const ROUTE_MS = 520;
const STEP_MS = 220;
const FAR_SCALE = 0.55;

interface Controller {
  sync(animate: boolean): void;
}

const controllers = new WeakMap<HTMLElement, Controller>();

function capture(el: HTMLElement, pointerId: number) {
  try {
    if (!el.hasPointerCapture(pointerId)) el.setPointerCapture(pointerId);
  } catch {
    // El puntero ya no está activo (por ejemplo, se soltó entre eventos); el arrastre sigue sin captura.
  }
}

function readFocus(): Focus | null {
  const stage = document.querySelector<HTMLElement>('[data-stage]');
  if (!stage) return null;
  return { lineId: stage.dataset['focusLine'], stationId: stage.dataset['focusStation'] };
}

/** Paneles que tapan el mapa (solo en escritorio, donde flotan encima). */
function measureInsets(map: HTMLElement): Insets {
  const insets: Insets = { l: 0, r: 0, t: 0, b: 0 };
  const m = map.getBoundingClientRect();
  for (const panel of document.querySelectorAll<HTMLElement>('[data-stage] > [data-inset]')) {
    const r = panel.getBoundingClientRect();
    const overlaps = r.width > 0 && r.left < m.right && r.right > m.left && r.top < m.bottom && r.bottom > m.top;
    if (!overlaps) continue;
    if (panel.dataset['inset'] === 'left') insets.l = Math.max(insets.l, r.right - m.left + PANEL_GAP);
    else insets.r = Math.max(insets.r, m.right - r.left + PANEL_GAP);
  }
  const free = m.width - insets.l - insets.r;
  if (free < 240) {
    const k = Math.max(0, m.width - 240) / Math.max(1, insets.l + insets.r);
    insets.l *= k;
    insets.r *= k;
  }
  return insets;
}

function createController(map: HTMLElement): Controller {
  const viewport = map.querySelector<HTMLElement>('[data-map-viewport]')!;
  const svg = map.querySelector<SVGSVGElement>('[data-map-svg]')!;
  const here = map.querySelector<SVGGElement>('[data-here]');
  const hereOffset = map.querySelector<SVGGElement>('[data-here-offset]');
  const hint = map.querySelector<HTMLElement>('[data-map-hint]');
  const zoomIn = map.querySelector<HTMLButtonElement>('[data-zoom="in"]');
  const zoomOut = map.querySelector<HTMLButtonElement>('[data-zoom="out"]');
  const zoomFit = map.querySelector<HTMLButtonElement>('[data-zoom="fit"]');

  const [x, y, w, h] = (svg.getAttribute('viewBox') ?? '0 0 1440 836').split(/\s+/).map(Number) as [number, number, number, number];
  let view: View = { x, y, w, h };
  let size: Size = { w: 1, h: 1 };
  let insets: Insets = { l: 0, r: 0, t: 0, b: 0 };
  let mobile = false;
  let limits: Limits | null = null;
  let focus: Focus = {};
  let anim = 0;
  /** El encuadre sigue a la ruta hasta que la persona mueve el mapa. */
  let followsRoute = true;

  function measure(): boolean {
    const r = viewport.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    size = { w: r.width, h: r.height };
    mobile = matchMedia(MOBILE_QUERY).matches;
    insets = measureInsets(map);
    limits = limitsFor(NETWORK, size, insets, mobile);
    return true;
  }

  let appliedScale = '';

  function apply(next: View) {
    view = next;
    const s = scaleOf(view, size);
    svg.setAttribute('viewBox', `${view.x.toFixed(2)} ${view.y.toFixed(2)} ${view.w.toFixed(2)} ${view.h.toFixed(2)}`);
    const scale = s.toFixed(3);
    // Al arrastrar la escala no cambia: reescribir las variables invalidaría el estilo de todas las etiquetas.
    if (scale !== appliedScale) {
      appliedScale = scale;
      svg.style.setProperty('--k', (1 / s).toFixed(4));
      svg.style.setProperty('--g', geometryFactor(s).toFixed(4));
      map.dataset['zoom'] = s < FAR_SCALE ? 'far' : 'near';
      map.dataset['scale'] = scale;
    }
    if (limits) {
      if (zoomIn) zoomIn.disabled = s >= limits.maxScale - 1e-3;
      if (zoomOut) zoomOut.disabled = s <= limits.minScale + 1e-3;
    }
  }

  function clamp(v: View): View {
    return limits ? clampView(v, size, limits, insets) : v;
  }

  function stop() {
    if (anim) cancelAnimationFrame(anim);
    anim = 0;
    map.removeAttribute('data-animating');
  }

  function animateTo(target: View, ms: number) {
    stop();
    if (ms <= 0 || prefersReducedMotion()) {
      apply(target);
      return;
    }
    const from = view;
    const start = performance.now();
    map.dataset['animating'] = 'true';
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      apply(lerpView(from, target, easeInOutCubic(t)));
      if (t < 1) anim = requestAnimationFrame(tick);
      else stop();
    };
    anim = requestAnimationFrame(tick);
  }

  function dismissHint() {
    if (!hint || hint.hidden) return;
    hint.hidden = true;
    write(HINT_KEY, '1');
  }

  function userMoved() {
    followsRoute = false;
    stop();
    dismissHint();
  }

  function centerPoint(): [number, number] {
    return [insets.l + (size.w - insets.l - insets.r) / 2, insets.t + (size.h - insets.t - insets.b) / 2];
  }

  function run(action: MapAction, ms: number) {
    userMoved();
    if (action.type === 'fit') {
      animateTo(overviewView(NETWORK, size, insets, mobile), ms);
    } else if (action.type === 'zoom') {
      const [px, py] = centerPoint();
      animateTo(clamp(zoomAt(view, action.factor, px, py, size)), ms);
    } else {
      animateTo(clamp(pan(view, action.dx, action.dy, size)), 0);
    }
  }

  function syncSelection() {
    if (focus.lineId) map.dataset['focusLine'] = focus.lineId;
    else delete map.dataset['focusLine'];
    if (focus.stationId) map.dataset['focusStation'] = focus.stationId;
    else delete map.dataset['focusStation'];

    for (const a of map.querySelectorAll<SVGAElement>('.stn')) {
      const current = a.dataset['station'] === focus.stationId;
      a.classList.toggle('is-current', current);
      if (current) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }

    if (!here || !hereOffset) return;
    let pos: { x: number; y: number; dy: number } | null = null;
    if (focus.stationId) {
      const { station } = findStation(focus.stationId);
      pos = { x: station.x, y: station.y, dy: -40 };
    } else if (!focus.lineId) {
      pos = { x: NETWORK.central.x, y: NETWORK.central.y, dy: 24 };
    }
    if (pos) {
      here.removeAttribute('display');
      here.setAttribute('transform', `translate(${pos.x} ${pos.y})`);
      hereOffset.setAttribute('transform', `translate(0 ${pos.dy})`);
    } else {
      here.setAttribute('display', 'none');
    }
  }

  function sync(animate: boolean) {
    const next = readFocus();
    if (!next) return;
    focus = next;
    syncSelection();
    if (!measure()) return;
    followsRoute = true;
    animateTo(cameraFor(focus, NETWORK, size, insets, mobile), animate ? ROUTE_MS : 0);
  }

  // Arrastre y pellizco con Pointer Events.
  const pointers = new Map<number, { x: number; y: number }>();
  let start: { x: number; y: number } | null = null;
  let dragging = false;
  let suppressClick = false;
  let pinchDistance = 0;

  const local = (e: PointerEvent | WheelEvent | MouseEvent) => {
    const r = viewport.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  function pinchState() {
    const [a, b] = [...pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];
    return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, distance: Math.hypot(a.x - b.x, a.y - b.y) };
  }

  viewport.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers.set(e.pointerId, local(e));
    if (pointers.size === 1) {
      start = local(e);
      dragging = false;
    } else if (pointers.size === 2) {
      dragging = true;
      pinchDistance = pinchState().distance;
      for (const id of pointers.keys()) capture(viewport, id);
      map.classList.add('is-dragging');
      userMoved();
    }
  });

  viewport.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const p = local(e);
    if (pointers.size >= 2) {
      const before = pinchState();
      pointers.set(e.pointerId, p);
      const after = pinchState();
      let next = pan(view, after.mid.x - before.mid.x, after.mid.y - before.mid.y, size);
      next = zoomAt(next, pinchFactor(pinchDistance, after.distance), after.mid.x, after.mid.y, size);
      pinchDistance = after.distance;
      apply(clamp(next));
      return;
    }
    pointers.set(e.pointerId, p);
    if (!dragging && start && exceedsThreshold(p.x - start.x, p.y - start.y)) {
      dragging = true;
      capture(viewport, e.pointerId);
      map.classList.add('is-dragging');
      userMoved();
    }
    if (dragging) apply(clamp(pan(view, p.x - prev.x, p.y - prev.y, size)));
  });

  const release = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size === 1) {
      const [rest] = pointers.values();
      start = rest ?? null;
      pinchDistance = 0;
    }
    if (pointers.size === 0) {
      if (dragging) {
        suppressClick = true;
        setTimeout(() => (suppressClick = false), 0);
      }
      dragging = false;
      start = null;
      map.classList.remove('is-dragging');
    }
  };
  viewport.addEventListener('pointerup', release);
  viewport.addEventListener('pointercancel', release);
  viewport.addEventListener('lostpointercapture', release);

  viewport.addEventListener(
    'click',
    (e) => {
      if (!suppressClick) return;
      suppressClick = false;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );
  viewport.addEventListener('dragstart', (e) => e.preventDefault());

  viewport.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      userMoved();
      const p = local(e);
      apply(clamp(zoomAt(view, wheelFactor(e.deltaY, e.deltaMode), p.x, p.y, size)));
    },
    { passive: false },
  );

  viewport.addEventListener('dblclick', (e) => {
    if ((e.target as Element).closest('a')) return;
    userMoved();
    const p = local(e);
    animateTo(clamp(zoomAt(view, STEP_ZOOM, p.x, p.y, size)), STEP_MS);
  });

  viewport.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const action = keyAction(e.key);
    if (!action) return;
    e.preventDefault();
    run(action, STEP_MS);
  });

  zoomIn?.addEventListener('click', () => run({ type: 'zoom', factor: STEP_ZOOM }, STEP_MS));
  zoomOut?.addEventListener('click', () => run({ type: 'zoom', factor: 1 / STEP_ZOOM }, STEP_MS));
  zoomFit?.addEventListener('click', () => run({ type: 'fit' }, ROUTE_MS));

  let resizeFrame = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      const before = { size, insets };
      if (!measure()) return;
      if (followsRoute) {
        stop();
        apply(cameraFor(focus, NETWORK, size, insets, mobile));
      } else {
        // Conserva el centro y la escala visibles al cambiar el tamaño.
        const s = scaleOf(view, before.size);
        const cx = view.x + (before.insets.l + (before.size.w - before.insets.l - before.insets.r) / 2) / s;
        const cy = view.y + (before.insets.t + (before.size.h - before.insets.t - before.insets.b) / 2) / s;
        const [px, py] = centerPoint();
        apply(clamp({ x: cx - px / s, y: cy - py / s, w: size.w / s, h: size.h / s }));
      }
    });
  }).observe(viewport);

  if (hint && !read(HINT_KEY)) hint.hidden = false;
  startTrains(map, svg);

  return { sync };
}

function onPageLoad() {
  const map = document.querySelector<HTMLElement>('[data-map]');
  if (!map) return;
  let controller = controllers.get(map);
  const persisted = Boolean(controller);
  if (!controller) {
    controller = createController(map);
    controllers.set(map, controller);
  }
  controller.sync(persisted);
}

document.addEventListener('astro:page-load', onPageLoad);
