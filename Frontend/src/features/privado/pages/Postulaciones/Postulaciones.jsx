import { useState, useEffect, useCallback } from 'react'
import { useSesion } from '../../context/SesionContext'
import { IconoArchivo, IconoOjo, IconoCerrar, IconoSalir } from '../../../../components/ui/Icono'
import '../../estilos-panel.css'
import './Postulaciones.css'

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const DOCS_POSTULACION = [
  { clave: 'cedula', titulo: 'Cédula de Identidad' },
  { clave: 'antecedentes', titulo: 'Certificado de Antecedentes' },
  { clave: 'salud', titulo: 'Examen de Salud' },
]

function normalizarArchivoInfo(valor) {
  if (!valor) return { nombre: '', mime: '', disponible: false }
  if (typeof valor === 'string') return { nombre: valor, mime: '', disponible: false }
  return {
    nombre: valor.nombre || '',
    mime: valor.mime || '',
    disponible: Boolean(valor.disponible),
  }
}

export default function Postulaciones() {
  const { rut } = useSesion()
  const [postulaciones, setPostulaciones] = useState([])
  const [seleccionada, setSeleccionada] = useState(null)
  const [soloArchivos, setSoloArchivos] = useState(null)
  const [archivoVisor, setArchivoVisor] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [procesando, setProcesando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      setCargando(true)
      const res = await fetch(`${apiUrl}/api/Administracion/Postulaciones/listar/?rut=${encodeURIComponent(rut)}`)
      if (res.ok) {
        const data = await res.json()
        setPostulaciones(Array.isArray(data) ? data : [])
      }
    } catch (e) {
      console.error(e)
    } finally {
      setCargando(false)
    }
  }, [rut])

  useEffect(() => {
    if (rut) cargar()
  }, [rut, cargar])

  const responder = async (accion) => {
    if (!seleccionada) return
    try {
      setProcesando(true)
      const res = await fetch(`${apiUrl}/api/Administracion/Postulaciones/${seleccionada.db_id}/resolver/`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rut_solicitante: rut, accion }),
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

  const descargarArchivo = async (postulacion, tipoDoc, info) => {
    try {
      const url = `${apiUrl}/api/Administracion/Postulaciones/${postulacion.db_id}/archivo/${tipoDoc}/?rut=${encodeURIComponent(rut)}&download=1`
      const res = await fetch(url)
      if (!res.ok) return
      const blob = await res.blob()
      const blobUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = blobUrl
      a.download = info.nombre || `${tipoDoc}_${postulacion.id}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(blobUrl)
    } catch (e) {
      console.error('Error al descargar archivo de postulación:', e)
    }
  }

  const renderListaDocumentos = (postulacion) => (
    <div className="post-docs-lista">
      {DOCS_POSTULACION.map(({ clave, titulo }) => {
        const info = normalizarArchivoInfo(postulacion.archivos?.[clave])
        return (
          <div className="post-doc-item" key={clave}>
            <div className="post-doc-item__info">
              <strong>{titulo}</strong>
              <span className="post-doc-item__nombre">
                {info.nombre || 'No adjuntado'}
              </span>
            </div>
            <div className="post-doc-item__acciones">
              {info.disponible ? (
                <>
                  <button
                    type="button"
                    className="btn-mini btn-mini--primario"
                    onClick={() => setArchivoVisor({ postulacion, tipoDoc: clave, titulo, info })}
                  >
                    <IconoOjo width={13} /> Ver
                  </button>
                  <button
                    type="button"
                    className="btn-mini"
                    onClick={() => descargarArchivo(postulacion, clave, info)}
                  >
                    Descargar
                  </button>
                </>
              ) : (
                <span className="post-doc-item__sin-archivo">
                  {info.nombre ? 'Solo nombre registrado' : 'Sin archivo'}
                </span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )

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
                    <td>
                      <div className="post-docs-celda">
                        <span>{p.docs} / 3 adjuntos</span>
                        <button
                          type="button"
                          className="btn-mini"
                          onClick={() => setSoloArchivos(p)}
                          title="Ver archivos adjuntos"
                        >
                          <IconoArchivo width={13} /> Ver archivos
                        </button>
                      </div>
                    </td>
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

      {/* Modal rápido solo de documentos adjuntos */}
      {soloArchivos && (
        <div className="modal-fondo" onClick={() => setSoloArchivos(null)} role="dialog" aria-modal="true">
          <div className="modal" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <h2 className="modal__titulo">Documentos adjuntos</h2>
            <p className="modal__texto">
              {soloArchivos.nombre} · <strong>{soloArchivos.id}</strong>
            </p>

            {renderListaDocumentos(soloArchivos)}

            <div className="modal__acciones" style={{ justifyContent: 'flex-end', marginTop: 20 }}>
              <button type="button" className="btn btn-fantasma" onClick={() => setSoloArchivos(null)}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Detalle para el Capitán */}
      {seleccionada && (
        <div className="modal-fondo" onClick={() => !procesando && setSeleccionada(null)} role="dialog" aria-modal="true">
          <div className="modal" style={{ maxWidth: 600 }} onClick={(e) => e.stopPropagation()}>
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
              <div style={{ gridColumn: 'span 2' }}>
                <strong>Documentos adjuntos:</strong>
                {renderListaDocumentos(seleccionada)}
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

      {/* Modal visor de archivo adjunto */}
      {archivoVisor && (
        <ModalVisorArchivoPostulacion
          rut={rut}
          visor={archivoVisor}
          onDescargar={() => descargarArchivo(archivoVisor.postulacion, archivoVisor.tipoDoc, archivoVisor.info)}
          onCerrar={() => setArchivoVisor(null)}
        />
      )}
    </>
  )
}

function ModalVisorArchivoPostulacion({ rut, visor, onDescargar, onCerrar }) {
  const { postulacion, tipoDoc, titulo, info } = visor
  const [blobUrl, setBlobUrl] = useState('')
  const [mimeReal, setMimeReal] = useState(info.mime || '')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelado = false
    let urlCreada = ''

    const cargar = async () => {
      try {
        setCargando(true)
        setError('')
        const res = await fetch(
          `${apiUrl}/api/Administracion/Postulaciones/${postulacion.db_id}/archivo/${tipoDoc}/?rut=${encodeURIComponent(rut)}`
        )
        if (!res.ok) {
          throw new Error('No se pudo cargar el archivo adjunto.')
        }
        const blob = await res.blob()
        urlCreada = URL.createObjectURL(blob)
        if (!cancelado) {
          setBlobUrl(urlCreada)
          if (blob.type) setMimeReal(blob.type)
        } else {
          URL.revokeObjectURL(urlCreada)
        }
      } catch (err) {
        if (!cancelado) setError(err.message || 'Error al cargar el archivo.')
      } finally {
        if (!cancelado) setCargando(false)
      }
    }

    cargar()

    return () => {
      cancelado = true
      if (urlCreada) URL.revokeObjectURL(urlCreada)
    }
  }, [postulacion.db_id, tipoDoc, rut])

  const mimeLower = (mimeReal || '').toLowerCase()
  const nombreLower = (info.nombre || '').toLowerCase()
  const esPdf = mimeLower.includes('pdf') || nombreLower.endsWith('.pdf')
  const esImagen = mimeLower.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(nombreLower)

  return (
    <div className="modal-fondo" onClick={onCerrar} style={{ zIndex: 10050 }}>
      <div className="post-visor-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="post-visor-modal__head">
          <div>
            <h2><IconoArchivo width={19} /> {titulo}</h2>
            <span className="post-visor-modal__sub">
              {postulacion.nombre} ({postulacion.id}) · {info.nombre}
            </span>
          </div>
          <button type="button" className="post-visor-modal__cerrar" onClick={onCerrar} aria-label="Cerrar">
            <IconoCerrar width={20} />
          </button>
        </div>

        <div className="post-visor-modal__body">
          <div className="post-visor__contenedor">
            {cargando ? (
              <div className="post-visor__estado">Cargando vista previa del archivo...</div>
            ) : error ? (
              <div className="post-visor__estado">
                <p>{error}</p>
                <button type="button" className="btn btn-primario" onClick={onDescargar}>
                  Descargar archivo
                </button>
              </div>
            ) : esPdf && blobUrl ? (
              <iframe src={blobUrl} title={titulo} className="post-visor__iframe" />
            ) : esImagen && blobUrl ? (
              <img src={blobUrl} alt={titulo} className="post-visor__img" />
            ) : (
              <div className="post-visor__estado">
                <p>Vista previa no disponible para este formato ({info.nombre}).</p>
                <button type="button" className="btn btn-primario" onClick={onDescargar}>
                  Descargar archivo
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="post-visor-modal__acciones">
          <button type="button" className="btn btn-primario" onClick={onDescargar}>
            <IconoSalir width={15} style={{ transform: 'rotate(90deg)' }} /> Descargar
          </button>
          <button type="button" className="btn btn-fantasma" onClick={onCerrar}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  )
}
