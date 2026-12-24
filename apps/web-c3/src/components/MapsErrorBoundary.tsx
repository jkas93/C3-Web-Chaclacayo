import { Component, type ErrorInfo, type ReactNode } from 'react';

interface MapsErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackDescription?: string;
}

interface MapsErrorBoundaryState {
  hasError: boolean;
}

export class MapsErrorBoundary extends Component<MapsErrorBoundaryProps, MapsErrorBoundaryState> {
  state: MapsErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): MapsErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Error renderizando mapa o vista C3:', error, info.componentStack);
  }

  private handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            margin: '1.5rem',
            padding: '1.5rem',
            borderRadius: 'var(--c3-radius-lg, 12px)',
            background: '#fff5f5',
            border: '1px solid #fecaca',
            color: '#991b1b',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
            maxWidth: '560px',
          }}
        >
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
            {this.props.fallbackTitle ?? 'No se pudo cargar el mapa interactivo'}
          </h2>
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#7f1d1d' }}>
            {this.props.fallbackDescription
              ?? 'Verifique la conectividad, la autorización del dominio en Google Maps API Key o utilice las vistas de Incidentes y Unidades.'}
          </p>
          <div>
            <button type="button" className="btn btn--primary" onClick={this.handleRetry}>
              Reintentar carga
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
