import { expect, test } from '@playwright/test';
import { mapReady, openLegend, seedStorage } from './helpers';

test.beforeEach(async ({ page }) => {
  await seedStorage(page);
});

test('recorrer Sobre mí desde la leyenda', async ({ page }) => {
  await page.goto('/EmilioJimenez/es/');
  await mapReady(page);
  await openLegend(page);
  await page.locator('.legend').getByRole('link', { name: /Sobre mí/ }).click();
  await expect(page).toHaveURL('/EmilioJimenez/es/sobre-mi/');
  await expect(page.getByRole('heading', { level: 1, name: 'Sobre mí' })).toBeVisible();

  await page.locator('[data-index-station="quien-soy"]').click();
  await expect(page).toHaveURL('/EmilioJimenez/es/sobre-mi/quien-soy/');
  await expect(page.getByRole('heading', { level: 1, name: '¿Quién soy?' })).toBeVisible();
  await expect(page.locator('[data-age]')).toHaveText(/^\d{2}$/);
});

test('abrir una estación desde el mapa', async ({ page }) => {
  await page.goto('/EmilioJimenez/es/');
  await mapReady(page);
  await page.getByRole('link', { name: /^Habilidades, estación 3 de 4/ }).locator('.dot').click();
  await expect(page).toHaveURL('/EmilioJimenez/es/sobre-mi/habilidades/');
  await expect(page.locator('.stn.is-current')).toHaveAttribute('data-station', 'habilidades');
});

test('las líneas pendientes aparecen como Próximamente y no son clicables', async ({ page }) => {
  await page.goto('/EmilioJimenez/es/');
  await mapReady(page);
  await openLegend(page);
  const unpublished = page.locator('.legend [data-published="false"]');
  await expect(unpublished).toHaveCount(5);
  await expect(unpublished.first()).toContainText('Próximamente');
  await expect(page.locator('.legend [data-published="false"] a')).toHaveCount(0);
});

test('las tareas también funcionan en inglés', async ({ page }) => {
  await page.goto('/EmilioJimenez/en/');
  await mapReady(page);
  await openLegend(page);
  await expect(page.locator('.legend [data-published="false"]').first()).toContainText('Coming soon');
  await page.locator('.legend').getByRole('link', { name: /About me/ }).click();
  await page.locator('[data-index-station="habilidades"]').click();
  await expect(page).toHaveURL('/EmilioJimenez/en/about/skills/');
  await expect(page.getByRole('heading', { level: 1, name: 'Skills' })).toBeVisible();
});
