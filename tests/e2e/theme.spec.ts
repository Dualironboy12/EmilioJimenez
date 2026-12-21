import { expect, test, type Page } from '@playwright/test';
import { openLegend, seedStorage } from './helpers';

/** Registra el tema que tiene la página en el momento en que aparece el `<body>`, antes de pintar nada. */
async function themeAtFirstPaint(page: Page) {
  await page.addInitScript(() => {
    const record = () => {
      if (document.body && !('__firstTheme' in window)) {
        (window as unknown as { __firstTheme: string | undefined }).__firstTheme = document.documentElement.dataset['theme'];
      }
    };
    new MutationObserver(record).observe(document, { childList: true, subtree: true });
  });
}

const firstTheme = (page: Page) => page.evaluate(() => (window as unknown as { __firstTheme?: string }).__firstTheme);

test('sigue el tema del sistema sin destello', async ({ page }) => {
  await seedStorage(page);
  await themeAtFirstPaint(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/EmilioJimenez/es/');
  expect(await firstTheme(page)).toBe('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveClass(/\bjs\b/);
});

test('la preferencia manual gana al sistema y persiste', async ({ page }) => {
  await seedStorage(page);
  await themeAtFirstPaint(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/EmilioJimenez/es/');
  const toggle = page.locator('[data-theme-toggle]');
  await expect(toggle).toHaveAccessibleName('Tema oscuro');
  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(toggle).toHaveAccessibleName('Tema claro');

  await page.reload();
  expect(await firstTheme(page)).toBe('dark');

  // La navegación con ClientRouter conserva el tema.
  await openLegend(page);
  await page.locator('.legend').getByRole('link', { name: /Contacto/ }).click();
  await expect(page).toHaveURL('/EmilioJimenez/es/contacto/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  // El cambio de idioma recarga la página y también lo conserva.
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL('/EmilioJimenez/en/contact/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('[data-theme-toggle]')).toHaveAccessibleName('Light theme');
});

test('los colores cambian con el tema', async ({ page }) => {
  await seedStorage(page, { theme: 'dark' });
  await page.goto('/EmilioJimenez/es/');
  const bgDark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.locator('[data-theme-toggle]').click();
  const bgLight = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bgDark).not.toBe(bgLight);
});
