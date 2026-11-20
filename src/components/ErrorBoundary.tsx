/**
 * Isola falhas inesperadas: se uma tela ou formulário quebrar, só aquela área mostra o aviso
 * e o restante do Meu Negócio continua funcionando. Os dados não são tocados.
 */
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Icon } from './icons';
import { copyText } from './ui/Feedback';

export interface FallbackProps {
  error: Error;
  area: string;
  reset: () => void;
}

interface Props {
  /** Nome da área protegida, mostrado na mensagem ("a tela Agenda"). */
  area: string;
  children: ReactNode;
  /** Quando muda (por exemplo, a rota), o erro é limpo e a área tenta de novo. */
  resetKey?: unknown;
  fallback?: (props: FallbackProps) => ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // Ponto único para ligar um serviço de monitoramento na fase de lançamento.
    console.error(`[Meu Negócio] Falha isolada em ${this.props.area}:`, error, info.componentStack);
  }

  override componentDidUpdate(prev: Props): void {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  private reset = () => this.setState({ error: null });

  override render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    const props: FallbackProps = { error, area: this.props.area, reset: this.reset };
    return this.props.fallback ? this.props.fallback(props) : <AreaFallback {...props} />;
  }
}

function errorReport(error: Error, area: string): string {
  return [`Área: ${area}`, `Erro: ${error.message}`, `Endereço: ${window.location.href}`, `Data: ${new Date().toISOString()}`, '', error.stack ?? ''].join('\n');
}

export function AreaFallback({ error, area, reset }: FallbackProps) {
  return (
    <div className="crash" role="alert">
      <span className="crash__icon">
        <Icon name="alert" size={22} />
      </span>
      <div className="crash__body">
        <h2 className="crash__title">Algo deu errado em {area}</h2>
        <p>Esta parte foi isolada para não afetar o restante. Seus dados não foram alterados. Tente de novo ou use o menu para ir a outra tela.</p>
        <details className="crash__details">
          <summary>Detalhes para o suporte</summary>
          <pre>{error.message}</pre>
        </details>
        <div className="row-actions">
          <button type="button" className="btn btn--primary btn--md" onClick={reset}>
            <Icon name="refresh" size={18} />
            <span>Tentar de novo</span>
          </button>
          <button type="button" className="btn btn--secondary btn--md" onClick={() => void copyText(errorReport(error, area))}>
            <Icon name="copy" size={18} />
            <span>Copiar detalhes</span>
          </button>
        </div>
      </div>
    </div>
  );
}
