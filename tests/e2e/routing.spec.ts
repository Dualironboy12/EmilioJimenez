import { expect, test } from '@playwright/test';
import { builtRoutes, isMobile, mapReady, mapScale, openLegend, seedStorage } from './helpers';

test.beforeEach(async ({ page }) => {
  await seedStorage(page);
});

test('la raíz redirige a /es/', async ({ page }) => {
  await page.goto('/EmilioJimenez/');
  await expect(page).toHaveURL('/EmilioJimenez/es/');
});

test('un enlace directo a una estación encuadra y marca la estación', async ({ page }, testInfo) => {
  await page.goto('/EmilioJimenez/es/educacion/certificaciones/');
  const map = await mapReady(page);
  await expect(map).toHaveAttribute('data-focus-station', 'certificaciones');
  await expect(page.locator('.stn[aria-current="page"]')).toHaveAttribute('data-station', 'certificaciones');
  await expect(page.locator('[data-here]')).not.toHaveAttribute('display', 'none');
  expect(await mapScale(page)).toBeCloseTo(isMobile(testInfo) ? 1.5 : 1.6, 1);
});

test('Atrás y Adelante mantienen la cámara sincronizada', async ({ page }) => {
  await page.goto('/EmilioJimenez/es/');
  await mapReady(page);
  const homeScale = await mapScale(page);

  await openLegend(page);
  await page.locator('.legend').getByRole('link', { name: /Proyectos/ }).click();
  await expect(page).toHaveURL('/EmilioJimenez/es/proyectos/');
  await mapReady(page);
  await page.locator('[data-index-station="diseno"]').click();
  await expect(page).toHaveURL('/EmilioJimenez/es/proyectos/diseno/');
  const map = await mapReady(page);
  await expect(map).toHaveAttribute('data-focus-station', 'diseno');

  await page.goBack();
  await expect(page).toHaveURL('/EmilioJimenez/es/proyectos/');
  await mapReady(page);
  await expect(map).toHaveAttribute('data-focus-line', 'L4');
  await expect(map).not.toHaveAttribute('data-focus-station', /.*/);

  await page.goBack();
  await expect(page).toHaveURL('/EmilioJimenez/es/');
  // La URL cambia antes del intercambio de página: primero se espera la nueva selección y luego el fin de la animación.
  await expect(map).not.toHaveAttribute('data-focus-line', /.*/);
  await mapReady(page);
  await expect.poll(() => mapScale(page)).toBeCloseTo(homeScale, 2);

  await page.goForward();
  await expect(page).toHaveURL('/EmilioJimenez/es/proyectos/');
  await mapReady(page);
  await expect(map).toHaveAttribute('data-focus-line', 'L4');
});

test('el cambio de idioma conserva la página', async ({ page }) => {
  await page.goto('/EmilioJimenez/es/educacion/certificaciones/');
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL('/EmilioJimenez/en/education/certifications/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByRole('link', { name: 'Español' }).click();
  await expect(page).toHaveURL('/EmilioJimenez/es/educacion/certificaciones/');

  await page.goto('/EmilioJimenez/es/proyectos/destacados/proyecto-alfa/');
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL('/EmilioJimenez/en/projects/featured/project-alpha/');
});

test('una ruta inexistente devuelve 404 con salida a la Central', async ({ page }) => {
  const response = await page.goto('/EmilioJimenez/es/no-existe/');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1, name: 'Estación no encontrada' })).toBeVisible();
  await page.getByRole('link', { name: 'Volver a la Estación Central' }).click();
  await expect(page).toHaveURL('/EmilioJimenez/es/');
});

test('el sitio compilado no tiene enlaces internos rotos', async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium-desktop', 'El rastreo no depende del navegador');
  const routes = builtRoutes();
  expect(routes.length).toBeGreaterThan(70);
  const seen = new Set<string>();
  const queue = ['/EmilioJimenez/es/', '/EmilioJimenez/en/'];
  while (queue.length) {
    const url = queue.shift()!;
    if (seen.has(url)) continue;
    seen.add(url);
    const res = await request.get(url);
    expect(res.status(), url).toBe(200);
    const html = await res.text();
    for (const [, href] of html.matchAll(/href="(\/[^"#]*)"/g)) {
      if (href && !href.startsWith('/_astro/') && !href.endsWith('.svg') && !seen.has(href)) queue.push(href);
    }
  }
  for (const route of routes) expect(seen.has(route), `${route} no es alcanzable desde la portada`).toBe(true);
});
