/**
 * Regressão dos fluxos que já funcionavam na versão 0.1 (auditada em 10/11/2026).
 * Garante que a evolução do produto não quebra o que estava pronto.
 */
import { expect, test } from '@playwright/test';
import { readData } from './helpers';

test.beforeEach(async ({ context }, testInfo) => {
  test.skip(testInfo.project.name !== 'computador', 'Fluxos completos verificados na tela de computador.');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
});

test('cadastro de cliente valida, aplica máscara de telefone e aparece na busca', async ({ page }) => {
  await page.goto('/clientes');
  await page.getByRole('button', { name: 'Novo cliente' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Cadastrar cliente' }).click();
  await expect(dialog.locator('.field__error')).toHaveCount(2);
  await dialog.getByLabel('Nome completo').fill('Joana Teste Silva');
  await dialog.getByLabel('Telefone / WhatsApp').fill('41988887777');
  await dialog.getByRole('button', { name: 'Cadastrar cliente' }).click();
  await page.getByLabel('Buscar clientes').fill('joana teste');
  await expect(page.locator('.rows__row')).toHaveCount(1);
  await expect(page.locator('.rows__row')).toContainText('(41) 98888-7777');
});

test('agendamento avisa conflito, entra no histórico e conclui com recebimento', async ({ page }) => {
  await page.goto('/clientes');
  await page.locator('.rows__row').first().click();
  const detail = page.getByRole('dialog');
  const historyBefore = await detail.locator('.history__item').count();
  await detail.getByRole('button', { name: 'Agendar', exact: true }).click();
  const form = page.getByRole('dialog').last();
  await form.getByLabel('Serviço').selectOption({ index: 1 });
  const nextWorkday = await page.evaluate(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    if (d.getDay() === 0) d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  await form.getByLabel('Data').fill(nextWorkday);
  await form.getByLabel('Início').fill('07:00');
  await form.getByRole('button', { name: 'Agendar', exact: true }).click();
  await expect(form.locator('.notice--bad')).toContainText('Fora do horário');
  await form.getByRole('button', { name: 'Agendar mesmo assim' }).click();
  await expect(detail.locator('.history__item')).toHaveCount(Math.min(historyBefore + 1, 12));

  await detail.locator('.history__item', { hasText: '07:00' }).click();
  await page.getByRole('button', { name: 'Concluir e receber' }).click();
  await page.getByRole('radio', { name: 'Dinheiro' }).click();
  await page.getByRole('button', { name: 'Confirmar recebimento' }).click();
  await expect(page.getByRole('dialog').last()).toContainText('Recebido · Dinheiro');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('baixa de conta vencida tira a conta da lista de vencidas', async ({ page }) => {
  await page.goto('/financeiro');
  await page.getByRole('button', { name: /Vencidas/ }).click();
  const rows = page.locator('.rows--tx .rows__row');
  const before = await rows.count();
  expect(before).toBeGreaterThan(0);
  await rows.first().locator('.cell-actions .btn--secondary').click();
  await page.getByRole('button', { name: /Confirmar (pagamento|recebimento)/ }).click();
  await expect(rows).toHaveCount(before - 1);
});

test('nova despesa com centavos aparece na busca com o valor certo', async ({ page }) => {
  await page.goto('/financeiro');
  await page.getByRole('button', { name: 'Nova despesa' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Descrição').fill('Compra de toalhas');
  await dialog.getByLabel('Categoria').selectOption('Materiais e insumos');
  await dialog.getByLabel('Valor').fill('235,90');
  await dialog.getByRole('button', { name: 'Registrar' }).click();
  await page.getByLabel('Buscar lançamentos').fill('toalhas');
  await expect(page.locator('.rows--tx .rows__row')).toHaveCount(1);
  await expect(page.locator('.rows--tx .rows__row')).toContainText('235,90');
  const saved = (await readData(page)).transactions.find((t) => t.description === 'Compra de toalhas');
  expect(saved?.amountCents).toBe(23_590);
});

test('horários de atendimento: valida fechamento antes da abertura e salva', async ({ page }) => {
  await page.goto('/configuracoes');
  await page.getByRole('button', { name: 'Horários' }).click();
  const closing = page.getByLabel('Fechamento Segunda-feira');
  await closing.fill('08:00');
  await expect(page.getByText('O fechamento precisa ser depois da abertura.')).toBeVisible();
  await closing.fill('20:00');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('.save-bar')).toContainText('Tudo salvo');
});

test('tema escuro é aplicado e continua depois de recarregar', async ({ page }) => {
  await page.goto('/configuracoes');
  await page.getByRole('button', { name: 'Aparência' }).click();
  await page.getByRole('radio', { name: /Escuro/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('relatórios: período de 12 meses e tabela copiada para planilha', async ({ page }) => {
  await page.goto('/relatorios');
  await page.getByRole('radio', { name: '12 meses' }).click();
  await expect(page.locator('.table tbody tr')).toHaveCount(12);
  await page.getByRole('button', { name: 'Copiar tabela' }).click();
  const csv = await page.evaluate(() => navigator.clipboard.readText());
  expect(csv.startsWith('Mês;')).toBe(true);
  expect(csv.split('\n').length).toBe(13);
});

test('agenda: visões em lista e semana, e clique em horário livre abre agendamento', async ({ page }) => {
  await page.goto('/agenda');
  await page.getByRole('radio', { name: 'Lista' }).click();
  await expect(page.locator('.agenda-list__day').first()).toBeVisible();
  await page.getByRole('radio', { name: 'Semana' }).click();
  const column = page.locator('.cal-col__body').last();
  const box = await column.boundingBox();
  await column.click({ position: { x: 20, y: (box?.height ?? 100) - 10 } });
  await expect(page.getByRole('dialog')).toContainText('Novo agendamento');
});

test('backup copiado contém os dados e pode ser restaurado', async ({ page }) => {
  await page.goto('/configuracoes');
  await page.getByRole('button', { name: 'Dados e backup' }).click();
  await page.getByRole('button', { name: 'Copiar backup' }).click();
  const backup = await page.evaluate(() => navigator.clipboard.readText());
  expect(JSON.parse(backup).schemaVersion).toBe(2);
  const clients = (await readData(page)).clients.length;

  await page.getByRole('button', { name: 'Começar do zero' }).click();
  await page.getByRole('button', { name: 'Apagar e começar do zero' }).click();
  await expect.poll(async () => (await readData(page)).clients.length).toBe(0);

  // Cola de verdade (Ctrl+V), como a pessoa faz. O `fill` do Playwright fica lento demais com
  // textos deste tamanho (mais de 400 mil caracteres); a colagem real leva menos de um segundo.
  const area = page.getByLabel('Ou cole o backup aqui');
  await area.focus();
  await page.keyboard.press('ControlOrMeta+V');
  await expect.poll(() => area.evaluate((el) => (el as HTMLTextAreaElement).value.length)).toBe(backup.length);
  await page.getByRole('button', { name: 'Restaurar backup colado' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Restaurar backup' }).click();
  await expect.poll(async () => (await readData(page)).clients.length).toBe(clients);
});
