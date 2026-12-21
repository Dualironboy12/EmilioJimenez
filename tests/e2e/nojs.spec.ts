import { expect, test } from '@playwright/test';

test.use({ javaScriptEnabled: false });

test('sin JavaScript la leyenda, el índice y el panel funcionan', async ({ page }) => {
  await page.goto('/EmilioJimenez/es/');
  await expect(page.locator('html')).toHaveClass(/no-js/);
  await expect(page.locator('.map-controls')).toBeHidden();
  await expect(page.locator('[data-theme-toggle]')).toBeHidden();

  await page.locator('.legend').getByRole('link', { name: /Sobre mí/ }).click();
  await expect(page).toHaveURL('/EmilioJimenez/es/sobre-mi/');
  await page.locator('[data-index-station="historia"]').click();
  await expect(page).toHaveURL('/EmilioJimenez/es/sobre-mi/historia/');
  await page.getByRole('link', { name: /Siguiente: Habilidades/ }).click();
  await expect(page).toHaveURL('/EmilioJimenez/es/sobre-mi/habilidades/');
});

test('sin JavaScript los enlaces del mapa funcionan', async ({ page }) => {
  await page.goto('/EmilioJimenez/es/sobre-mi/');
  await page.getByRole('link', { name: /^¿Quién soy\?, estación 1 de 4/ }).locator('.dot').click();
  await expect(page).toHaveURL('/EmilioJimenez/es/sobre-mi/quien-soy/');
  await expect(page.locator('[data-age]')).toHaveText(/^\d{2}$/);
});

test('sin JavaScript cada enlace del mapa apunta a una página existente', async ({ page, request }) => {
  await page.goto('/EmilioJimenez/es/');
  const hrefs = await page.locator('[data-map-svg] a').evaluateAll((els) => els.map((a) => a.getAttribute('href') ?? ''));
  expect(hrefs.length).toBeGreaterThan(5);
  for (const href of new Set(hrefs)) expect((await request.get(href)).status(), href).toBe(200);
});
