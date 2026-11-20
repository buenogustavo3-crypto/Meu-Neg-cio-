import { expect, test } from '@playwright/test';

test('uma falha numa tela fica isolada e o restante continua funcionando', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'computador', 'Verificado na tela de computador.');
  // Simula uma falha só nos gráficos (que medem a própria largura): o Painel quebra, o resto não.
  await page.addInitScript(() => {
    (window as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
      constructor() {
        throw new Error('Falha simulada para teste');
      }
    };
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Algo deu errado em a tela Painel' })).toBeVisible();
  await page.getByRole('link', { name: 'Clientes' }).click();
  await expect(page.locator('.page-head__title')).toHaveText('Clientes');
  await expect(page.locator('.rows__row').first()).toBeVisible();
});
