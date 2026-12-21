import { expect, test, type Page } from '@playwright/test';
import { mapReady, mapScale, openLegend, seedStorage } from './helpers';

const carTransform = (page: Page) => page.locator('.train[data-line="L1"] .car').first().getAttribute('transform');

test('los trenes avanzan y la pausa se recuerda entre visitas', async ({ page }) => {
  await seedStorage(page, { trains: 'running' });
  await page.goto('/EmilioJimenez/es/');
  const map = await mapReady(page);
  await expect(map).toHaveAttribute('data-trains', 'running');
  const t0 = await carTransform(page);
  await expect.poll(() => carTransform(page)).not.toBe(t0);

  const toggle = page.locator('[data-trains-toggle]');
  await expect(toggle).toHaveAccessibleName('Pausar trenes');
  await toggle.click();
  await expect(map).toHaveAttribute('data-trains', 'paused');
  await expect(toggle).toHaveAccessibleName('Reanudar trenes');
  const paused = await carTransform(page);
  await page.waitForTimeout(400);
  expect(await carTransform(page)).toBe(paused);

  await page.reload();
  await expect(await mapReady(page)).toHaveAttribute('data-trains', 'paused');
  await expect(page.locator('[data-trains-toggle]')).toHaveAccessibleName('Reanudar trenes');

  await page.locator('[data-trains-toggle]').click();
  await expect(page.locator('[data-map]')).toHaveAttribute('data-trains', 'running');
});

test('los trenes se detienen un momento en las paradas', async ({ page }) => {
  await seedStorage(page, { trains: 'running' });
  await page.goto('/EmilioJimenez/es/');
  await expect(await mapReady(page)).toHaveAttribute('data-trains', 'running');
  // Muestrea los 12 trenes durante 4 s y busca, en cada uno, la racha más larga sin moverse.
  const runs = await page.evaluate(async () => {
    const cars = [...document.querySelectorAll('.train .car:first-child')];
    const longest = cars.map(() => 0);
    const current = cars.map(() => 0);
    let prev = cars.map((c) => c.getAttribute('transform'));
    let moved = false;
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 100));
      const now = cars.map((c) => c.getAttribute('transform'));
      now.forEach((tf, k) => {
        if (tf === prev[k]) current[k]! += 100;
        else {
          moved = true;
          current[k] = 0;
        }
        longest[k] = Math.max(longest[k]!, current[k]!);
      });
      prev = now;
    }
    return { moved, longest };
  });
  expect(runs.moved).toBe(true);
  const dwells = runs.longest.filter((ms) => ms >= 1000);
  expect(dwells.length).toBeGreaterThan(0);
  // Parada de 2 s; el margen cubre los cuadros perdidos con el navegador cargado.
  expect(Math.max(...runs.longest)).toBeLessThan(4000);
});

test('los trenes no interceptan clics y están ocultos a lectores de pantalla', async ({ page }) => {
  await seedStorage(page);
  await page.goto('/EmilioJimenez/es/');
  await mapReady(page);
  const trains = page.locator('[data-trains-layer]');
  await expect(trains).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('.train').first()).toHaveCSS('pointer-events', 'none');
  await expect(page.locator('.train')).toHaveCount(4);
});

test.describe('movimiento reducido', () => {
  test.use({ reducedMotion: 'reduce' });

  test('detiene los trenes salvo que la persona los reanude', async ({ page }) => {
    await seedStorage(page);
    await page.goto('/EmilioJimenez/es/');
    const map = await mapReady(page);
    await expect(map).toHaveAttribute('data-trains', 'paused');
    const t0 = await carTransform(page);
    await page.waitForTimeout(400);
    expect(await carTransform(page)).toBe(t0);
    await page.locator('[data-trains-toggle]').click();
    await expect(map).toHaveAttribute('data-trains', 'running');
  });

  test('la cámara salta sin animación al navegar', async ({ page }) => {
    await seedStorage(page);
    await page.goto('/EmilioJimenez/es/');
    await mapReady(page);
    const animated: boolean[] = [];
    await page.exposeFunction('__reportAnimating', (v: boolean) => animated.push(v));
    await page.evaluate(() => {
      const map = document.querySelector('[data-map]')!;
      new MutationObserver(() => (window as unknown as { __reportAnimating: (v: boolean) => void }).__reportAnimating(map.hasAttribute('data-animating'))).observe(map, {
        attributes: true,
        attributeFilter: ['data-animating'],
      });
    });
    await openLegend(page);
    await page.locator('.legend').getByRole('link', { name: /Sobre mí/ }).click();
    await expect(page).toHaveURL('/EmilioJimenez/es/sobre-mi/');
    const scale = await mapScale(page);
    await page.waitForTimeout(300);
    expect(await mapScale(page)).toBe(scale);
    expect(animated).not.toContain(true);
  });
});

test('sin movimiento reducido la cámara se anima al navegar', async ({ page }) => {
  await seedStorage(page);
  await page.goto('/EmilioJimenez/es/');
  await mapReady(page);
  await openLegend(page);
  await page.locator('.legend').getByRole('link', { name: /Sobre mí/ }).click();
  await expect(page.locator('[data-map]')).toHaveAttribute('data-animating', 'true');
  await mapReady(page);
});
