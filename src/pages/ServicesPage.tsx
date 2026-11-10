import { useMemo, useState } from 'react';
import type { Service } from '@/types';
import { useStore } from '@/store/AppStore';
import { useForms } from '@/features/FormsHost';
import { Badge, Button, Chip, EmptyState, PageHeader, SearchInput, Select, Switch, useFeedback } from '@/components/ui';
import { Icon } from '@/components/icons';
import { addDays, todayISO } from '@/lib/dates';
import { duration, matches, money, percent } from '@/lib/format';
import { serviceRanking } from '@/lib/metrics';

type SortKey = 'nome' | 'preco' | 'margem' | 'procura';

export function ServicesPage() {
  const { data, save, remove } = useStore();
  const forms = useForms();
  const { toast, confirm } = useFeedback();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [sort, setSort] = useState<SortKey>('procura');
  const today = todayISO();

  const categories = useMemo(() => Array.from(new Set(data.services.map((s) => s.category))).sort(), [data.services]);
  const last90 = useMemo(() => {
    const rows = serviceRanking(data.appointments, data.services, addDays(today, -89), today);
    return new Map(rows.map((r) => [r.service.id, r]));
  }, [data.appointments, data.services, today]);

  const list = data.services
    .filter((s) => (showInactive || s.active) && (!category || s.category === category) && matches(query, s.name, s.category, s.description))
    .sort((a, b) => {
      const marginPct = (s: Service) => (s.priceCents ? (s.priceCents - s.costCents) / s.priceCents : 0);
      switch (sort) {
        case 'preco':
          return b.priceCents - a.priceCents;
        case 'margem':
          return marginPct(b) - marginPct(a);
        case 'procura':
          return (last90.get(b.id)?.count ?? 0) - (last90.get(a.id)?.count ?? 0);
        default:
          return a.name.localeCompare(b.name, 'pt-BR');
      }
    });

  const inUse = (id: string) => data.appointments.some((a) => a.serviceId === id);

  async function del(s: Service) {
    if (inUse(s.id)) {
      const ok = await confirm({
        title: 'Este serviço tem histórico',
        body: <p>“{s.name}” aparece em atendimentos já registrados. Para não perder os relatórios, ele será desativado em vez de excluído.</p>,
        confirmLabel: 'Desativar serviço',
      });
      if (ok) {
        save('services', { ...s, active: false });
        toast('Serviço desativado.', 'info');
      }
      return;
    }
    const ok = await confirm({ title: `Excluir “${s.name}”?`, body: <p>Esta ação não pode ser desfeita.</p>, confirmLabel: 'Excluir', tone: 'danger' });
    if (ok) {
      remove('services', s.id);
      toast('Serviço excluído.', 'info');
    }
  }

  const activeCount = data.services.filter((s) => s.active).length;
  const avgTicket = (() => {
    const rows = [...last90.values()];
    const count = rows.reduce((s, r) => s + r.count, 0);
    return count ? Math.round(rows.reduce((s, r) => s + r.revenue, 0) / count) : 0;
  })();

  return (
    <div className="page">
      <PageHeader
        title="Serviços"
        description={`${activeCount} serviços disponíveis · ticket médio de ${money(avgTicket)} nos últimos 90 dias`}
        actions={<Button variant="primary" icon="plus" onClick={() => forms.openService()}>Novo serviço</Button>}
      />

      <div className="toolbar">
        <SearchInput value={query} onChange={setQuery} placeholder="Buscar serviço" label="Buscar serviços" />
        <div className="toolbar__row">
          <div className="chips" role="group" aria-label="Filtrar por categoria">
            <Chip active={!category} onClick={() => setCategory('')}>Todas</Chip>
            {categories.map((c) => (
              <Chip key={c} active={category === c} onClick={() => setCategory(c)}>{c}</Chip>
            ))}
          </div>
          <div className="toolbar__selects">
            <Select
              label="Ordenar"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              fieldClass="field--inline"
              options={[
                { value: 'procura', label: 'Mais procurados' },
                { value: 'preco', label: 'Maior preço' },
                { value: 'margem', label: 'Maior margem' },
                { value: 'nome', label: 'Nome (A–Z)' },
              ]}
            />
            <Switch label="Mostrar inativos" checked={showInactive} onChange={setShowInactive} id="svc-inactive" />
          </div>
        </div>
      </div>

      {list.length ? (
        <div className="svc-grid">
          {list.map((s) => {
            const margin = s.priceCents - s.costCents;
            const stats = last90.get(s.id);
            return (
              <article key={s.id} className={`svc-card ${s.active ? '' : 'is-inactive'}`}>
                <header className="svc-card__head">
                  <span className={`svc-dot svc--${s.color}`} aria-hidden="true" />
                  <div className="svc-card__titles">
                    <h2>{s.name}</h2>
                    <span>{s.category}</span>
                  </div>
                  {!s.active && <Badge>Inativo</Badge>}
                </header>
                {s.description && <p className="svc-card__desc">{s.description}</p>}
                <dl className="svc-card__facts">
                  <div><dt>Preço</dt><dd>{money(s.priceCents)}</dd></div>
                  <div><dt>Duração</dt><dd>{duration(s.durationMin)}</dd></div>
                  <div><dt>Margem</dt><dd className={margin < 0 ? 'text-bad' : ''}>{percent(s.priceCents ? margin / s.priceCents : 0)}</dd></div>
                  <div><dt>Últimos 90 dias</dt><dd>{stats ? `${stats.count}×` : '—'}</dd></div>
                </dl>
                <footer className="svc-card__foot">
                  <span className="muted small">
                    <Icon name="clock" size={14} /> {money(Math.round((s.priceCents / s.durationMin) * 60))}/hora
                  </span>
                  <div className="svc-card__actions">
                    <Button size="sm" variant="ghost" iconOnly icon="trash" onClick={() => del(s)}>Excluir {s.name}</Button>
                    <Button size="sm" icon="edit" onClick={() => forms.openService(s)}>Editar</Button>
                  </div>
                </footer>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon="servicos"
          title="Nenhum serviço encontrado"
          description="Ajuste a busca ou cadastre um novo serviço."
          action={<Button variant="primary" icon="plus" onClick={() => forms.openService()}>Novo serviço</Button>}
        />
      )}
    </div>
  );
}
