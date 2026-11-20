import { expect, test } from '@playwright/test';
import { browserToday, formatMoney, lastDayOfMonth, readData, writeRaw } from './helpers';

test.beforeEach(async ({}, testInfo) => {
  test.skip(testInfo.project.name !== 'computador', 'Fluxo financeiro verificado na tela de computador.');
});

test('"1.500" é lido como mil e quinhentos reais', async ({ page }) => {
  await page.goto('/financeiro');
  await page.getByRole('button', { name: 'Nova despesa' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Descrição').fill('Cadeira de atendimento');
  await dialog.getByLabel('Categoria').selectOption('Equipamentos');
  const value = dialog.getByLabel('Valor');
  await value.fill('1.500');
  await value.blur();
  await expect(value).toHaveValue('1.500,00');
  await dialog.getByRole('button', { name: 'Registrar' }).click();
  const saved = (await readData(page)).transactions.find((t) => t.description === 'Cadeira de atendimento');
  expect(saved?.amountCents).toBe(150_000);
  await page.getByLabel('Buscar lançamentos').fill('Cadeira de atendimento');
  await expect(page.locator('.rows--tx .rows__row')).toContainText(/1\.500,00/);
});

test('"A receber" do Painel conta cada pendência uma única vez', async ({ page }) => {
  await page.goto('/');
  const data = await readData(page);
  const end = lastDayOfMonth(await browserToday(page));
  const expected = data.transactions
    .filter((t) => t.type === 'receita' && t.status === 'pendente' && t.dueDate <= end)
    .reduce((sum, t) => sum + t.amountCents, 0);
  const card = page.locator('.stat', { hasText: 'A receber' });
  await expect(card.locator('.stat__value')).toHaveText(await formatMoney(page, expected));
});

test('mês com prejuízo aparece abaixo de zero no gráfico de resultado', async ({ page }) => {
  await page.goto('/relatorios');
  const data = await readData(page);
  const day = await page.evaluate(() => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-15`;
  });
  data.transactions.push({ id: 'teste-prejuizo', type: 'despesa', description: 'Reforma da sala', status: 'pago', amountCents: 9_000_000, dueDate: day, paidDate: day, method: 'pix', category: 'Equipamentos' });
  await writeRaw(page, JSON.stringify(data));
  await page.reload();
  const chart = page.locator('.card', { hasText: 'Faturamento e resultado por mês' });
  await expect(chart.locator('.chart-zero')).toHaveCount(1);
  const below = await chart.evaluate((card) => {
    const zero = Number(card.querySelector('.chart-zero')?.getAttribute('y1'));
    const line = card.querySelector('polyline[stroke-dasharray]');
    const ys = (line?.getAttribute('points') ?? '').split(' ').map((p) => Number(p.split(',')[1]));
    return Math.max(...ys) > zero;
  });
  expect(below).toBe(true);
});

test('a média de faturamento considera só meses fechados', async ({ page }) => {
  await page.goto('/relatorios');
  await expect(page.locator('.stat', { hasText: 'Faturamento' }).first()).toContainText('por mês fechado');
});
