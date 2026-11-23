import { useState } from 'react'
import {
  IconoCerrar, IconoCopiar, IconoCheck, IconoFuego,
  IconoCamion, IconoReloj, IconoUbicacion, IconoGrupo
} from '../../../../components/ui/Icono'
import { formatearParteOficial } from '../../../../data/asistenciasData'

export default function ModalVerParte({ asistencia, onCerrar }) {
  const [copiado, setCopiado] = useState(false)

  if (!asistencia) return null

  const parteTexto = formatearParteOficial(asistencia)

  const copiarAlPortapapeles = async () => {
    try {
      await navigator.clipboard.writeText(parteTexto)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch (err) {
      console.error('Error al copiar al portapapeles:', err)
    }
  }

  const esEmergencia = (asistencia.tipos || []).includes('Emergencia')
  const totalCupos = (asistencia.unidades || []).reduce((acc, u) => acc + (u.cupos || 0), 0)
  const bomberosEnCarro = (asistencia.personal || []).filter((p) => (p.etiquetas || []).includes('En Carro')).length

  return (
    <div className="modal-fondo" onClick={onCerrar}>
      <div className="modal-parte" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-parte__head">
          <div className="modal-parte__head-tit">
            <span className="modal-parte__badge-tipo">
              {asistencia.tipos.join(' · ')}
            </span>
            <h2>Parte Oficial de Despacho / Asistencia</h2>
            <span className="modal-parte__id">{asistencia.id}</span>
          </div>
          <button className="form-emergencia__cerrar" onClick={onCerrar} aria-label="Cerrar">
            <IconoCerrar width={20} />
          </button>
        </div>

        <div className="modal-parte__body">
          {/* Metadata rápida */}
          <div className="modal-parte__meta-grid">
            <div className="modal-parte__meta-item">
              <IconoReloj width={16} />
              <div>
                <strong>Fecha y Hora</strong>
                <span>{asistencia.fecha} · {asistencia.hora} hrs</span>
              </div>
            </div>
            <div className="modal-parte__meta-item">
              <IconoUbicacion width={16} />
              <div>
                <strong>Sector / Dirección</strong>
                <span>{asistencia.sector || 'No especificado'}</span>
              </div>
            </div>
            <div className="modal-parte__meta-item">
              <IconoCamion width={16} />
              <div>
                <strong>Unidades Convocadas</strong>
                <span>
                  {(asistencia.unidades || []).map((u) => u.id).join(', ') || 'Sin unidades'}
                </span>
              </div>
            </div>
            <div className="modal-parte__meta-item">
              <IconoGrupo width={16} />
              <div>
                <strong>Personal Asistente</strong>
                <span>{(asistencia.personal || []).length} voluntarios</span>
              </div>
            </div>
          </div>

          {/* Estado de cupos si hay unidades */}
          {totalCupos > 0 && (
            <div className="modal-parte__cupos-box">
              <div className="modal-parte__cupos-head">
                <span>Cupos de Material Mayor: <strong>{bomberosEnCarro} / {totalCupos} tripulantes</strong></span>
                <span className={`badge-cupo ${asistencia.cuposCompletos ? 'badge-cupo--lleno' : 'badge-cupo--parcial'}`}>
                  {asistencia.cuposCompletos ? '✓ Cupos Completos (Emitida)' : 'Dotación Parcial'}
                </span>
              </div>
              <div className="barra-progreso">
                <div
                  className="barra-progreso__fill"
                  style={{ width: `${Math.min(100, Math.round((bomberosEnCarro / totalCupos) * 100))}%` }}
                />
              </div>
            </div>
          )}

          {/* Consola de visualización idéntica al diagrama */}
          <div className="modal-parte__consola-wrap">
            <div className="modal-parte__consola-head">
              <span>Formato oficial de Bomberos de Chile (Visualización en tiempo real)</span>
              <button
                type="button"
                className={`btn-copiar ${copiado ? 'btn-copiar--exito' : ''}`}
                onClick={copiarAlPortapapeles}
              >
                {copiado ? <IconoCheck width={14} /> : <IconoCopiar width={14} />}
                {copiado ? '¡Copiado!' : 'Copiar parte'}
              </button>
            </div>
            <pre className="modal-parte__consola-texto">{parteTexto}</pre>
          </div>

          {/* Desglose de personal */}
          <div className="modal-parte__personal-resumen">
            <h3>Dotación registrada en el servicio</h3>
            <div className="modal-parte__tags-personal">
              {(asistencia.personal || []).map((p, idx) => (
                <div key={idx} className="chip-personal">
                  <span className="chip-personal__nombre">{p.nombre}</span>
                  <span className="chip-personal__rol">{p.rol}</span>
                  {p.unidad && p.unidad !== 'Sin carro' && (
                    <span className="chip-personal__unidad">{p.unidad}</span>
                  )}
                  {(p.etiquetas || []).map((et, i) => (
                    <span key={i} className="chip-personal__etiqueta">{et}</span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="form-emergencia__acciones">
          <button className="btn btn-fantasma" onClick={onCerrar}>Cerrar</button>
          <button className="btn btn-primario" onClick={copiarAlPortapapeles}>
            <IconoCopiar width={16} /> Copiar Formato de Despacho
          </button>
        </div>
      </div>
    </div>
  )
}
