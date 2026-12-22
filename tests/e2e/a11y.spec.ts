import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { builtRoutes, isMobile, mapReady, seedStorage } from './helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const SAMPLE = ['/EmilioJimenez/es/', '/EmilioJimenez/en/', '/EmilioJimenez/es/sobre-mi/', '/EmilioJimenez/es/sobre-mi/quien-soy/', '/EmilioJimenez/en/about/skills/'];

async function audit(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = result.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`);
  expect(summary).toEqual([]);
}

for (const theme of ['light', 'dark'] as const) {
  test.describe(`axe · tema ${theme}`, () => {
    test.beforeEach(async ({ page }) => {
      await seedStorage(page, { theme, trains: 'paused' });
    });

    // Todas las rutas en Chromium de escritorio; una muestra representativa en los demás proyectos.
    for (const route of builtRoutes()) {
      test(`${route}`, async ({ page }, testInfo) => {
        const full = testInfo.project.name === 'chromium-desktop';
        test.skip(!full && !SAMPLE.includes(route), 'Muestra representativa fuera de Chromium escritorio');
        await page.goto(route);
        if (await page.locator('[data-map]').count()) await mapReady(page);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await audit(page);
      });
    }

    test('404', async ({ page }) => {
      await page.goto('/EmilioJimenez/es/no-existe/');
      await audit(page);
    });
  });
}

test('orden de foco en la portada', async ({ page }, testInfo) => {
  test.skip(isMobile(testInfo), 'Teclado físico solo en escritorio');
  await seedStorage(page);
  await page.goto('/EmilioJimenez/es/');
  await mapReady(page);
  const order: string[] = [];
  for (let i = 0; i < 9; i++) {
    await page.keyboard.press('Tab');
    order.push(
      await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        return el.getAttribute('aria-label') ?? el.textContent?.replace(/\s+/g, ' ').trim() ?? '';
      }),
    );
  }
  expect(order.slice(0, 5)).toEqual(['Saltar al contenido', 'Emilio Iván Jiménez López · Estación Central', 'ENEnglish', 'Tema oscuro', 'Pausar trenes']);
  expect(order[5]?.slice(0, 2)).toBe('L1');
  expect(order[6]).toBe('Mapa de la red');
  // En la portada el mapa solo ofrece las líneas publicadas; las estaciones esperan a que se abra la línea.
  expect(order[7]?.slice(0, 7)).toBe('Línea 1');
  expect(order[8]).toBe('Acercar');
});

test('Enter abre una línea; Tab recorre la Central y sus paradas; Escape vuelve a la línea', async ({ page }, testInfo) => {
  test.skip(isMobile(testInfo), 'Teclado físico solo en escritorio');
  await seedStorage(page);
  await page.goto('/EmilioJimenez/es/');
  await mapReady(page);
  const focused = () =>
    page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      return el.getAttribute('aria-label') ?? el.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    });
  const l1 = page.locator('[data-line-link="L1"]');

  await l1.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/EmilioJimenez/es/sobre-mi/');
  await mapReady(page);
  await expect(l1).toBeFocused();

  const stops: string[] = [];
  for (let i = 0; i < 7; i++) {
    await page.keyboard.press('Tab');
    stops.push(await focused());
  }
  expect(stops[0]).toBe('Estación Central');
  expect(stops.slice(1, 5).map((s) => s.match(/estación (\d) de 4 de Sobre mí/)?.[1])).toEqual(['1', '2', '3', '4']);
  expect(stops[5]).toMatch(/^L1\s*Sobre mí/);
  expect(stops[6]).toBe('Acercar');

  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Escape');
  await expect(l1).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(page.locator('.stop-central[data-line="L1"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/EmilioJimenez/es/');
  await mapReady(page);
  // De vuelta en la portada las paradas salen del orden y el foco queda en la línea.
  await expect(l1).toBeFocused();
  await page.keyboard.press('Tab');
  expect(await focused()).toBe('Acercar');
});

test('el salto al contenido y el foco visible', async ({ page }, testInfo) => {
  test.skip(isMobile(testInfo), 'Teclado físico solo en escritorio');
  await seedStorage(page);
  await page.goto('/EmilioJimenez/es/sobre-mi/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Saltar al contenido' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await skip.press('Enter');
  await expect(page.locator('#main')).toBeFocused();

  const link = page.locator('[data-index-station="habilidades"]');
  await link.focus();
  const outline = await link.evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outline).not.toBe('none');
});

test('objetivos táctiles de al menos 44 px en móvil', async ({ page }, testInfo) => {
  test.skip(!isMobile(testInfo), 'Solo móvil');
  await seedStorage(page);
  for (const route of ['/EmilioJimenez/es/', '/EmilioJimenez/es/sobre-mi/', '/EmilioJimenez/es/sobre-mi/quien-soy/']) {
    await page.goto(route);
    const targets = page.locator(
      '.topbar a, .topbar button, .legend-row, .rail a, .map-controls button, .station .close, .station .btn, .station .links a, .entries a, .reading .back, .reading .btn, .strip a',
    );
    const small: string[] = [];
    for (const el of await targets.all()) {
      if (!(await el.isVisible())) continue;
      const box = await el.boundingBox();
      if (box && (box.width < 44 - 0.5 || box.height < 44 - 0.5)) {
        small.push(`${route} ${await el.evaluate((n) => n.outerHTML.slice(0, 80))} ${box.width.toFixed(0)}×${box.height.toFixed(0)}`);
      }
    }
    expect(small).toEqual([]);
  }
});
