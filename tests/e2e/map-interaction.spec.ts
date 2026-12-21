import { expect, test, type Page } from '@playwright/test';
import { isMobile, mapPoint, mapReady, mapScale, seedStorage, syntheticDrag, viewBox } from './helpers';

test.beforeEach(async ({ page }) => {
  await seedStorage(page);
});

test.describe('mouse', () => {
  test.skip(({ isMobile }) => isMobile, 'Solo escritorio');

  test('arrastrar desde una estación mueve el mapa sin navegar', async ({ page }) => {
    await page.goto('/EmilioJimenez/es/');
    await mapReady(page);
    const before = await viewBox(page);
    const station = page.getByRole('link', { name: /^Habilidades, estación 3 de 4/ });
    const box = (await station.locator('.dot').boundingBox())!;
    const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(start.x - 12 * i, start.y + 6 * i);
    await page.mouse.up();

    await expect(page).toHaveURL('/EmilioJimenez/es/');
    const after = await viewBox(page);
    expect(after[0]).toBeGreaterThan(before[0]!);
    expect(after[1]).toBeLessThan(before[1]!);
    expect(after[2]).toBeCloseTo(before[2]!);
  });

  test('un clic que se mueve menos de 5 px sigue navegando', async ({ page }) => {
    await page.goto('/EmilioJimenez/es/');
    await mapReady(page);
    const box = (await page.getByRole('link', { name: /^Habilidades, estación 3 de 4/ }).locator('.dot').boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 3, y + 2);
    await page.mouse.up();
    await expect(page).toHaveURL('/EmilioJimenez/es/sobre-mi/habilidades/');
  });

  test('la rueda acerca y aleja alrededor del puntero', async ({ page }) => {
    await page.goto('/EmilioJimenez/es/');
    await mapReady(page);
    const s0 = await mapScale(page);
    const p = await mapPoint(page);
    await page.mouse.move(p.x, p.y);
    await page.mouse.wheel(0, -300);
    await expect.poll(() => mapScale(page)).toBeGreaterThan(s0 * 1.2);
    await page.mouse.wheel(0, 2000);
    await expect.poll(() => mapScale(page)).toBeCloseTo(s0, 2);
  });

  test('doble clic en el fondo acerca', async ({ page }) => {
    await page.goto('/EmilioJimenez/es/');
    await mapReady(page);
    const s0 = await mapScale(page);
    const p = await mapPoint(page, 0.9, 0.12);
    await page.mouse.dblclick(p.x, p.y);
    await expect.poll(() => mapScale(page)).toBeCloseTo(s0 * 1.5, 1);
    await expect(page).toHaveURL('/EmilioJimenez/es/');
  });
});

test('botones +, – y Encuadrar con límites de zoom', async ({ page }) => {
  await page.goto('/EmilioJimenez/es/');
  await mapReady(page);
  const zoomIn = page.getByRole('button', { name: 'Acercar' });
  const zoomOut = page.getByRole('button', { name: 'Alejar' });
  const fit = page.getByRole('button', { name: 'Encuadrar mapa' });
  const s0 = await mapScale(page);

  await expect(zoomOut).toBeDisabled();
  await zoomIn.click();
  await expect.poll(() => mapScale(page)).toBeCloseTo(s0 * 1.5, 2);

  for (let i = 0; i < 6 && (await zoomIn.isEnabled()); i++) {
    await zoomIn.click();
    await mapReady(page);
  }
  await expect(zoomIn).toBeDisabled();
  const max = await mapScale(page);
  expect(max).toBeGreaterThanOrEqual(s0 * 3 - 0.01);

  await zoomOut.click();
  await expect.poll(() => mapScale(page)).toBeLessThan(max);
  await fit.click();
  await expect.poll(() => mapScale(page)).toBeCloseTo(s0, 2);
  await expect(zoomOut).toBeDisabled();
});

