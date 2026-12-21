import { expect, test } from '@playwright/test';

test.use({ javaScriptEnabled: false });

test('sin JavaScript la leyenda, el índice y el panel funcionan', async ({ page }) => {
  await page.goto('/EmilioJimenez/es/');
  await expect(page.locator('html')).toHaveClass(/no-js/);
  await expect(page.locator('.map-controls')).toBeHidden();
  await expect(page.locator('[data-theme-toggle]')).toBeHidden();

  await page.locator('.legend').getByRole('link', { name: /Educación/ }).click();
  await expect(page).toHaveURL('/EmilioJimenez/es/educacion/');
  await page.locator('[data-index-station="certificaciones"]').click();
  await expect(page).toHaveURL('/EmilioJimenez/es/educacion/certificaciones/');
  await page.getByRole('link', { name: /Siguiente: Cursos/ }).click();
  await expect(page).toHaveURL('/EmilioJimenez/es/educacion/cursos/');
});

test('sin JavaScript los enlaces del mapa funcionan', async ({ page }) => {
  await page.goto('/EmilioJimenez/es/proyectos/');
  await page.getByRole('link', { name: /^Destacados, estación 1 de 4/ }).locator('.dot').click();
  await expect(page).toHaveURL('/EmilioJimenez/es/proyectos/destacados/');
  await page.getByRole('link', { name: /Proyecto Alfa/ }).click();
  await expect(page).toHaveURL('/EmilioJimenez/es/proyectos/destacados/proyecto-alfa/');
  await page.locator('.reading .back').click();
  await expect(page).toHaveURL('/EmilioJimenez/es/proyectos/destacados/');
});

test('sin JavaScript cada enlace del mapa apunta a una página existente', async ({ page, request }) => {
  await page.goto('/EmilioJimenez/es/');
  const hrefs = await page.locator('[data-map-svg] a').evaluateAll((els) => els.map((a) => a.getAttribute('href') ?? ''));
  expect(hrefs.length).toBeGreaterThan(30);
  for (const href of new Set(hrefs)) expect((await request.get(href)).status(), href).toBe(200);
});

test('sin JavaScript la estación muestra el correo sin botón de copiar', async ({ page }) => {
  await page.goto('/EmilioJimenez/es/contacto/correo/');
  await expect(page.getByText('hola@dominio-de-muestra.com').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copiar correo' })).toBeHidden();
  await expect(page.getByRole('link', { name: 'Abrir en mi correo' })).toBeVisible();
});
