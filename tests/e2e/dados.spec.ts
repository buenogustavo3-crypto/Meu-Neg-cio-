import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { DATA_KEY, readData, writeRaw } from './helpers';

const V01_SAMPLE = readFileSync(new URL('../../src/data/fixtures/backup-v0.1-amostra.json', import.meta.url), 'utf8');

test.beforeEach(async ({}, testInfo) => {
  test.skip(testInfo.project.name !== 'computador', 'Proteção de dados verificada na tela de computador.');
});

test('backup malformado é recusado e o aplicativo continua funcionando', async ({ page }) => {
  await page.goto('/configuracoes');
  await page.getByRole('button', { name: 'Dados e backup' }).click();
  const malformed = JSON.stringify({ schemaVersion: 2, meta: { origin: 'demo', createdAt: '2026-11-20T10:00:00Z' }, clients: [{ id: 'a', name: 'X' }], services: [], appointments: [], transactions: [], settings: {} });
  await page.locator('input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(malformed) });
  await expect(page.getByText('formato inválido')).toBeVisible();
  await expect(page.getByText(/Detalhes técnicos/)).toBeVisible();
  await page.goto('/clientes');
  await expect(page.locator('.rows__row').first()).toBeVisible();
});

test('dados salvos que não abrem levam à recuperação, sem apagar nada', async ({ page }) => {
  await page.goto('/');
  const broken = '{"schemaVersion":2,"clients":[{"id":';
  await writeRaw(page, broken);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Não foi possível abrir seus dados' })).toBeVisible();
  expect(await page.evaluate((k) => localStorage.getItem(k), DATA_KEY)).toBe(broken);

  await page.getByRole('button', { name: 'Usar dados de demonstração' }).click();
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.locator('.page-head__title')).toContainText('Olá');
  const quarantine = await page.evaluate(() => JSON.parse(localStorage.getItem('meu-negocio:quarentena') ?? '{}'));
  expect(quarantine.raw).toBe(broken);
});

test('dados da versão 0.1 são atualizados com aviso e cópia da versão anterior', async ({ page }) => {
  await page.goto('/');
  await writeRaw(page, V01_SAMPLE);
  await page.reload();
  await expect(page.getByText('Seus dados foram atualizados para a nova versão do Meu Negócio.')).toBeVisible();
  expect((await readData(page)).schemaVersion).toBe(2);
  const point = await page.evaluate(() => JSON.parse(localStorage.getItem('meu-negocio:ponto-de-restauracao') ?? '{}'));
  expect(point.raw).toBe(V01_SAMPLE);
});

test('falta de espaço no navegador aparece como aviso, não em silêncio', async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if ((window as unknown as { __semEspaco?: boolean }).__semEspaco) throw new DOMException('cheio', 'QuotaExceededError');
      return original.call(this, key, value);
    };
  });
  await page.goto('/clientes');
  await page.evaluate(() => ((window as unknown as { __semEspaco?: boolean }).__semEspaco = true));
  await page.getByRole('button', { name: /Trocar tema/ }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'espaço de armazenamento deste navegador acabou' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copiar backup' })).toBeVisible();
});

test('alteração feita em outra aba pausa o salvamento desta', async ({ page, context }) => {
  await page.goto('/');
  const other = await context.newPage();
  await other.goto('/clientes');
  await other.getByRole('button', { name: /Trocar tema/ }).click();
  await expect(page.getByText('alterados em outra aba ou janela')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Recarregar' })).toBeVisible();
});

test('o ponto de restauração desfaz a troca de todos os dados', async ({ page }) => {
  await page.goto('/configuracoes');
  await page.getByRole('button', { name: 'Dados e backup' }).click();
  await page.getByRole('button', { name: 'Começar do zero' }).click();
  await page.getByRole('button', { name: 'Apagar e começar do zero' }).click();
  await expect.poll(async () => (await readData(page)).clients.length).toBe(0);
  await page.getByRole('button', { name: 'Voltar a este ponto' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Voltar a este ponto' }).click();
  await expect.poll(async () => (await readData(page)).clients.length).toBe(30);
});