test('teclado: flechas, + / – y 0 con el mapa enfocado', async ({ page, browserName }, testInfo) => {
  test.skip(isMobile(testInfo), 'Teclado físico solo en escritorio');
  await page.goto('/EmilioJimenez/es/');
  await mapReady(page);
  const viewport = page.locator('[data-map-viewport]');
  await viewport.focus();
  await expect(viewport).toBeFocused();
  const s0 = await mapScale(page);
  const v0 = await viewBox(page);

  await page.keyboard.press('+');
  await expect.poll(() => mapScale(page)).toBeCloseTo(s0 * 1.5, 2);
  await mapReady(page);
  const v1 = await viewBox(page);
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await viewBox(page))[0]).toBeLessThan(v1[0]!);
  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await viewBox(page))[1]).toBeGreaterThan(v1[1]!);
  await page.keyboard.press('-');
  await expect.poll(() => mapScale(page)).toBeCloseTo(s0, 2);
  await page.keyboard.press('0');
  await mapReady(page);
  const v2 = await viewBox(page);
  for (let i = 0; i < 4; i++) expect(v2[i]).toBeCloseTo(v0[i]!, 0);

  // Tab sigue recorriendo las líneas del mapa: las teclas del mapa no lo bloquean.
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveAttribute('aria-label', /Línea 1/);
  expect(browserName).toBeTruthy();
});

/** Gesto de trackpad (pellizco = rueda con Ctrl) sobre un punto; devuelve la escala más extrema durante el gesto. */
async function trackpadPinch(page: Page, at: { x: number; y: number }, deltaY: number, steps: number) {
  return page.evaluate(
    async ({ at, deltaY, steps }) => {
      const viewport = document.querySelector('[data-map-viewport]')!;
      const map = document.querySelector<HTMLElement>('[data-map]')!;
      const scales: number[] = [];
      for (let i = 0; i < steps; i++) {
        viewport.dispatchEvent(
          new WheelEvent('wheel', { deltaY, ctrlKey: true, clientX: at.x, clientY: at.y, bubbles: true, cancelable: true }),
        );
        scales.push(Number(map.dataset['scale']));
        await new Promise((r) => setTimeout(r, 16));
      }
      return deltaY > 0 ? Math.min(...scales) : Math.max(...scales);
    },
    { at, deltaY, steps },
  );
}

test.describe('límites de zoom', () => {
  test('al alejar de más el mapa cede como liga, no se desplaza y vuelve al límite', async ({ page }) => {
    await page.goto('/EmilioJimenez/es/');
    await mapReady(page);
    const zoomOut = page.getByRole('button', { name: 'Alejar' });
    await expect(zoomOut).toBeDisabled();
    const s0 = await mapScale(page);
    const v0 = await viewBox(page);

    const corner = await mapPoint(page, 0.95, 0.1);
    const extreme = await trackpadPinch(page, corner, 40, 12);
    expect(extreme).toBeLessThan(s0 * 0.97);
    expect(extreme).toBeGreaterThan(s0 / Math.exp(0.18) - 0.01);

    await expect.poll(() => mapScale(page)).toBeCloseTo(s0, 2);
    await mapReady(page);
    const v1 = await viewBox(page);
    for (let i = 0; i < 4; i++) expect(v1[i]).toBeCloseTo(v0[i]!, 0);
  });

  test('al acercar de más también regresa al máximo sin desplazarse', async ({ page }) => {
    await page.goto('/EmilioJimenez/es/');
    await mapReady(page);
    const zoomIn = page.getByRole('button', { name: 'Acercar' });
    for (let i = 0; i < 8 && (await zoomIn.isEnabled()); i++) {
      await zoomIn.click();
      await mapReady(page);
    }
    const max = await mapScale(page);
    const v0 = await viewBox(page);
    const corner = await mapPoint(page, 0.1, 0.9);
    expect(await trackpadPinch(page, corner, -40, 12)).toBeGreaterThan(max * 1.03);
    await expect.poll(() => mapScale(page)).toBeCloseTo(max, 2);
    await mapReady(page);
    const v1 = await viewBox(page);
    for (let i = 0; i < 4; i++) expect(v1[i]).toBeCloseTo(v0[i]!, 0);
  });

  test('el zoom out máximo deja las etiquetas legibles', async ({ page }) => {
    await page.goto('/EmilioJimenez/es/');
    await mapReady(page);
    await page.getByRole('button', { name: 'Encuadrar mapa' }).click();
    await mapReady(page);
    expect(await mapScale(page)).toBeGreaterThanOrEqual(0.55);
    await expect(page.locator('.stn .lbl text').first()).toHaveCSS('opacity', '1');
  });
});

