import { expect, test } from '@playwright/test';

const SCREENS = [
  ['/', 'Olá'],
  ['/agenda', 'Agenda'],
  ['/clientes', 'Clientes'],
  ['/servicos', 'Serviços'],
  ['/financeiro', 'Financeiro'],
  ['/relatorios', 'Relatórios'],
  ['/configuracoes', 'Configurações'],
] as const;

test('todas as telas abrem sem erros e sem rolagem lateral', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const [path, title] of SCREENS) {
    await page.goto(path);
    await expect(page.locator('.page-head__title')).toContainText(title);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
});

test('o menu navega por endereços normais e o botão voltar funciona', async ({ page }, testInfo) => {
  await page.goto('/');
  if (testInfo.project.name === 'celular') await page.getByRole('button', { name: 'Abrir menu' }).click();
  await page.getByRole('link', { name: 'Clientes' }).click();
  await expect(page).toHaveURL(/\/clientes$/);
  await expect(page.locator('.page-head__title')).toHaveText('Clientes');
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('.page-head__title')).toContainText('Olá');
});

test('links antigos da versão 0.1 (/#clientes) continuam funcionando', async ({ page }) => {
  await page.goto('/#clientes');
  await expect(page).toHaveURL(/\/clientes$/);
  await expect(page.locator('.page-head__title')).toHaveText('Clientes');
});

test('o retorno do login (#access_token) não é confundido com uma tela', async ({ page }) => {
  await page.goto('/#access_token=teste&type=recovery');
  await expect(page.locator('.page-head__title')).toContainText('Olá');
});

test('endereço desconhecido mostra "Página não encontrada"', async ({ page }) => {
  await page.goto('/nao-existe');
  await expect(page.locator('.page-head__title')).toHaveText('Página não encontrada');
  await page.getByRole('button', { name: 'Ir para o Painel' }).click();
  await expect(page).toHaveURL(/\/$/);
});
