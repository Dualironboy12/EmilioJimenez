import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { builtRoutes, isMobile, mapReady, seedStorage } from './helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const SAMPLE = ['/es/', '/en/', '/es/educacion/', '/es/educacion/certificaciones/', '/en/contact/email/', '/es/proyectos/destacados/proyecto-alfa/'];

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
      await page.goto('/es/no-existe/');
      await audit(page);
    });
  });
}

test('orden de foco en la portada', async ({ page }, testInfo) => {
  test.skip(isMobile(testInfo), 'Teclado físico solo en escritorio');
  await seedStorage(page);
  await page.goto('/es/');
  await mapReady(page);
  const order: string[] = [];
  for (let i = 0; i < 13; i++) {
    await page.keyboard.press('Tab');
    order.push(
      await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        return el.getAttribute('aria-label') ?? el.textContent?.replace(/\s+/g, ' ').trim() ?? '';
      }),
    );
  }
  expect(order.slice(0, 5)).toEqual(['Saltar al contenido', 'Emilio · Portafolio · Estación Central', 'ENEnglish', 'Tema oscuro', 'Pausar trenes']);
  expect(order.slice(5, 11).map((s) => s.slice(0, 2))).toEqual(['L1', 'L2', 'L3', 'L4', 'L5', 'L6']);
  expect(order[11]).toBe('Mapa de la red');
  expect(order[12]).toBe('Línea 1: Sobre mí');
});

test('el salto al contenido y el foco visible', async ({ page }, testInfo) => {
  test.skip(isMobile(testInfo), 'Teclado físico solo en escritorio');
  await seedStorage(page);
  await page.goto('/es/educacion/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Saltar al contenido' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await skip.press('Enter');
  await expect(page.locator('#main')).toBeFocused();

  const link = page.locator('[data-index-station="cursos"]');
  await link.focus();
  const outline = await link.evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outline).not.toBe('none');
});

test('objetivos táctiles de al menos 44 px en móvil', async ({ page }, testInfo) => {
  test.skip(!isMobile(testInfo), 'Solo móvil');
  await seedStorage(page);
  for (const route of ['/es/', '/es/educacion/', '/es/contacto/correo/', '/es/blog/articulos/portafolio-como-mapa-de-metro/']) {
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
