import { Component } from 'react'

export default class MapaErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    console.error('Error al renderizar el mapa de Material Mayor:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mapa-fallback" role="alert">
          <p>No se pudo cargar el mapa interactivo en este momento.</p>
          <button
            type="button"
            className="btn-mini"
            onClick={() => this.setState({ hasError: false })}
          >
            Reintentar
          </button>
        </div>
      )
    }

    return this.props.children
  }
}
