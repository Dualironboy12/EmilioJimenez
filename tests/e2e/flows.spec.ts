import { expect, test } from '@playwright/test';
import { mapReady, openLegend, seedStorage } from './helpers';

test.beforeEach(async ({ page }) => {
  await seedStorage(page);
});

test('encontrar una certificación desde la leyenda', async ({ page }) => {
  await page.goto('/EmilioJimenez/es/');
  await mapReady(page);
  await openLegend(page);
  await page.locator('.legend').getByRole('link', { name: /Educación/ }).click();
  await expect(page).toHaveURL('/EmilioJimenez/es/educacion/');
  await expect(page.getByRole('heading', { level: 1, name: 'Educación' })).toBeVisible();

  await page.locator('[data-index-station="certificaciones"]').click();
  await expect(page).toHaveURL('/EmilioJimenez/es/educacion/certificaciones/');
  await expect(page.getByRole('heading', { level: 1, name: 'Certificaciones' })).toBeVisible();
  const links = page.locator('.station .links a');
  await expect(links).toHaveCount(3);
  await expect(links.first()).toHaveAttribute('target', '_blank');
  await expect(links.first()).toHaveAttribute('rel', /noopener/);
});

test('abrir un proyecto desde el mapa', async ({ page }) => {
  await page.goto('/EmilioJimenez/es/');
  await mapReady(page);
  await page.getByRole('link', { name: /^Destacados, estación 1 de 4/ }).locator('.dot').click();
  await expect(page).toHaveURL('/EmilioJimenez/es/proyectos/destacados/');
  await expect(page.locator('.stn.is-current')).toHaveAttribute('data-station', 'destacados');

  await page.getByRole('link', { name: /Proyecto Alfa/ }).click();
  await expect(page).toHaveURL('/EmilioJimenez/es/proyectos/destacados/proyecto-alfa/');
  await expect(page.getByRole('heading', { level: 1, name: /Proyecto Alfa/ })).toBeVisible();
  await expect(page.locator('.strip [aria-current="location"]')).toContainText('Destacados');
});

test('contactar: copiar el correo y abrir la app de correo', async ({ page, context, browserName }) => {
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/EmilioJimenez/es/');
  await mapReady(page);
  await openLegend(page);
  await page.locator('.legend').getByRole('link', { name: /Contacto/ }).click();
  await page.locator('[data-index-station="correo"]').click();
  await expect(page).toHaveURL('/EmilioJimenez/es/contacto/correo/');

  await expect(page.getByRole('link', { name: 'Abrir en mi correo' })).toHaveAttribute('href', 'mailto:hola@dominio-de-muestra.com');
  await page.getByRole('button', { name: 'Copiar correo' }).click();
  // Sin permiso de portapapeles se muestra el correo para copiarlo a mano.
  await expect(page.locator('[data-copy-status]')).toHaveText(/Correo copiado|hola@dominio-de-muestra\.com/);
  if (browserName === 'chromium') {
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('hola@dominio-de-muestra.com');
  }
});

test('volver de un artículo a su categoría', async ({ page }) => {
  await page.goto('/EmilioJimenez/es/blog/articulos/portafolio-como-mapa-de-metro/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.locator('.reading .back').click();
  await expect(page).toHaveURL('/EmilioJimenez/es/blog/articulos/');
  await expect(page.getByRole('heading', { level: 1, name: 'Artículos' })).toBeVisible();
  await mapReady(page);
  await expect(page.locator('.stn.is-current')).toHaveAttribute('data-station', 'articulos');
});

test('las tareas también funcionan en inglés', async ({ page }) => {
  await page.goto('/EmilioJimenez/en/');
  await mapReady(page);
  await openLegend(page);
  await page.locator('.legend').getByRole('link', { name: /Education/ }).click();
  await page.locator('[data-index-station="certificaciones"]').click();
  await expect(page).toHaveURL('/EmilioJimenez/en/education/certifications/');
  await expect(page.getByRole('heading', { level: 1, name: 'Certifications' })).toBeVisible();
});
