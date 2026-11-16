import { useState, useEffect } from 'react'
import { useSesion } from '../../context/SesionContext'
import { IconoBandeja, IconoOjo, IconoCheck, IconoCerrar } from '../../../../components/ui/Icono'
import '../../estilos-panel.css'

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export default function Postulaciones() {
  const { rut } = useSesion()
  const [postulaciones, setPostulaciones] = useState([])
  const [seleccionada, setSeleccionada] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [procesando, setProcesando] = useState(false)

  const cargar = async () => {
    try {
      setCargando(true)
      const res = await fetch(`${apiUrl}/api/Administracion/Postulaciones/listar/?rut=${rut}`)
      if (res.ok) {
        const data = await res.json()
        setPostulaciones(data)
      }
    } catch (e) {
      console.error(e)
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    if (rut) cargar()
  }, [rut])

  const responder = async (accion) => {
    if (!seleccionada) return
    try {
      setProcesando(true)
      const res = await fetch(`${apiUrl}/api/Administracion/Postulaciones/${seleccionada.db_id}/resolver/`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rut_solicitante: rut, accion })
      })

      if (res.ok) {
        setSeleccionada(null)
        cargar()
      }
    } catch (e) {
      console.error(e)
    } finally {
      setProcesando(false)
    }
  }

  return (
    <>
      <div className="vista-head">
        <h1>Postulaciones</h1>
        <p>Bandeja de solicitudes de ingreso recibidas desde el sitio público para revisión del mando.</p>
      </div>

      <div className="panel-box">
        <div className="tabla-scroll">
          <table className="tabla">
            <thead>
              <tr>
                <th>Código</th>
                <th>Postulante</th>
                <th>Fecha</th>
                <th>Documentos</th>
                <th>Estado</th>
                <th style={{ textAlign: 'right' }}>Acción</th>
              </tr>
            </thead>
            <tbody>
              {cargando ? (
                <tr><td colSpan="6" style={{ textAlign: 'center', padding: 20 }}>Cargando solicitudes...</td></tr>
              ) : postulaciones.length === 0 ? (
                <tr><td colSpan="6" style={{ textAlign: 'center', padding: 20 }}>No hay postulaciones registradas.</td></tr>
              ) : (
                postulaciones.map((p) => (
                  <tr key={p.id}>
                    <td className="tabla__nombre" style={{ fontFamily: 'var(--display)' }}>{p.id}</td>
                    <td>{p.nombre}</td>
                    <td>{p.fecha}</td>
                    <td>{p.docs} / 3 adjuntos</td>
                    <td>
                      <span className={`chip chip--${p.estado}`}>
                        {p.estado.toUpperCase()}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="btn-mini" onClick={() => setSeleccionada(p)}>
                        <IconoOjo width={14} /> Revisar
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Detalle para el Capitán */}
      {seleccionada && (
        <div className="modal-fondo" role="dialog" aria-modal="true">
          <div className="modal" style={{ maxWidth: 580 }}>
            <h2 className="modal__titulo">Ficha de Postulación</h2>
            <p className="modal__texto">Código: <strong>{seleccionada.id}</strong></p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, margin: '16px 0', textAlign: 'left' }}>
              <div><strong>RUT:</strong> {seleccionada.rut}</div>
              <div><strong>N° Documento:</strong> {seleccionada.numero_documento}</div>
              <div><strong>Nacimiento:</strong> {seleccionada.fecha_nacimiento}</div>
              <div><strong>Teléfono:</strong> {seleccionada.telefono}</div>
              <div style={{ gridColumn: 'span 2' }}><strong>Correo:</strong> {seleccionada.correo}</div>
              <div style={{ gridColumn: 'span 2' }}>
                <strong>Motivación:</strong>
                <p style={{ marginTop: 4, background: 'var(--carbon-2)', padding: 10, borderRadius: 6 }}>{seleccionada.motivacion}</p>
              </div>
            </div>

            <div className="modal__acciones" style={{ justifyContent: 'space-between', marginTop: 20 }}>
              <button className="btn btn-fantasma" onClick={() => setSeleccionada(null)} disabled={procesando}>
                Cerrar
              </button>
              
              {seleccionada.estado === 'pendiente' && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-peligro" onClick={() => responder('RECHAZAR')} disabled={procesando}>
                    Rechazar
                  </button>
                  <button className="btn btn-primario" onClick={() => responder('APROBAR')} disabled={procesando}>
                    Aprobar como Aspirante
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}