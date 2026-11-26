import { IconoCerrar, IconoCalendario, IconoBasura, IconoAlerta } from '../../../../components/ui/Icono'

export default function ModalConfirmacionTurno({
  abierta,
  variante = 'eliminar',
  titulo,
  subtitulo,
  detalle,
  textoConfirmar = 'Confirmar',
  textoCancelar = 'Cancelar',
  procesando = false,
  onConfirmar,
  onCancelar,
}) {
  if (!abierta) return null

  const esPeligro = variante === 'eliminar' || variante === 'desinscribir'

  return (
    <div className="turno-modal-fondo" onClick={() => !procesando && onCancelar()}>
      <div
        className={`turno-modal ${esPeligro ? 'turno-modal--peligro' : ''}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <button
          type="button"
          className="turno-modal__cerrar"
          onClick={onCancelar}
          disabled={procesando}
          aria-label="Cerrar"
        >
          <IconoCerrar width={18} />
        </button>

        <div className={`turno-modal__icono ${esPeligro ? 'turno-modal__icono--peligro' : ''}`}>
          {variante === 'eliminar' ? (
            <IconoBasura width={26} />
          ) : variante === 'desinscribir' ? (
            <IconoCalendario width={26} />
          ) : (
            <IconoAlerta width={26} />
          )}
        </div>

        <h3 className="turno-modal__titulo">{titulo}</h3>

        {subtitulo && (
          <div className="turno-modal__chip">
            <strong>{subtitulo}</strong>
          </div>
        )}

        {detalle && <p className="turno-modal__detalle">{detalle}</p>}

        <div className="turno-modal__acciones">
          <button
            type="button"
            className="btn btn-fantasma turno-modal__btn"
            onClick={onCancelar}
            disabled={procesando}
          >
            {textoCancelar}
          </button>
          <button
            type="button"
            className={`btn turno-modal__btn ${esPeligro ? 'turno-modal__btn--peligro' : 'btn-primario'}`}
            onClick={onConfirmar}
            disabled={procesando}
          >
            {procesando ? 'Procesando...' : textoConfirmar}
          </button>
        </div>
      </div>
    </div>
  )
}
