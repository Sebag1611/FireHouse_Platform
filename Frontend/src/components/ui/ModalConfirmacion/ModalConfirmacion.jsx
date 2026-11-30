import { useEffect } from 'react'
import { IconoCerrar, IconoBasura, IconoAlerta } from '../Icono'
import './ModalConfirmacion.css'

/**
 * Modal de confirmación reutilizable (reemplaza window.confirm nativo).
 * Se adapta automáticamente a modo claro y oscuro mediante tokens CSS.
 */
export default function ModalConfirmacion({
  abierta,
  variante = 'peligro',
  icono = null,
  titulo = '¿Confirmar acción?',
  subtitulo = '',
  detalle = '',
  textoConfirmar = 'Sí, eliminar',
  textoCancelar = 'Cancelar',
  procesando = false,
  onConfirmar,
  onCancelar,
}) {
  useEffect(() => {
    if (!abierta) return
    const manejarTecla = (e) => {
      if (e.key === 'Escape' && !procesando) {
        onCancelar?.()
      }
    }
    window.addEventListener('keydown', manejarTecla)
    return () => window.removeEventListener('keydown', manejarTecla)
  }, [abierta, procesando, onCancelar])

  if (!abierta) return null

  const esPeligro = variante === 'peligro'
  const esAviso = variante === 'aviso'

  return (
    <div
      className="ui-modal-fondo"
      onClick={() => !procesando && onCancelar?.()}
    >
      <div
        className={`ui-modal-confirm ui-modal-confirm--${variante}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ui-modal-confirm-titulo"
      >
        <button
          type="button"
          className="ui-modal-confirm__cerrar"
          onClick={onCancelar}
          disabled={procesando}
          aria-label="Cerrar"
        >
          <IconoCerrar width={18} />
        </button>

        <div className={`ui-modal-confirm__icono ui-modal-confirm__icono--${variante}`}>
          {icono || (esPeligro ? <IconoBasura width={26} /> : <IconoAlerta width={26} />)}
        </div>

        <h3 id="ui-modal-confirm-titulo" className="ui-modal-confirm__titulo">
          {titulo}
        </h3>

        {subtitulo && (
          <div className="ui-modal-confirm__chip">
            <strong>{subtitulo}</strong>
          </div>
        )}

        {detalle && <p className="ui-modal-confirm__detalle">{detalle}</p>}

        <div className="ui-modal-confirm__acciones">
          <button
            type="button"
            className="btn btn-fantasma ui-modal-confirm__btn"
            onClick={onCancelar}
            disabled={procesando}
          >
            {textoCancelar}
          </button>
          <button
            type="button"
            className={`btn ui-modal-confirm__btn ${
              esPeligro
                ? 'ui-modal-confirm__btn--peligro'
                : esAviso
                  ? 'ui-modal-confirm__btn--aviso'
                  : 'btn-primario'
            }`}
            onClick={onConfirmar}
            disabled={procesando}
          >
            {esPeligro && <IconoBasura width={15} />}
            {procesando ? 'Procesando...' : textoConfirmar}
          </button>
        </div>
      </div>
    </div>
  )
}
