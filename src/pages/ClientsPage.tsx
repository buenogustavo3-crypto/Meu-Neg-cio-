import { useMemo, useState } from 'react';
import type { Client } from '@/types';
import { useStore } from '@/store/AppStore';
import { useForms } from '@/features/FormsHost';
import { Avatar, Badge, Button, Chip, EmptyState, KeyValue, Modal, PageHeader, SearchInput, Select, copyText, useFeedback } from '@/components/ui';
import { Icon } from '@/components/icons';
import { formatDate, todayISO } from '@/lib/dates';
import { integer, matches, money } from '@/lib/format';
import { APPOINTMENT_STATUS } from '@/lib/labels';
import { byId, clientStats, type ClientStats } from '@/lib/metrics';

type StatusFilter = 'todos' | 'ativo' | 'inativo';
type SortKey = 'nome' | 'ultima' | 'gasto' | 'recentes';

export function ClientsPage() {
  const { data } = useStore();
  const forms = useForms();
  const today = todayISO();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('ativo');
  const [tag, setTag] = useState('');
  const [sort, setSort] = useState<SortKey>('nome');
  const [openId, setOpenId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const map = new Map<string, ClientStats>();
    for (const c of data.clients) map.set(c.id, clientStats(c.id, data.appointments, data.transactions, today));
    return map;
  }, [data.clients, data.appointments, data.transactions, today]);

  const tags = useMemo(() => Array.from(new Set(data.clients.flatMap((c) => c.tags))).sort(), [data.clients]);
  const counts = {
    todos: data.clients.length,
    ativo: data.clients.filter((c) => c.status === 'ativo').length,
    inativo: data.clients.filter((c) => c.status === 'inativo').length,
  };

  const list = useMemo(() => {
    const filtered = data.clients.filter(
      (c) => (status === 'todos' || c.status === status) && (!tag || c.tags.includes(tag)) && matches(query, c.name, c.phone, c.email, c.tags.join(' ')),
    );
    const s = (c: Client) => stats.get(c.id)!;
    return filtered.sort((a, b) => {
      switch (sort) {
        case 'ultima':
          return (s(b).lastVisit ?? '').localeCompare(s(a).lastVisit ?? '');
        case 'gasto':
          return s(b).totalCents - s(a).totalCents;
        case 'recentes':
          return b.createdAt.localeCompare(a.createdAt);
        default:
          return a.name.localeCompare(b.name, 'pt-BR');
      }
    });
  }, [data.clients, status, tag, query, sort, stats]);

  return (
    <div className="page">
      <PageHeader
        title="Clientes"
        description={`${integer(counts.ativo)} ativos de ${integer(counts.todos)} cadastrados`}
        actions={<Button variant="primary" icon="plus" onClick={() => forms.openClient()}>Novo cliente</Button>}
      />

      <div className="toolbar">
        <SearchInput value={query} onChange={setQuery} placeholder="Buscar por nome, telefone, e-mail ou etiqueta" label="Buscar clientes" />
        <div className="toolbar__row">
          <div className="chips" role="group" aria-label="Filtrar por situação">
            <Chip active={status === 'ativo'} onClick={() => setStatus('ativo')} count={counts.ativo}>Ativos</Chip>
            <Chip active={status === 'inativo'} onClick={() => setStatus('inativo')} count={counts.inativo}>Inativos</Chip>
            <Chip active={status === 'todos'} onClick={() => setStatus('todos')} count={counts.todos}>Todos</Chip>
          </div>
          <div className="toolbar__selects">
            <Select label="Etiqueta" value={tag} onChange={(e) => setTag(e.target.value)} options={tags.map((t) => ({ value: t, label: t }))} placeholder="Todas" fieldClass="field--inline" />
            <Select
              label="Ordenar"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              fieldClass="field--inline"
              options={[
                { value: 'nome', label: 'Nome (A–Z)' },
                { value: 'ultima', label: 'Última visita' },
                { value: 'gasto', label: 'Quem mais gastou' },
                { value: 'recentes', label: 'Cadastro mais recente' },
              ]}
            />
          </div>
        </div>
      </div>

      {list.length ? (
        <div className="table-card">
          <div className="rows rows--clients" role="table" aria-label="Lista de clientes">
            <div className="rows__head" role="row">
              <span role="columnheader">Cliente</span>
              <span role="columnheader">Etiquetas</span>
              <span role="columnheader" className="num">Visitas</span>
              <span role="columnheader">Última visita</span>
              <span role="columnheader">Próximo horário</span>
              <span role="columnheader" className="num">Total gasto</span>
            </div>
            {list.map((c) => {
              const s = stats.get(c.id)!;
              return (
                <button key={c.id} type="button" role="row" className="rows__row" onClick={() => setOpenId(c.id)}>
                  <span role="cell" className="cell-person">
                    <Avatar name={c.name} />
                    <span>
                      <strong>{c.name}</strong>
                      <small>{c.phone}</small>
                    </span>
                  </span>
                  <span role="cell" className="cell-tags">
                    {c.status === 'inativo' && <Badge tone="neutral">Inativo</Badge>}
                    {c.tags.map((t) => <Badge key={t} tone="accent">{t}</Badge>)}
                  </span>
                  <span role="cell" className="num" data-label="Visitas">{s.visits}</span>
                  <span role="cell" data-label="Última visita">{s.lastVisit ? formatDate(s.lastVisit, true) : '—'}</span>
                  <span role="cell" data-label="Próximo">{s.nextVisit ? `${formatDate(s.nextVisit.date)} às ${s.nextVisit.start}` : '—'}</span>
                  <span role="cell" className="num strong" data-label="Total">{money(s.totalCents)}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <EmptyState
          icon="clientes"
          title={query || tag ? 'Nenhum cliente encontrado' : 'Nenhum cliente nesta lista'}
          description={query || tag ? 'Tente outro termo de busca ou limpe os filtros.' : 'Cadastre seu primeiro cliente para começar.'}
          action={
            query || tag ? (
              <Button onClick={() => { setQuery(''); setTag(''); setStatus('todos'); }}>Limpar filtros</Button>
            ) : (
              <Button variant="primary" icon="plus" onClick={() => forms.openClient()}>Novo cliente</Button>
            )
          }
        />
      )}

      {openId && <ClientDetail id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function ClientDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, save, remove } = useStore();
  const forms = useForms();
  const { toast, confirm } = useFeedback();
  const today = todayISO();
  const client = data.clients.find((c) => c.id === id);
  if (!client) return null;
  const s = clientStats(client.id, data.appointments, data.transactions, today);
  const services = byId(data.services);
  const history = data.appointments
    .filter((a) => a.clientId === client.id)
    .sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start))
    .slice(0, 12);
  const hasHistory = data.appointments.some((a) => a.clientId === client.id) || data.transactions.some((t) => t.clientId === client.id);
  const ticket = s.visits ? Math.round(s.totalCents / s.visits) : 0;

  async function toggleStatus() {
    const next = client!.status === 'ativo' ? 'inativo' : 'ativo';
    save('clients', { ...client!, status: next });
    toast(next === 'ativo' ? 'Cliente reativado.' : 'Cliente inativado. O histórico foi mantido.', 'info');
  }

  async function del() {
    const ok = await confirm({
      title: `Excluir ${client!.name}?`,
      body: <p>O cadastro será apagado. Esta ação não pode ser desfeita.</p>,
      confirmLabel: 'Excluir cliente',
      tone: 'danger',
    });
    if (ok) {
      remove('clients', client!.id);
      toast('Cliente excluído.', 'info');
      onClose();
    }
  }

  async function copyPhone() {
    const ok = await copyText(client!.phone);
    toast(ok ? 'Telefone copiado.' : 'Não foi possível copiar.', ok ? 'ok' : 'bad');
  }

  return (
    <Modal
      open
      size="lg"
      title={client.name}
      subtitle={`Cliente desde ${formatDate(client.createdAt, true)}`}
      onClose={onClose}
      footer={
        <>
          {hasHistory ? (
            <Button variant="ghost" onClick={toggleStatus}>{client.status === 'ativo' ? 'Inativar' : 'Reativar'}</Button>
          ) : (
            <Button variant="ghost" icon="trash" onClick={del}>Excluir</Button>
          )}
          <Button icon="edit" onClick={() => forms.openClient(client)}>Editar</Button>
          <Button variant="primary" icon="agenda" onClick={() => forms.openAppointment({ clientId: client.id })}>Agendar</Button>
        </>
      }
    >
      <div className="client-detail">
        <div className="client-detail__contact">
          <Avatar name={client.name} size="lg" />
          <div className="client-detail__lines">
            <button type="button" className="link-btn" onClick={copyPhone} title="Copiar telefone">
              <Icon name="phone" size={16} /> {client.phone} <Icon name="copy" size={14} />
            </button>
            {client.email && <span><Icon name="mail" size={16} /> {client.email}</span>}
            {client.birthDate && <span><Icon name="user" size={16} /> Aniversário em {formatDate(client.birthDate)}</span>}
          </div>
          <div className="cell-tags">
            {client.status === 'inativo' && <Badge>Inativo</Badge>}
            {client.tags.map((t) => <Badge key={t} tone="accent">{t}</Badge>)}
          </div>
        </div>

        <div className="mini-stats">
          <div><span>Atendimentos</span><strong>{s.visits}</strong></div>
          <div><span>Total pago</span><strong>{money(s.totalCents)}</strong></div>
          <div><span>Ticket médio</span><strong>{money(ticket)}</strong></div>
          <div><span>Faltas</span><strong className={s.noShows ? 'text-warn' : ''}>{s.noShows}</strong></div>
        </div>

        {client.notes && (
          <dl className="kv-grid">
            <KeyValue label="Observações">{client.notes}</KeyValue>
          </dl>
        )}

        <h3 className="section-title">Histórico recente</h3>
        {history.length ? (
          <ul className="history">
            {history.map((a) => {
              const st = APPOINTMENT_STATUS[a.status];
              return (
                <li key={a.id}>
                  <button type="button" className="history__item" onClick={() => forms.openAppointmentDetail(a.id)}>
                    <span className="history__date">{formatDate(a.date, true)}<small>{a.start}</small></span>
                    <span className="history__svc">{services.get(a.serviceId)?.name ?? 'Serviço removido'}</span>
                    <span className="num">{money(a.priceCents)}</span>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="muted">Nenhum atendimento registrado ainda.</p>
        )}
        {hasHistory && <p className="muted small">Clientes com histórico não podem ser excluídos, só inativados, para preservar os relatórios.</p>}
      </div>
    </Modal>
  );
}
