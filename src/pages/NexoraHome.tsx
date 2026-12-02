import { useEffect, useState } from 'react';
import './nexora-home.css';

const segments = [
  { name: 'Commerce', label: 'Mercados e adegas', mark: '01', detail: 'Estoque, PDV e caixa', items: ['Reposição simplificada', 'Código de barras', 'Alertas de estoque'], metric: 'Produtos disponíveis', value: '486', rows: ['Vendas no balcão', 'Reposição', 'Fechamento de caixa'] },
  { name: 'Food', label: 'Restaurantes e pizzarias', mark: '02', detail: 'Cardápio, cozinha e delivery', items: ['Pedidos pelo seu link', 'Central da cozinha', 'Entregas em dois toques'], metric: 'Pedidos de hoje', value: '48', rows: ['Recebido', 'Em preparo', 'Pronto para entrega'] },
  { name: 'Beauty', label: 'Beleza e atendimento domiciliar', mark: '03', detail: 'Agenda, clientes e pagamentos', items: ['Agendamento online', 'Lista de espera', 'Lembretes de manutenção'], metric: 'Atendimentos de hoje', value: '12', rows: ['09:00 · Extensão de cílios', '11:30 · Alongamento', '15:00 · Tranças'] },
  { name: 'Pet', label: 'Pet shops e banho e tosa', mark: '04', detail: 'Serviços, produtos e mensalistas', items: ['Agenda de serviços', 'Pacotes mensais', 'Aviso de retirada'], metric: 'Pets em atendimento', value: '5', rows: ['Recebidos', 'Em banho e tosa', 'Finalizados'] },
  { name: 'Fashion', label: 'Moda e varejo', mark: '05', detail: 'Catálogo e estoque por variação', items: ['Loja virtual', 'Tamanhos e cores', 'Vendas sob encomenda'], metric: 'Peças em estoque', value: '582', rows: ['Pedidos online', 'Produtos disponíveis', 'Vendas presenciais'] },
  { name: 'Auto', label: 'Oficinas de motos e carros', mark: '06', detail: 'Orçamentos e ordens de serviço', items: ['Consulta de OS sem conta', 'Aprovação de orçamento', 'Recibo automático'], metric: 'Veículos na oficina', value: '12', rows: ['Aguardando aprovação', 'Em manutenção', 'Pronto para retirada'] },
] as const;

