import { IconoCerrar, IconoBasura } from '../../../../components/ui/Icono'

export default function ModalConfirmarEliminar({
  abierta,
  titulo,
  detalle,
  onConfirmar,
  onCancelar,
  eliminando = false
}) {
  if (!abierta) return null

  return (
    <div className="modal-fondo-centrado" onClick={onCancelar}>
      <div className="modal-confirmar-eliminar" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="modal-confirmar-eliminar__cerrar"
          onClick={onCancelar}
          title="Cerrar modal"
        >
          <IconoCerrar width={18} />
        </button>

        <div className="modal-confirmar-eliminar__icono-wrap">
          <IconoBasura width={30} />
        </div>

        <h3 className="modal-confirmar-eliminar__tit">¿Eliminar registro?</h3>

        {titulo && (
          <div className="modal-confirmar-eliminar__item">
            <strong>{titulo}</strong>
          </div>
        )}

        <p className="modal-confirmar-eliminar__desc">
          {detalle || 'Esta acción eliminará el registro, los partes oficiales y todas las dotaciones vinculadas en la base de datos de forma permanente.'}
        </p>

        <div className="modal-confirmar-eliminar__acciones">
          <button
            type="button"
            className="btn btn-fantasma modal-confirmar-eliminar__btn"
            onClick={onCancelar}
            disabled={eliminando}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-peligro modal-confirmar-eliminar__btn modal-confirmar-eliminar__btn--eliminar"
            onClick={onConfirmar}
            disabled={eliminando}
          >
            <IconoBasura width={15} />
            {eliminando ? 'Eliminando...' : 'Sí, eliminar'}
          </button>
        </div>
      </div>
    </div>
  )
}
