import { useState, type FormEvent } from 'react';
import type { BusinessSettings, ThemePreference, Weekday } from '@/types';
import { useStore, type ActionResult } from '@/store/AppStore';
import { Badge, Button, Card, CardHeader, MoneyInput, PageHeader, ProgressBar, Select, Switch, TextArea, TextInput, copyText, useFeedback } from '@/components/ui';
import { Icon, type IconName } from '@/components/icons';
import { formatDate, todayISO, weekdayName } from '@/lib/dates';
import { integer, maskDocument, maskPhone, money } from '@/lib/format';
import { fillTemplate } from '@/lib/metrics';
import { backupFileName, describeData, parseAppData, serializeAppData } from '@/data/backup';
import { IS_CLAUDE_PREVIEW } from '@/app/env';

type Tab = 'negocio' | 'horarios' | 'financeiro' | 'aparencia' | 'integracoes' | 'dados';

const TABS: Array<{ key: Tab; label: string; icon: IconName }> = [
  { key: 'negocio', label: 'Negócio', icon: 'store' },
  { key: 'horarios', label: 'Horários', icon: 'clock' },
  { key: 'financeiro', label: 'Financeiro e mensagens', icon: 'financeiro' },
  { key: 'aparencia', label: 'Aparência', icon: 'sun' },
  { key: 'integracoes', label: 'Conta e integrações', icon: 'cloud' },
  { key: 'dados', label: 'Dados e backup', icon: 'database' },
];