export default function NexoraHome() {
  const [selected, setSelected] = useState<number>(0);
  const current = segments[selected];
  useEffect(() => {
    document.title = 'Nexora by Zênite — Gestão para quem empreende';
  }, []);
  return (
    <div className="nx-home">
      <a className="nx-skip" href="#nx-main">Ir ao conteúdo</a>
      <header className="nx-header nx-wrap">
        <a href="#inicio" className="nx-brand" aria-label="Nexora by Zênite, início"><span className="nx-symbol" aria-hidden="true">✳</span><span>nexora<span className="nx-dot">.</span><small>BY ZÊNITE</small></span></a>
        <nav aria-label="Navegação principal"><a href="#segmentos">Segmentos</a><a href="#recursos">Recursos</a><a href="#planos">Plano</a></nav>
        <a className="nx-outline" href="/">Abrir demonstração ↗</a>
      </header>
      <main id="nx-main">
        <section id="inicio" className="nx-wrap nx-hero">
          <div className="nx-hero-copy">
            <p className="nx-kicker"><span /> TECNOLOGIA PARA QUEM EMPREENDE</p>
            <h1>Seu negócio.<br/>No próximo <em>nível.</em></h1>
            <p className="nx-lead">Organize suas vendas, clientes, estoque, agenda e finanças em uma plataforma que se adapta ao seu jeito de trabalhar.</p>
            <div className="nx-actions"><a className="nx-primary" href="#segmentos">Encontre seu segmento <span aria-hidden="true">↗</span></a><a className="nx-text-link" href="#recursos">Conheça a Nexora ↓</a></div>
            <p className="nx-note">Em desenvolvimento · Demonstração e funcionalidades planejadas.</p>
          </div>
          <div className="nx-product" aria-label="Exemplo de painel de gestão com dados fictícios">
            <div className="nx-product-top"><span>nexora. <small> / {current.name}</small></span><span className="nx-demo-tag">DEMONSTRAÇÃO</span></div>
            <div className="nx-dash">
              <div className="nx-dash-heading"><div><small>VISÃO GERAL</small><h2>Seu negócio em foco.</h2></div><span>Este mês ▾</span></div>
              <div className="nx-metrics"><div><small>Receita mensal</small><strong>R$ 24.850</strong><span>Exemplo ilustrativo</span></div><div><small>{current.metric}</small><strong>{current.value}</strong><span>Nexora {current.name}</span></div></div>
              <div className="nx-graph"><div><strong>Desempenho</strong><small>Receitas</small></div><svg viewBox="0 0 320 112" role="img" aria-label="Gráfico ilustrativo de crescimento de receitas"><path d="M0 28H320 M0 55H320 M0 82H320" stroke="#dcded2" strokeDasharray="4 5" fill="none"/><path d="M0 92L34 81L72 85L106 54L145 63L181 40L218 48L252 21L286 28L320 9V112H0Z" fill="#dfe6ce"/><path d="M0 92L34 81L72 85L106 54L145 63L181 40L218 48L252 21L286 28L320 9" fill="none" stroke="#53643c" strokeWidth="3" strokeLinejoin="round"/></svg><div className="nx-months"><span>Jul</span><span>Ago</span><span>Set</span><span>Out</span><span>Nov</span></div></div>
              <div className="nx-activity">{current.rows.map(row=><div key={row}><span className="nx-activity-dot"/>{row}<span aria-hidden="true">↗</span></div>)}</div>
            </div>
          </div>
        </section>
        <section id="segmentos" className="nx-wrap nx-section">
          <p className="nx-kicker">01 / FEITA PARA VOCÊ</p>
          <h2>Negócios diferentes.<br/>Uma única plataforma.</h2>
          <p className="nx-section-lead">Selecione seu segmento para conhecer os recursos planejados e explorar a demonstração acima.</p>
          <div className="nx-segments">{segments.map((segment,i)=><button key={segment.name} type="button" aria-pressed={selected===i} className={'nx-segment'+(selected===i?' nx-selected':'')} onClick={()=>setSelected(i)}><span className="nx-number">{segment.mark} <span>↗</span></span><strong>Nexora {segment.name}</strong><span>{segment.label}</span><small>{segment.detail}</small></button>)}</div>
          <div className="nx-selected-detail" aria-live="polite"><div><small>RECURSOS PLANEJADOS</small><h3>Nexora {current.name}</h3></div><ul>{current.items.map(item=><li key={item}>{item}</li>)}</ul></div>
        </section>
        <section id="recursos" className="nx-wrap nx-section">
          <p className="nx-kicker">02 / TUDO CONECTADO</p><h2>Menos trabalho manual.<br/>Mais tempo para crescer.</h2>
          <div className="nx-features">{[['01','Gestão financeira','Acompanhe entradas, despesas e recebimentos.'],['02','Operação simplificada','Organize seu dia com os módulos adequados ao seu segmento.'],['03','Clientes e comunicação','Centralize relacionamentos, retornos e notificações.'],['04','Seu negócio online','Compartilhe seu catálogo, agenda ou serviços pelo seu próprio link.']].map(([n,t,d])=><article key={n}><small>{n}</small><h3>{t}</h3><p>{d}</p></article>)}</div>
        </section>
        <section id="planos" className="nx-wrap nx-plan"><div><p className="nx-kicker">03 / ACESSÍVEL POR NATUREZA</p><h2>Grandes possibilidades.<br/>Preço de pequeno negócio.</h2><p>Preço base planejado. Mensagens e tarifas de pagamento terão condições próprias. A contratação será habilitada após a homologação.</p></div><div className="nx-price"><small>ASSINATURA BASE</small><strong>R$ 29,90<span>/mês</span></strong><a className="nx-primary" href="#segmentos">Explore seu segmento ↗</a></div></section>
      </main>
      <footer className="nx-wrap nx-footer"><strong>nexora. <small>BY ZÊNITE</small></strong><span>Uma solução Zênite · Prévia de desenvolvimento</span><a href="#inicio">Voltar ao início ↑</a></footer>
    </div>
  );
}
