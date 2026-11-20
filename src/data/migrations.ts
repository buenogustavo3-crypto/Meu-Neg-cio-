/**
 * Migrações versionadas do formato dos dados.
 *
 * Regras:
 * - Cada mudança de formato ganha uma migração de N para N+1, testada em src/data/data.test.ts.
 * - Migrações nunca alteram o objeto recebido (trabalham numa cópia).
 * - Antes de gravar dados migrados, o repositório guarda a versão anterior como ponto de restauração.
 *   Uma migração marcada como `lossless: false` só é gravada se essa cópia for guardada com sucesso.
 * - Dados de uma versão mais nova que a deste aplicativo nunca são alterados.
 */
export const CURRENT_SCHEMA_VERSION = 2;

type Raw = Record<string, unknown>;

export interface Migration {
  from: number;
  to: number;
  description: string;
  /** true quando a migração só acrescenta informação (nada é descartado ou transformado com perda). */
  lossless: boolean;
  up: (raw: Raw, now: Date) => Raw;
}

const DEMO_SERVICE_ID = /^srv-\d{5}$/;

export const MIGRATIONS: Migration[] = [
  {
    from: 1,
    to: 2,
    description: 'Registra a origem dos dados (demonstração ou do próprio negócio) e a data de criação.',
    lossless: true,
    up: (raw, now) => {
      const services = Array.isArray(raw.services) ? (raw.services as Array<{ id?: unknown }>) : [];
      // A versão 0.1 só gerava identificadores "srv-00001" nos dados de demonstração.
      const fromDemo = services.some((s) => typeof s?.id === 'string' && DEMO_SERVICE_ID.test(s.id));
      return { ...raw, schemaVersion: 2, meta: { origin: fromDemo ? 'demo' : 'proprio', createdAt: now.toISOString() } };
    },
  },
];

export type MigrationOutcome =
  | { status: 'current'; value: Raw }
  | { status: 'migrated'; value: Raw; fromVersion: number; applied: Migration[] }
  | { status: 'future'; version: number }
  | { status: 'unknown'; reason: string };

export function migrate(input: unknown, now = new Date(), migrations: Migration[] = MIGRATIONS, current = CURRENT_SCHEMA_VERSION): MigrationOutcome {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return { status: 'unknown', reason: 'O conteúdo não é um conjunto de dados do Meu Negócio.' };
  const version = (input as Raw).schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { status: 'unknown', reason: 'O conteúdo não informa a versão dos dados do Meu Negócio.' };
  }
  if (version > current) return { status: 'future', version };
  if (version === current) return { status: 'current', value: input as Raw };

  let value: Raw = JSON.parse(JSON.stringify(input)) as Raw;
  const applied: Migration[] = [];
  for (let v = version; v < current; v++) {
    const step = migrations.find((m) => m.from === v && m.to === v + 1);
    if (!step) return { status: 'unknown', reason: `Não existe atualização da versão ${v} para a ${v + 1} dos dados.` };
    value = step.up(value, now);
    applied.push(step);
  }
  return { status: 'migrated', value, fromVersion: version, applied };
}
