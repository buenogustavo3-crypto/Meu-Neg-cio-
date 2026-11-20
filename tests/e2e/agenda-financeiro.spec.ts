import { expect, test, type Page } from '@playwright/test';
import { readData } from './helpers';

test.beforeEach(async ({}, testInfo) => {
  test.skip(testInfo.project.name !== 'computador', 'Fluxo verificado na tela de computador.');
});

/** Abre o primeiro atendimento em aberto, conclui com Pix e devolve como encontrá-lo de novo. */
async function completeFirstOpenAppointment(page: Page): Promise<{ client: string; time: string }> {
  await page.goto('/agenda');
  await page.getByRole('radio', { name: 'Lista' }).click();
  await page.getByRole('button', { name: 'A atender' }).click();
  const item = page.locator('.timeline__item').first();
  const client = (await item.locator('.timeline__body strong').innerText()).trim();
  const time = (await item.locator('.timeline__time').innerText()).trim().slice(0, 5);
  await item.click();
  await page.getByRole('button', { name: 'Concluir e receber' }).click();
  await page.getByRole('radio', { name: 'Pix' }).click();
  await page.getByRole('button', { name: 'Confirmar recebimento' }).click();
  await expect(page.getByRole('dialog').getByText('Recebido · Pix')).toBeVisible();
  return { client, time };
}

test('atendimento recebido não fica com valor diferente do lançamento', async ({ page }) => {
  await completeFirstOpenAppointment(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Editar' }).click();
  const form = page.getByRole('dialog').last();
  await expect(form.getByLabel('Valor')).toBeDisabled();
  await expect(form).toContainText('Valor já recebido');

  const data = await readData(page);
  const linked = data.appointments.filter((a) => a.transactionId);
  for (const a of linked) {
    const tx = data.transactions.find((t) => t.id === a.transactionId);
    expect(tx?.amountCents).toBe(a.priceCents);
  }
});

test('mudar o valor no Financeiro atualiza o atendimento', async ({ page }) => {
  const { client } = await completeFirstOpenAppointment(page);
  await page.keyboard.press('Escape');
  await page.goto('/financeiro');
  await page.getByLabel('Buscar lançamentos').fill(client);
  const row = page.locator('.rows--tx .rows__row', { hasText: 'Pix' }).first();
  await row.getByRole('button', { name: 'Editar lançamento' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('recebimento de um atendimento');
  await dialog.getByLabel('Valor').fill('333,00');
  await dialog.getByRole('button', { name: 'Salvar alterações' }).click();
  const data = await readData(page);
  const tx = data.transactions.find((t) => t.amountCents === 33_300 && t.appointmentId);
  const appt = data.appointments.find((a) => a.id === tx?.appointmentId);
  expect(appt?.priceCents).toBe(33_300);
});

test('excluir o lançamento permite registrar o recebimento de novo', async ({ page }) => {
  const { client, time } = await completeFirstOpenAppointment(page);
  await page.keyboard.press('Escape');
  await page.goto('/financeiro');
  await page.getByLabel('Buscar lançamentos').fill(client);
  await page.locator('.rows--tx .rows__row', { hasText: 'Pix' }).first().getByRole('button', { name: 'Excluir lançamento' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();

  await page.goto('/agenda');
  await page.getByRole('radio', { name: 'Lista' }).click();
  await page.locator('.timeline__item', { hasText: client }).filter({ hasText: time }).first().click();
  const detail = page.getByRole('dialog');
  await expect(detail).toContainText('Nenhum lançamento no Financeiro está ligado a este atendimento');
  await detail.getByRole('button', { name: 'Registrar recebimento' }).click();
  await page.getByRole('radio', { name: 'Dinheiro' }).click();
  await page.getByRole('button', { name: 'Confirmar recebimento' }).click();
  await expect(detail).toContainText('Recebido · Dinheiro');

  const data = await readData(page);
  const counts = new Map<string, number>();
  for (const t of data.transactions) if (t.appointmentId) counts.set(t.appointmentId, (counts.get(t.appointmentId) ?? 0) + 1);
  expect([...counts.values()].every((n) => n === 1)).toBe(true);
});
