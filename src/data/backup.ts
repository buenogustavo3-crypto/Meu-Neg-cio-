/**
 * Leitura segura de dados vindos de fora (backup colado, arquivo, dados salvos no navegador):
 * texto → JSON → migração de versão → validação → conserto de vínculos.
 * Se qualquer etapa falhar, nada é aplicado e a mensagem explica o motivo.
 */
import type { AppData } from '@/types';
import { repairLinks } from '@/lib/operations';
import { CURRENT_SCHEMA_VERSION, migrate } from './migrations';
import { validateAppData } from './validate';

export interface ParsedData {
  data: AppData;
  /** Versão em que os dados estavam antes da leitura. */
  fromVersion: number;
  migrated: boolean;
  /** Todas as migrações aplicadas só acrescentaram informação. */
  lossless: boolean;
  /** Vínculos entre agenda e financeiro que precisaram de conserto. */
  fixes: string[];
}

export type ParseFailure = {
  ok: false;
  reason: 'json' | 'formato' | 'versao-futura' | 'invalido';
  message: string;
  details: string[];
  version?: number;
};

export type ParseResult = { ok: true; parsed: ParsedData } | ParseFailure;

export function parseAppData(text: string, now = new Date()): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'json', message: 'O conteúdo está incompleto ou corrompido e não pôde ser lido.', details: [] };
  }

  const outcome = migrate(raw, now);
  if (outcome.status === 'future') {
    return {
      ok: false,
      reason: 'versao-futura',
      version: outcome.version,
      message: `Estes dados foram gravados por uma versão mais nova do Meu Negócio (formato ${outcome.version}; esta versão lê até o ${CURRENT_SCHEMA_VERSION}). Para não perder nada, eles não serão alterados.`,
      details: [],
    };
  }
  if (outcome.status === 'unknown') return { ok: false, reason: 'formato', message: outcome.reason, details: [] };

  const valid = validateAppData(outcome.value);
  if (!valid.ok) {
    return { ok: false, reason: 'invalido', message: 'Os dados têm informações em formato inválido. Nada foi alterado.', details: valid.errors };
  }

  const { data, fixes } = repairLinks(valid.data);
  const migrated = outcome.status === 'migrated';
  return {
    ok: true,
    parsed: {
      data,
      fixes,
      migrated,
      fromVersion: migrated ? outcome.fromVersion : CURRENT_SCHEMA_VERSION,
      lossless: migrated ? outcome.applied.every((m) => m.lossless) : true,
    },
  };
}

export function serializeAppData(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

/** Nome sugerido para o arquivo de backup: meu-negocio-backup-2026-11-20.json */
export function backupFileName(today: string): string {
  return `meu-negocio-backup-${today}.json`;
}

/** Resumo legível de um conjunto de dados, usado nas confirmações. */
export function describeData(data: AppData): string {
  const n = (count: number, one: string, many: string) => `${count.toLocaleString('pt-BR')} ${count === 1 ? one : many}`;
  return [
    n(data.clients.length, 'cliente', 'clientes'),
    n(data.services.length, 'serviço', 'serviços'),
    n(data.appointments.length, 'agendamento', 'agendamentos'),
    n(data.transactions.length, 'lançamento', 'lançamentos'),
  ].join(', ');
}
