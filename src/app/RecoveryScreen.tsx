/**
 * Tela de recuperação: aparece quando os dados salvos neste navegador não puderam ser abertos
 * (corrompidos, formato inválido ou gravados por uma versão mais nova).
 * Nada é apagado sem a pessoa escolher, e os dados atuais são guardados em quarentena antes de qualquer troca.
 */
import { useMemo, useState } from 'react';
import type { AppData } from '@/types';
import { buildDemoData } from '@/data/demo';
import { describeData, parseAppData } from '@/data/backup';
import { repository, type LoadResult } from '@/services/repository';
import { copyText } from '@/components/ui/Feedback';
import { Icon } from '@/components/icons';
import { BrandMark } from '@/components/layout/Sidebar';

type Problem = Extract<LoadResult, { status: 'invalid' } | { status: 'future' }>;

interface Choice {
  label: string;
  summary: string;
  data: AppData;
}

const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export function RecoveryScreen({ problem, onResolved }: { problem: Problem; onResolved: (data: AppData) => void }) {
  const point = useMemo(() => repository.getRestorePoint(), []);
  const pointParsed = useMemo(() => (point ? parseAppData(point.raw) : null), [point]);
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  const [choice, setChoice] = useState<Choice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<string[]>([]);
  const [allowWithoutCopy, setAllowWithoutCopy] = useState(false);
  const [pasted, setPasted] = useState('');

  function choose(next: Choice) {
    setChoice(next);
    setError(null);
    setDetails([]);
    setAllowWithoutCopy(false);
  }

  function tryBackup(text: string) {
    const parsed = parseAppData(text);
    if (!parsed.ok) {
      setChoice(null);
      setError(`Este backup não pode ser usado. ${parsed.message}`);
      setDetails(parsed.details);
      return;
    }
    choose({ label: 'Restaurar este backup', summary: describeData(parsed.parsed.data), data: parsed.parsed.data });
  }

  function apply() {
    if (!choice) return;
    const kept = repository.quarantine(problem.raw, `Dados que não puderam ser abertos em ${when(new Date().toISOString())}`);
    if (!kept.ok && !allowWithoutCopy) {
      setError(`Não foi possível guardar uma cópia dos dados atuais. ${kept.message} Use “Copiar dados salvos” e guarde o texto antes de continuar.`);
      setAllowWithoutCopy(true);
      return;
    }
    const saved = repository.save(choice.data);
    if (!saved.ok) {
      setError(saved.message);
      return;
    }
    onResolved(choice.data);
  }

  async function copyRaw() {
    setCopied((await copyText(problem.raw)) ? 'ok' : 'fail');
  }

  const isFuture = problem.status === 'future';

  return (
    <main className="recovery">
      <section className="recovery__card card" aria-labelledby="recovery-title">
        <div className="recovery__brand">
          <BrandMark size={26} />
          <span>Meu Negócio</span>
        </div>
        <h1 id="recovery-title" className="recovery__title">
          {isFuture ? 'Seus dados são de uma versão mais nova' : 'Não foi possível abrir seus dados'}
        </h1>
        <p className="recovery__lead">{problem.message}</p>
        <p className="notice notice--info">
          <Icon name="lock" size={18} />
          <span>Nada foi apagado. Os dados continuam guardados neste navegador exatamente como estavam.</span>
        </p>
        {problem.status === 'invalid' && problem.details.length > 0 && (
          <details className="recovery__details">
            <summary>Detalhes técnicos ({problem.details.length})</summary>
            <ul>
              {problem.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </details>
        )}

        <h2 className="section-title">O que você pode fazer</h2>
        <ol className="recovery__steps">
          <li>
            <strong>Guarde uma cópia do que está salvo.</strong>
            <span>Assim nada se perde, mesmo que você escolha outra opção depois.</span>
            <button type="button" className="btn btn--secondary btn--md" onClick={copyRaw}>
              <Icon name="copy" size={18} />
              <span>Copiar dados salvos</span>
            </button>
            {copied === 'ok' && <span className="text-ok small">Copiado. Cole num arquivo de texto e guarde.</span>}
            {copied === 'fail' && <span className="text-bad small">Não foi possível copiar automaticamente neste navegador.</span>}
          </li>
          {pointParsed?.ok && point && (
            <li>
              <strong>Voltar ao ponto de restauração</strong>
              <span>
                Guardado em {when(point.savedAt)}: {point.reason.charAt(0).toLowerCase() + point.reason.slice(1)}. Contém {describeData(pointParsed.parsed.data)}.
              </span>
              <button
                type="button"
                className="btn btn--secondary btn--md"
                onClick={() => choose({ label: 'Voltar ao ponto de restauração', summary: describeData(pointParsed.parsed.data), data: pointParsed.parsed.data })}
              >
                <Icon name="refresh" size={18} />
                <span>Usar o ponto de restauração</span>
              </button>
            </li>
          )}
          <li>
            <strong>Restaurar um backup</strong>
            <span>Escolha o arquivo de backup ou cole o texto copiado anteriormente.</span>
            <label className="btn btn--secondary btn--md file-btn">
              <Icon name="download" size={18} />
              <span>Escolher arquivo</span>
              <input
                type="file"
                accept="application/json,.json,.txt"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) tryBackup(await file.text());
                }}
              />
            </label>
            <textarea
              id="recovery-paste"
              className="input textarea"
              rows={3}
              placeholder="Cole aqui o texto do backup"
              aria-label="Texto do backup"
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
            />
            <button type="button" className="btn btn--secondary btn--md" disabled={!pasted.trim()} onClick={() => tryBackup(pasted)}>
              <span>Usar o texto colado</span>
            </button>
          </li>
          {!isFuture && (
            <li>
              <strong>Começar com os dados de demonstração</strong>
              <span>Os dados atuais ficam guardados à parte, como cópia de segurança.</span>
              <button
                type="button"
                className="btn btn--ghost btn--md"
                onClick={() => {
                  const demo = buildDemoData();
                  choose({ label: 'Começar com os dados de demonstração', summary: describeData(demo), data: demo });
                }}
              >
                <span>Usar dados de demonstração</span>
              </button>
            </li>
          )}
        </ol>

        {error && (
          <div className="notice notice--bad" role="alert">
            <Icon name="alert" size={18} />
            <div>
              <p>{error}</p>
              {details.length > 0 && (
                <ul className="recovery__error-list">
                  {details.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {choice && (
          <div className="recovery__confirm" role="region" aria-label="Confirmar">
            <p>
              <strong>{choice.label}?</strong> Serão usados {choice.summary}. Os dados que não abriram ficam guardados à parte, como cópia de segurança.
            </p>
            <div className="row-actions">
              <button type="button" className="btn btn--ghost btn--md" onClick={() => setChoice(null)}>
                Cancelar
              </button>
              <button type="button" className={`btn ${allowWithoutCopy ? 'btn--danger' : 'btn--primary'} btn--md`} onClick={apply}>
                {allowWithoutCopy ? 'Continuar mesmo sem cópia' : 'Confirmar'}
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
