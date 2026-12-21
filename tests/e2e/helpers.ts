import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { expect, type Page, type TestInfo } from '@playwright/test';

const DIST = join(import.meta.dirname, '../../dist');
export const BASE = '/EmilioJimenez';

/** Todas las páginas compiladas (sin la redirección de `/` ni la 404). */
export function builtRoutes(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (name === 'index.html') {
        const rel = relative(DIST, dir).split(sep).join('/');
        if (rel) out.push(`${BASE}/${rel}/`);
      }
    }
  };
  walk(DIST);
  return out.sort();
}

export const isMobile = (testInfo: TestInfo) => /pixel|iphone/.test(testInfo.project.name);

/** Evita el aviso de primera visita y, si se pide, deja los trenes en pausa para capturas estables. */
export async function seedStorage(page: Page, opts: { trains?: 'paused' | 'running'; theme?: 'light' | 'dark'; hint?: boolean } = {}) {
  await page.addInitScript((o) => {
    if (sessionStorage.getItem('__seeded')) return;
    sessionStorage.setItem('__seeded', '1');
    if (o.hint !== true) localStorage.setItem('metro:hint-seen', '1');
    if (o.trains) localStorage.setItem('metro:trains', o.trains);
    if (o.theme) localStorage.setItem('metro:theme', o.theme);
  }, opts);
}

export async function mapReady(page: Page) {
  const map = page.locator('[data-map]');
  await expect(map).toHaveAttribute('data-scale', /\d/);
  await expect(map).not.toHaveAttribute('data-animating', 'true');
  return map;
}

export async function mapScale(page: Page): Promise<number> {
  return Number(await page.locator('[data-map]').getAttribute('data-scale'));
}

export async function viewBox(page: Page): Promise<number[]> {
  const vb = await page.locator('[data-map-svg]').getAttribute('viewBox');
  return (vb ?? '').split(/\s+/).map(Number);
}

/** Centro en pantalla del área libre del mapa (sin paneles encima). */
export async function mapPoint(page: Page, fx = 0.5, fy = 0.5) {
  const box = await page.locator('[data-map-viewport]').boundingBox();
  if (!box) throw new Error('El mapa no es visible');
  const panel = await page.locator('[data-stage] > [data-inset="left"]').boundingBox();
  const left = panel && panel.x + panel.width < box.x + box.width && panel.y < box.y + box.height && panel.x >= box.x ? panel.x + panel.width : box.x;
  return { x: left + (box.x + box.width - left) * fx, y: box.y + box.height * fy };
}

/** Arrastre con eventos de puntero sintéticos (sirve en WebKit móvil, donde no hay API táctil de alto nivel). */
export async function syntheticDrag(page: Page, from: { x: number; y: number }, dx: number, dy: number, pointerType: 'touch' | 'mouse' = 'touch') {
  await page.evaluate(
    ({ from, dx, dy, pointerType }) => {
      const target = document.elementFromPoint(from.x, from.y)!;
      const base = { pointerId: 77, pointerType, isPrimary: true, bubbles: true, cancelable: true, composed: true, button: 0, buttons: 1 };
      target.dispatchEvent(new PointerEvent('pointerdown', { ...base, clientX: from.x, clientY: from.y }));
      const steps = 8;
      for (let i = 1; i <= steps; i++) {
        target.dispatchEvent(new PointerEvent('pointermove', { ...base, clientX: from.x + (dx * i) / steps, clientY: from.y + (dy * i) / steps }));
      }
      target.dispatchEvent(new PointerEvent('pointerup', { ...base, buttons: 0, clientX: from.x + dx, clientY: from.y + dy }));
    },
    { from, dx, dy, pointerType },
  );
}

/** En móvil la tabla de líneas empieza colapsada; la abre si el botón está visible. */
export async function openLegend(page: Page) {
  const toggle = page.locator('[data-legend-toggle]');
  if ((await toggle.isVisible()) && (await toggle.getAttribute('aria-expanded')) === 'false') {
    await toggle.click();
  }
}
