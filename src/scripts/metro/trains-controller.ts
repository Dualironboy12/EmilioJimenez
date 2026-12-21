import { getLine } from '../../data/metro';
import { TRAINS_EVENT, trainsPaused } from '../prefs';
import type { Pt } from './geometry';
import { carPoses, scheduleFor, trainState, type Schedule } from './trains';

interface Train {
  path: readonly Pt[];
  schedule: Schedule;
  phase: number;
  cars: SVGGElement[];
}

/** Anima los trenes de un mapa; se detiene sola con la pestaña oculta, el mapa fuera de vista o la pausa elegida. */
export function startTrains(map: HTMLElement, svg: SVGSVGElement): void {
  const schedules = new Map<string, Schedule>();
  const trains: Train[] = [...svg.querySelectorAll<SVGGElement>('.train')].map((g) => {
    const line = getLine(g.dataset['line'] ?? '');
    if (!schedules.has(line.id)) schedules.set(line.id, scheduleFor(line));
    return {
      path: line.path,
      schedule: schedules.get(line.id)!,
      phase: Number(g.dataset['phase'] ?? 0),
      cars: [...g.querySelectorAll<SVGGElement>('.car')],
    };
  });

  let t = 0;
  let last = 0;
  let frame = 0;
  let visible = true;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function draw() {
    const g = Number(svg.style.getPropertyValue('--g')) || 1;
    for (const train of trains) {
      const { d, side, crossover } = trainState(t, train.schedule, train.phase, g);
      const poses = carPoses(train.path, d, g, side, crossover);
      poses.forEach((p, i) => {
        train.cars[i]?.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${p.angle.toFixed(1)})`);
      });
    }
  }

  function tick(now: number) {
    // Un salto largo (pestaña dormida, depurador) no debe teletransportar los trenes.
    t += Math.min(0.1, (now - last) / 1000);
    last = now;
    draw();
    frame = requestAnimationFrame(tick);
  }

  function update() {
    const running = !trainsPaused() && !document.hidden && visible && map.isConnected;
    map.dataset['trains'] = running ? 'running' : 'paused';
    if (running && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!running && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  // Con los trenes en pausa no hay fotogramas, pero el zoom cambia `--g` y la separación de los vagones.
  new MutationObserver(() => {
    if (!frame) draw();
  }).observe(svg, { attributes: true, attributeFilter: ['style'] });

  new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    update();
  }).observe(map);
  document.addEventListener('visibilitychange', update);
  document.addEventListener(TRAINS_EVENT, update);
  document.addEventListener('astro:page-load', update);
  reduced.addEventListener('change', update);
  update();
}