test.describe('táctil', () => {
  test.skip(({ isMobile }) => !isMobile, 'Solo móvil');

  test('arrastrar con el dedo mueve el mapa sin navegar ni desplazar la página', async ({ page }) => {
    await page.goto('/EmilioJimenez/es/');
    await mapReady(page);
    const before = await viewBox(page);
    const startY = await page.evaluate(() => window.scrollY);
    const p = await mapPoint(page);
    await syntheticDrag(page, p, -60, 40);
    await expect(page).toHaveURL('/EmilioJimenez/es/');
    const after = await viewBox(page);
    expect(after[0]).toBeGreaterThan(before[0]!);
    expect(after[1]).toBeLessThan(before[1]!);
    expect(await page.evaluate(() => window.scrollY)).toBe(startY);
    await expect(page.locator('[data-map-viewport]')).toHaveCSS('touch-action', 'none');
    await expect(page.locator('.legend')).not.toHaveCSS('touch-action', 'none');
  });

  test('arrastrar con un dedo sigue moviendo el mapa aunque un hijo pierda captura implícita', async ({ page }) => {
    await page.goto('/EmilioJimenez/es/');
    await mapReady(page);
    const before = await viewBox(page);
    const p = await mapPoint(page);
    await page.evaluate(({ x, y }) => {
      const bg = document.querySelector<SVGElement>('.map-bg')!;
      const opts = { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true };
      bg.dispatchEvent(new PointerEvent('pointerdown', { ...opts, clientX: x, clientY: y }));
      bg.dispatchEvent(new PointerEvent('pointermove', { ...opts, clientX: x - 10, clientY: y }));
      // Simula el lostpointercapture que dispara el hijo cuando viewport toma la captura.
      bg.dispatchEvent(new PointerEvent('lostpointercapture', { ...opts, clientX: x - 10, clientY: y }));
      for (let i = 2; i <= 8; i++) {
        bg.dispatchEvent(new PointerEvent('pointermove', { ...opts, clientX: x - 10 * i, clientY: y }));
      }
      bg.dispatchEvent(new PointerEvent('pointerup', { ...opts, clientX: x - 80, clientY: y }));
    }, p);
    const after = await viewBox(page);
    expect(after[0]! - before[0]!).toBeGreaterThan(60);
  });

  test('la tabla de líneas empieza colapsada en móvil y se despliega al pulsarla', async ({ page }) => {
    await page.goto('/EmilioJimenez/es/');
    await mapReady(page);
    const toggle = page.locator('[data-legend-toggle]');
    const body = page.locator('#legend-body');
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(body).toBeHidden();
    const mapHeight = (await page.locator('[data-map]').boundingBox())!.height;
    expect(mapHeight).toBeGreaterThan(400);

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(body).toBeVisible();

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(body).toBeHidden();
  });

  test('un toque en una estación navega', async ({ page }) => {
    await page.goto('/EmilioJimenez/es/sobre-mi/');
    await mapReady(page);
    await page.getByRole('link', { name: /^Mi historia, estación 2 de 4/ }).locator('.dot').tap();
    await expect(page).toHaveURL('/EmilioJimenez/es/sobre-mi/historia/');
  });

  test('pellizcar acerca el mapa (CDP)', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Los eventos táctiles por CDP solo existen en Chromium');
    await page.goto('/EmilioJimenez/es/');
    await mapReady(page);
    const s0 = await mapScale(page);
    const c = await mapPoint(page);
    const cdp = await page.context().newCDPSession(page);
    const touch = (d: number) => [
      { x: c.x - d, y: c.y, id: 1 },
      { x: c.x + d, y: c.y, id: 2 },
    ];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touch(30) });
    for (let d = 35; d <= 90; d += 5) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touch(d) });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => mapScale(page)).toBeGreaterThan(s0 * 2);
    await expect(page).toHaveURL('/EmilioJimenez/es/');
  });
});