export function SettingsPage() {
  const [tab, setTab] = useState<Tab>('negocio');
  return (
    <div className="page">
      <PageHeader title="Configurações" description="Dados do negócio, horários de atendimento e preferências do sistema" />
      <div className="settings">
        <nav className="settings__nav" aria-label="Seções de configurações">
          {TABS.map((t) => (
            <button key={t.key} type="button" className={`settings__tab ${tab === t.key ? 'is-on' : ''}`} aria-current={tab === t.key ? 'true' : undefined} onClick={() => setTab(t.key)}>
              <Icon name={t.icon} size={18} />
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
        <div className="settings__panel">
          {tab === 'negocio' && <BusinessSection />}
          {tab === 'horarios' && <HoursSection />}
          {tab === 'financeiro' && <FinanceSection />}
          {tab === 'aparencia' && <AppearanceSection />}
          {tab === 'integracoes' && <IntegrationsSection />}
          {tab === 'dados' && <DataSection />}
        </div>
      </div>
    </div>
  );
}

function SaveBar({ dirty, onReset }: { dirty: boolean; onReset: () => void }) {
  return (
    <div className="save-bar">
      <span className="muted small">{dirty ? 'Há alterações não salvas.' : 'Tudo salvo.'}</span>
      <div className="save-bar__actions">
        <Button variant="ghost" onClick={onReset} disabled={!dirty}>Descartar</Button>
        <Button variant="primary" type="submit" icon="check" disabled={!dirty}>Salvar</Button>
      </div>
    </div>
  );
}

function useDraft<K extends keyof BusinessSettings>(keys: K[]) {
  const { data, updateSettings } = useStore();
  const pickFrom = (s: BusinessSettings) => Object.fromEntries(keys.map((k) => [k, s[k]])) as Pick<BusinessSettings, K>;
  const [draft, setDraft] = useState(() => pickFrom(data.settings));
  const dirty = JSON.stringify(draft) !== JSON.stringify(pickFrom(data.settings));
  return {
    draft,
    set: <F extends K>(key: F, value: BusinessSettings[F]) => setDraft((d) => ({ ...d, [key]: value })),
    setDraft,
    dirty,
    reset: () => setDraft(pickFrom(data.settings)),
    commit: () => updateSettings(draft as Partial<BusinessSettings>),
  };
}

function BusinessSection() {
  const { toast } = useFeedback();
  const d = useDraft(['businessName', 'ownerName', 'segment', 'document', 'phone', 'email', 'address', 'city']);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (d.draft.businessName.trim().length < 2) errs.businessName = 'Informe o nome do negócio.';
    if (d.draft.ownerName.trim().length < 2) errs.ownerName = 'Informe o nome do responsável.';
    if (d.draft.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.draft.email)) errs.email = 'Confira o e-mail.';
    const docDigits = d.draft.document.replace(/\D/g, '');
    if (docDigits && docDigits.length !== 11 && docDigits.length !== 14) errs.document = 'CPF tem 11 dígitos e CNPJ tem 14.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    d.commit();
    toast('Dados do negócio salvos.');
  }

  return (
    <Card>
      <CardHeader title="Dados do negócio" subtitle="Aparecem no menu, nas mensagens e, no futuro, nos recibos" />
      <form className="form-grid" onSubmit={submit} noValidate>
        <TextInput label="Nome do negócio" required value={d.draft.businessName} onChange={(e) => d.set('businessName', e.target.value)} error={errors.businessName} />
        <TextInput label="Responsável" required value={d.draft.ownerName} onChange={(e) => d.set('ownerName', e.target.value)} error={errors.ownerName} />
        <TextInput label="Ramo de atividade" value={d.draft.segment} onChange={(e) => d.set('segment', e.target.value)} />
        <TextInput label="CPF ou CNPJ" inputMode="numeric" value={d.draft.document} onChange={(e) => d.set('document', maskDocument(e.target.value))} error={errors.document} />
        <TextInput label="Telefone / WhatsApp" inputMode="tel" value={d.draft.phone} onChange={(e) => d.set('phone', maskPhone(e.target.value))} />
        <TextInput label="E-mail" type="email" value={d.draft.email} onChange={(e) => d.set('email', e.target.value)} error={errors.email} />
        <TextInput label="Endereço" value={d.draft.address} onChange={(e) => d.set('address', e.target.value)} fieldClass="span-2" />
        <TextInput label="Cidade / UF" value={d.draft.city} onChange={(e) => d.set('city', e.target.value)} />
        <div className="span-2"><SaveBar dirty={d.dirty} onReset={d.reset} /></div>
      </form>
    </Card>
  );
}

const ORDER: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

function HoursSection() {
  const { toast } = useFeedback();
  const d = useDraft(['hours', 'slotMinutes']);
  const invalid = ORDER.filter((w) => d.draft.hours[w].open && d.draft.hours[w].start >= d.draft.hours[w].end);

  function setDay(w: Weekday, patch: Partial<BusinessSettings['hours'][Weekday]>) {
    d.set('hours', { ...d.draft.hours, [w]: { ...d.draft.hours[w], ...patch } });
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (invalid.length) return;
    d.commit();
    toast('Horários atualizados. A agenda já usa os novos horários.');
  }

  return (
    <Card>
      <CardHeader title="Horário de atendimento" subtitle="A agenda avisa quando um horário cai fora deste período" />
      <form onSubmit={submit} noValidate className="stack">
        <ul className="hours">
          {ORDER.map((w) => {
            const h = d.draft.hours[w];
            const bad = invalid.includes(w);
            return (
              <li key={w} className={`hours__row ${h.open ? '' : 'is-closed'}`}>
                <Switch id={`day-${w}`} label={weekdayName(w)} checked={h.open} onChange={(v) => setDay(w, { open: v })} />
                {h.open ? (
                  <div className="hours__times">
                    <input type="time" className="input" aria-label={`Abertura ${weekdayName(w)}`} value={h.start} onChange={(e) => setDay(w, { start: e.target.value })} />
                    <span className="muted">às</span>
                    <input type="time" className="input" aria-label={`Fechamento ${weekdayName(w)}`} value={h.end} onChange={(e) => setDay(w, { end: e.target.value })} aria-invalid={bad} />
                    {bad && <span className="field__error">O fechamento precisa ser depois da abertura.</span>}
                  </div>
                ) : (
                  <span className="muted">Fechado</span>
                )}
              </li>
            );
          })}
        </ul>
        <Select
          label="Intervalo da agenda"
          value={String(d.draft.slotMinutes)}
          onChange={(e) => d.set('slotMinutes', Number(e.target.value))}
          options={[15, 30, 60].map((m) => ({ value: String(m), label: `${m} minutos` }))}
          hint="Passo usado ao escolher horários e ao clicar na agenda semanal."
          fieldClass="field--narrow"
        />
        <SaveBar dirty={d.dirty} onReset={d.reset} />
      </form>
    </Card>
  );
}

function CategoryEditor({ title, items, onChange }: { title: string; items: string[]; onChange: (items: string[]) => void }) {
  const [value, setValue] = useState('');
  const add = () => {
    const v = value.trim();
    if (!v || items.some((i) => i.toLowerCase() === v.toLowerCase())) return;
    onChange([...items, v]);
    setValue('');
  };
  return (
    <div className="cat-editor">
      <h3 className="section-title">{title}</h3>
      <ul className="cat-editor__list">
        {items.map((c) => (
          <li key={c}>
            <span>{c}</span>
            <button type="button" aria-label={`Remover ${c}`} onClick={() => onChange(items.filter((i) => i !== c))} disabled={items.length <= 1}>
              <Icon name="close" size={14} />
            </button>
          </li>
        ))}
      </ul>
      <div className="cat-editor__add">
        <input
          className="input"
          value={value}
          placeholder="Nova categoria"
          aria-label={`Nova categoria de ${title.toLowerCase()}`}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <Button icon="plus" onClick={add} disabled={!value.trim()}>Adicionar</Button>
      </div>
    </div>
  );
}

function FinanceSection() {
  const { data } = useStore();
  const { toast } = useFeedback();
  const d = useDraft(['monthlyGoalCents', 'incomeCategories', 'expenseCategories', 'reminderTemplate']);
  const preview = fillTemplate(d.draft.reminderTemplate, {
    cliente: 'Ana',
    servico: 'Limpeza de pele',
    data: formatDate(todayISO()),
    hora: '14:30',
    negocio: data.settings.businessName,
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    d.commit();
    toast('Preferências financeiras salvas.');
  }

  return (
    <form onSubmit={submit} noValidate className="stack">
      <Card>
        <CardHeader title="Meta de faturamento" subtitle="Acompanhada no Painel" />
        <MoneyInput
          label="Meta mensal"
          valueCents={d.draft.monthlyGoalCents}
          onChange={(v) => d.set('monthlyGoalCents', v ?? 0)}
          hint={`Atual: ${money(data.settings.monthlyGoalCents)}`}
          fieldClass="field--narrow"
        />
      </Card>
      <Card>
        <CardHeader title="Categorias" subtitle="Lançamentos antigos mantêm a categoria mesmo se ela for removida daqui" />
        <div className="grid-2 grid--flat">
          <CategoryEditor title="Receitas" items={d.draft.incomeCategories} onChange={(v) => d.set('incomeCategories', v)} />
          <CategoryEditor title="Despesas" items={d.draft.expenseCategories} onChange={(v) => d.set('expenseCategories', v)} />
        </div>
      </Card>
      <Card>
        <CardHeader title="Mensagem de lembrete" subtitle="Copiada no detalhe do agendamento para você enviar pelo WhatsApp ou SMS" />
        <TextArea
          label="Texto da mensagem"
          value={d.draft.reminderTemplate}
          onChange={(e) => d.set('reminderTemplate', e.target.value)}
          rows={3}
          hint="Campos disponíveis: {cliente}, {servico}, {data}, {hora}, {negocio}"
        />
        <div className="message-preview">
          <span className="muted small">Prévia</span>
          <p>{preview}</p>
        </div>
      </Card>
      <SaveBar dirty={d.dirty} onReset={d.reset} />
    </form>
  );
}

function AppearanceSection() {
  const { data, updateSettings } = useStore();
  const options: Array<{ value: ThemePreference; label: string; desc: string; icon: IconName }> = [
    { value: 'system', label: 'Igual ao aparelho', desc: 'Segue o modo claro ou escuro do sistema', icon: 'monitor' },
    { value: 'light', label: 'Claro', desc: 'Melhor em ambientes bem iluminados', icon: 'sun' },
    { value: 'dark', label: 'Escuro', desc: 'Cansa menos a vista à noite', icon: 'moon' },
  ];
  return (
    <Card>
      <CardHeader title="Tema" subtitle="A mudança vale na hora" />
      <div className="theme-options" role="radiogroup" aria-label="Tema">
        {options.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={data.settings.theme === o.value} className={`theme-option ${data.settings.theme === o.value ? 'is-on' : ''}`} onClick={() => updateSettings({ theme: o.value })}>
            <span className={`theme-option__swatch theme-option__swatch--${o.value}`} aria-hidden="true" />
            <span className="theme-option__text">
              <strong><Icon name={o.icon} size={16} /> {o.label}</strong>
              <span>{o.desc}</span>
            </span>
          </button>
        ))}
      </div>
    </Card>
  );
}

