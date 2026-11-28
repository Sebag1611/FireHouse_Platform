import { Component } from 'react'

export default class MapaErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, errorMessage: '' }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || '' }
  }

  componentDidCatch(error, info) {
    console.error('Error al renderizar el mapa de Material Mayor:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mapa-fallback" role="alert">
          <div>
            <p>No se pudo cargar el mapa interactivo en este momento.</p>
            {this.state.errorMessage && (
              <small style={{ color: 'var(--gris-tenue)' }}>{this.state.errorMessage}</small>
            )}
          </div>
          <button
            type="button"
            className="btn-mini"
            onClick={() => this.setState({ hasError: false, errorMessage: '' })}
          >
            Reintentar
          </button>
        </div>
      )
    }

    return this.props.children
  }
}
