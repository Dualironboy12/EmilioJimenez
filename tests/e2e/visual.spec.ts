import { expect, test } from '@playwright/test';
import { mapReady, seedStorage } from './helpers';

const PAGES = [
  ['central', '/EmilioJimenez/es/'],
  ['linea', '/EmilioJimenez/es/educacion/'],
  ['estacion', '/EmilioJimenez/es/contacto/correo/'],
  ['lectura', '/EmilioJimenez/es/proyectos/destacados/proyecto-alfa/'],
] as const;

// Las capturas de referencia se generan en Chromium (escritorio y Pixel 7); el resto de motores difiere en el suavizado de fuentes.
test.skip(({ browserName }) => browserName !== 'chromium', 'Referencias visuales solo en Chromium');

for (const theme of ['light', 'dark'] as const) {
  for (const [name, url] of PAGES) {
    test(`${name} · ${theme}`, async ({ page }) => {
      await seedStorage(page, { theme, trains: 'paused' });
      await page.goto(url);
      if (await page.locator('[data-map]').count()) await mapReady(page);
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot(`${name}-${theme}.png`, { fullPage: false });
    });
  }
}