function IntegrationsSection() {
  const { storageLabel, syncsAcrossDevices } = useStore();
  const items: Array<{ icon: IconName; title: string; desc: string; phase: string }> = [
    { icon: 'user', title: 'Conta e login', desc: 'Acesso com e-mail e senha, recuperação de senha e sessão segura (Supabase Auth).', phase: 'Fase de backend' },
    { icon: 'cloud', title: 'Sincronização entre aparelhos', desc: 'Os mesmos dados no computador, tablet e celular, guardados em PostgreSQL (Supabase).', phase: 'Fase de backend' },
    { icon: 'card', title: 'Cobranças e pagamentos', desc: 'Pix, boleto e cartão com baixa automática no Financeiro (Asaas).', phase: 'Fase de pagamentos' },
  ];
  return (
    <div className="stack">
      <Card>
        <CardHeader title="Onde seus dados estão agora" />
        <div className="storage-now">
          <Icon name="monitor" size={22} />
          <div>
            <strong>{storageLabel}</strong>
            <p className="muted">
              {syncsAcrossDevices
                ? 'Os dados são sincronizados entre aparelhos.'
                : 'Os dados ficam salvos neste navegador, neste aparelho. Não aparecem em outro computador ou celular e somem se o histórico do navegador for apagado. Use Dados e backup para guardar uma cópia.'}
            </p>
          </div>
        </div>
      </Card>
      <Card>
        <CardHeader title="Integrações" subtitle="Ainda não implementadas. Nada aqui está ativo nesta versão." />
        <ul className="integrations">
          {items.map((i) => (
            <li key={i.title} className="integration">
              <span className="integration__icon"><Icon name={i.icon} size={20} /></span>
              <div className="integration__text">
                <strong>{i.title}</strong>
                <span>{i.desc}</span>
              </div>
              <Badge tone="neutral">{i.phase}</Badge>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function DataSection() {
  const { data, resetDemo, clearAll, importData, restoreFromPoint, restorePoint, usage } = useStore();
  const { toast, confirm } = useFeedback();
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<{ message: string; details: string[] } | null>(null);
  const report = (result: ActionResult, success: string) => toast(result.ok ? success : result.error, result.ok ? 'ok' : 'bad');

  async function copyBackup() {
    const ok = await copyText(serializeAppData(data));
    toast(ok ? 'Backup copiado. Cole num arquivo de texto e guarde com segurança.' : 'Não foi possível copiar o backup.', ok ? 'ok' : 'bad');
  }

  function downloadBackup() {
    const url = URL.createObjectURL(new Blob([serializeAppData(data)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = backupFileName(todayISO());
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2_000);
    toast('Download do backup iniciado. Guarde o arquivo num lugar seguro.');
  }

  async function doImport(text: string) {
    setImportError(null);
    const result = parseAppData(text);
    if (!result.ok) {
      setImportError({ message: result.message, details: result.details });
      return;
    }
    const { data: incoming, migrated, fromVersion, fixes } = result.parsed;
    const ok = await confirm({
      title: 'Substituir os dados atuais pelo backup?',
      body: (
        <div className="stack-sm">
          <p>O backup tem {describeData(incoming)}.</p>
          {migrated && <p>Ele é de uma versão anterior (formato {fromVersion}) e será atualizado automaticamente.</p>}
          {fixes.length > 0 && <p>{fixes.length} vínculo(s) entre agenda e financeiro serão consertados.</p>}
          <p>Antes, os dados atuais serão guardados como ponto de restauração.</p>
        </div>
      ),
      confirmLabel: 'Restaurar backup',
      tone: 'danger',
    });
    if (!ok) return;
    const applied = importData(incoming);
    report(applied, 'Backup restaurado. Os dados anteriores ficaram no ponto de restauração.');
    if (applied.ok) setImportText('');
  }

  async function backToPoint() {
    if (!restorePoint) return;
    const ok = await confirm({
      title: 'Voltar ao ponto de restauração?',
      body: (
        <p>
          Os dados voltam a ser os guardados em {when(restorePoint.savedAt)}. Os dados de agora viram o novo ponto de restauração, então é possível desfazer.
        </p>
      ),
      confirmLabel: 'Voltar a este ponto',
      tone: 'danger',
    });
    if (ok) report(restoreFromPoint(), 'Dados restaurados a partir do ponto de restauração.');
  }

  async function reset() {
    const ok = await confirm({
      title: 'Recarregar os dados de demonstração?',
      body: <p>Os dados atuais serão substituídos pelos dados fictícios originais. Antes, eles serão guardados como ponto de restauração.</p>,
      confirmLabel: 'Recarregar demonstração',
      tone: 'danger',
    });
    if (ok) report(resetDemo(), 'Dados de demonstração recarregados. Os anteriores ficaram no ponto de restauração.');
  }

  async function clear() {
    const ok = await confirm({
      title: 'Começar do zero?',
      body: <p>Clientes, serviços, agenda e lançamentos serão apagados deste navegador. As configurações do negócio continuam. Antes, os dados atuais serão guardados como ponto de restauração.</p>,
      confirmLabel: 'Apagar e começar do zero',
      tone: 'danger',
    });
    if (ok) report(clearAll(), 'Dados apagados. Comece cadastrando seus serviços.');
  }

  const usedKb = Math.max(1, Math.round(usage.used / 1024));
  const nearlyFull = usage.ratio >= 0.8;

  return (
    <div className="stack">
      <Card>
        <CardHeader title="Resumo dos dados" subtitle={data.meta.origin === 'demo' ? 'Dados de demonstração (fictícios)' : 'Dados do seu negócio'} />
        <dl className="mini-stats">
          <div><dt>Clientes</dt><dd>{integer(data.clients.length)}</dd></div>
          <div><dt>Serviços</dt><dd>{integer(data.services.length)}</dd></div>
          <div><dt>Agendamentos</dt><dd>{integer(data.appointments.length)}</dd></div>
          <div><dt>Lançamentos</dt><dd>{integer(data.transactions.length)}</dd></div>
        </dl>
      </Card>
      <Card>
        <CardHeader title="Espaço usado neste navegador" subtitle="Inclui o ponto de restauração" />
        <div className="stack-sm">
          <ProgressBar value={usage.used} max={usage.limit} label="Espaço usado" />
          <p className={`small ${nearlyFull ? 'text-warn' : 'muted'}`}>
            Cerca de {integer(usedKb)} KB de aproximadamente 5 MB ({Math.min(100, Math.round(usage.ratio * 100))}%).
            {nearlyFull ? ' Está quase cheio: baixe ou copie um backup para não perder alterações.' : ''}
          </p>
        </div>
      </Card>
      <Card>
        <CardHeader title="Backup" subtitle="Cópia completa dos dados em formato JSON" />
        <div className="stack">
          <div className="row-actions">
            {!IS_CLAUDE_PREVIEW && <Button icon="download" onClick={downloadBackup}>Baixar arquivo de backup</Button>}
            <Button icon="copy" onClick={copyBackup}>Copiar backup</Button>
            <label className="btn btn--secondary btn--md file-btn">
              <Icon name="download" size={18} />
              <span>Importar de arquivo</span>
              <input
                type="file"
                accept="application/json,.json,.txt"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) await doImport(await file.text());
                }}
              />
            </label>
          </div>
          <TextArea
            label="Ou cole o backup aqui"
            value={importText}
            onChange={(e) => { setImportText(e.target.value); setImportError(null); }}
            rows={4}
            error={importError?.message}
            placeholder='{"schemaVersion": 2, ...}'
          />
          {importError && importError.details.length > 0 && (
            <details className="recovery__details">
              <summary>Detalhes técnicos ({importError.details.length})</summary>
              <ul>
                {importError.details.map((d) => <li key={d}>{d}</li>)}
              </ul>
            </details>
          )}
          <div>
            <Button onClick={() => doImport(importText)} disabled={!importText.trim()}>Restaurar backup colado</Button>
          </div>
        </div>
      </Card>
      <Card>
        <CardHeader title="Ponto de restauração" subtitle="Guardado automaticamente antes de restaurar backups, recarregar a demonstração ou apagar dados" />
        {restorePoint ? (
          <div className="stack-sm">
            <p>
              Guardado em <strong>{when(restorePoint.savedAt)}</strong>. {restorePoint.reason}.
            </p>
            <div>
              <Button icon="refresh" onClick={backToPoint}>Voltar a este ponto</Button>
            </div>
          </div>
        ) : (
          <p className="muted">Ainda não há ponto de restauração neste navegador.</p>
        )}
      </Card>
      <Card className="card--danger">
        <CardHeader title="Substituir todos os dados" subtitle="Antes de qualquer uma destas ações, os dados atuais viram ponto de restauração" />
        <div className="row-actions">
          <Button icon="refresh" onClick={reset}>Recarregar dados de demonstração</Button>
          <Button variant="danger" icon="trash" onClick={clear}>Começar do zero</Button>
        </div>
      </Card>
    </div>
  );
}
