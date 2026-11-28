import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { IconoArchivo, IconoCheck } from '../../../../components/ui/Icono'
import { formatearRutConGuion, formatearTelefono } from '../../../../data/formatoChileno'
import '../../../../assets/styles/formularios.css'
import './Postular.css'

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000'
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const FORMATOS = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png']
const MAX_MB = 5

// Validador y limpiador de número de documento chileno (letras y números, 8 a 10 chars)
function limpiarNumeroDocumento(valor) {
  if (!valor) return ''
  return valor.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 10)
}

function esDocumentoValido(doc) {
  if (!doc) return false
  return /^[A-Z0-9]{8,10}$/.test(doc.trim())
}

// Calcular fecha máxima permitida para tener al menos 18 años hoy
const calcularFechaMax18 = () => {
  const d = new Date()
  d.setFullYear(d.getFullYear() - 18)
  return d.toISOString().split('T')[0]
}

const DOCUMENTOS = [
  { clave: 'cedula', titulo: 'Cédula de Identidad', ayuda: 'Ambos lados, en un solo archivo PDF o imagen.' },
  { clave: 'antecedentes', titulo: 'Certificado de Antecedentes', ayuda: 'Documento vigente emitido por el Registro Civil.' },
  { clave: 'salud', titulo: 'Examen de Salud', ayuda: 'Certificado médico que acredite aptitud física.' },
]

const vacio = {
  nombre: '',
  rut: '',
  numero_documento: '',
  fecha_nacimiento: '',
  email: '',
  telefono: '',
  motivacion: '',
}

export default function Postular() {
  const [datos, setDatos] = useState(vacio)
  const [archivos, setArchivos] = useState({})
  const [errores, setErrores] = useState({})
  const [codigo, setCodigo] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const inputs = useRef({})
  const navigate = useNavigate()

  const cambiar = (e) => {
    let valor = e.target.value
    
    if (e.target.name === 'rut') {
      valor = formatearRutConGuion(valor)
    }
    
    if (e.target.name === 'telefono') {
      valor = formatearTelefono(valor)
    }

    if (e.target.name === 'numero_documento') {
      valor = limpiarNumeroDocumento(valor)
    }

    setDatos({ ...datos, [e.target.name]: valor })
    setErrores({ ...errores, [e.target.name]: undefined })
  }

  const elegirArchivo = (clave, e) => {
    const f = e.target.files[0]
    if (!f) return
    if (!FORMATOS.includes(f.type)) {
      setErrores({ ...errores, [clave]: 'Solo se permite PDF, JPG o PNG.' })
      return
    }
    if (f.size > MAX_MB * 1024 * 1024) {
      setErrores({ ...errores, [clave]: `El archivo supera los ${MAX_MB} MB.` })
      return
    }
    setErrores({ ...errores, [clave]: undefined })
    setArchivos({ ...archivos, [clave]: f })
  }

  const validar = () => {
    const err = {}
    if (!datos.nombre.trim()) err.nombre = 'Ingresa tu nombre completo.'
    
    if (!datos.rut.trim()) {
      err.rut = 'Ingresa tu RUT.'
    } else if (datos.rut.replace(/\D/g, '').length < 8) {
      err.rut = 'RUT incompleto.'
    }

    if (!datos.numero_documento.trim()) {
      err.numero_documento = 'Ingresa el número de documento de tu cédula.'
    } else if (!esDocumentoValido(datos.numero_documento)) {
      err.numero_documento = 'Debe tener entre 8 y 10 caracteres alfanuméricos (ej: A123456789).'
    }

    if (!datos.fecha_nacimiento) {
      err.fecha_nacimiento = 'Ingresa tu fecha de nacimiento.'
    } else {
      const fechaNac = new Date(datos.fecha_nacimiento)
      const hoy = new Date()
      let edad = hoy.getFullYear() - fechaNac.getFullYear()
      const mes = hoy.getMonth() - fechaNac.getMonth()
      if (mes < 0 || (mes === 0 && hoy.getDate() < fechaNac.getDate())) {
        edad--
      }
      if (edad < 18) {
        err.fecha_nacimiento = 'Debes tener al menos 18 años cumplidos para postular.'
      }
    }

    if (!datos.email.trim()) {
      err.email = 'Ingresa tu correo.'
    } else if (!REGEX_EMAIL.test(datos.email)) {
      err.email = 'El formato del correo no es válido.'
    }

    if (!datos.telefono.trim()) {
      err.telefono = 'Ingresa un teléfono de contacto.'
    } else if (datos.telefono.replace(/\D/g, '').length < 11) {
      err.telefono = 'Teléfono incompleto (+56 9 XXXX XXXX).'
    }

    if (!datos.motivacion.trim()) {
      err.motivacion = 'Cuéntanos por qué quieres postular.'
    }

    DOCUMENTOS.forEach((d) => {
      if (!archivos[d.clave]) err[d.clave] = 'Este documento es obligatorio.'
    })

    return err
  }

  const enviar = async (e) => {
    e.preventDefault()
    const err = validar()
    setErrores(err)
    if (Object.keys(err).length > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    setEnviando(true)

    try {
      const formData = new FormData()
      formData.append('rut', datos.rut)
      formData.append('nombre_completo', datos.nombre)
      formData.append('correo', datos.email)
      formData.append('telefono', datos.telefono)
      formData.append('numero_documento', datos.numero_documento)
      formData.append('fecha_nacimiento', datos.fecha_nacimiento)
      formData.append('motivacion', datos.motivacion)
      formData.append('doc_cedula', archivos.cedula?.name || 'cedula_adjunta.pdf')
      formData.append('doc_antecedentes', archivos.antecedentes?.name || 'antecedentes_adjuntos.pdf')
      formData.append('doc_salud', archivos.salud?.name || 'salud_adjunta.pdf')
      if (archivos.cedula) formData.append('archivo_cedula', archivos.cedula)
      if (archivos.antecedentes) formData.append('archivo_antecedentes', archivos.antecedentes)
      if (archivos.salud) formData.append('archivo_salud', archivos.salud)

      const res = await fetch(`${apiUrl}/api/Administracion/Postulaciones/crear/`, {
        method: 'POST',
        body: formData
      })

      const data = await res.json()
      if (!res.ok) {
        setErrores({ rut: data.error || 'Ocurrió un error al procesar la solicitud.' })
        setEnviando(false)
        window.scrollTo({ top: 0, behavior: 'smooth' })
        return
      }

      setCodigo(data.codigo)
      setEnviando(false)
    } catch (error) {
      console.error(error)
      setErrores({ rut: 'No se pudo conectar con el servidor.' })
      setEnviando(false)
    }
  }

  const nuevaPostulacion = () => {
    setDatos(vacio)
    setArchivos({})
    setErrores({})
    setCodigo(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <>
      <header className="page-head">
        <div className="contenedor">
          <span className="eyebrow">Únete a la compañía</span>
          <h1>Postulación de voluntarios</h1>
          <p>Da el primer paso para servir a la comunidad de Calama. Envía tu solicitud y documentos de forma digital.</p>
        </div>
      </header>

      <section className="seccion">
        <div className="contenedor form-wrap">
          <div className="form-info">
            <h2>Antes de postular</h2>
            <p>Ten a mano los tres documentos requeridos en formato PDF, JPG o PNG (máximo {MAX_MB} MB cada uno).</p>
            <div className="form-info__lista">
              {[
                ['Ser mayor de 18 años', 'Requisito para el voluntariado.'],
                ['Residir en Calama', 'Disponibilidad para acudir al cuartel.'],
                ['Vocación de servicio', 'Compromiso, disciplina y trabajo en equipo.'],
              ].map(([t, s]) => (
                <div className="form-info__item" key={t}>
                  <IconoCheck width={22} />
                  <div>
                    <strong>{t}</strong>
                    <span>{s}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form className="formulario" onSubmit={enviar} noValidate>
            <h3 className="form-bloque-titulo">Datos personales</h3>

            <div className="campo">
              <label htmlFor="nombre">Nombre completo <span className="req">*</span></label>
              <input
                id="nombre"
                name="nombre"
                value={datos.nombre}
                onChange={cambiar}
                placeholder="Nombre y apellidos"
                className={errores.nombre ? 'invalido' : ''}
              />
              {errores.nombre && <span className="campo__error">{errores.nombre}</span>}
            </div>

            <div className="campo campo--fila">
              <div>
                <label htmlFor="rut">RUT <span className="req">*</span></label>
                <input
                  id="rut"
                  name="rut"
                  value={datos.rut}
                  onChange={cambiar}
                  placeholder="12345678-9"
                  maxLength={10}
                  className={errores.rut ? 'invalido' : ''}
                />
                {errores.rut && <span className="campo__error">{errores.rut}</span>}
              </div>
              <div>
                <label htmlFor="numero_documento">N° de Documento <span className="req">*</span></label>
                <input
                  id="numero_documento"
                  name="numero_documento"
                  value={datos.numero_documento}
                  onChange={cambiar}
                  placeholder="Ej: A123456789"
                  maxLength={10}
                  className={errores.numero_documento ? 'invalido' : ''}
                />
                {errores.numero_documento && <span className="campo__error">{errores.numero_documento}</span>}
              </div>
            </div>

            <div className="campo campo--fila">
              <div>
                <label htmlFor="fecha_nacimiento">Fecha de nacimiento <span className="req">*</span></label>
                <input
                  id="fecha_nacimiento"
                  name="fecha_nacimiento"
                  type="date"
                  max={calcularFechaMax18()}
                  value={datos.fecha_nacimiento}
                  onChange={cambiar}
                  className={errores.fecha_nacimiento ? 'invalido' : ''}
                />
                {errores.fecha_nacimiento && <span className="campo__error">{errores.fecha_nacimiento}</span>}
              </div>
              <div>
                <label htmlFor="telefono">Teléfono <span className="req">*</span></label>
                <input
                  id="telefono"
                  name="telefono"
                  value={datos.telefono}
                  onChange={cambiar}
                  placeholder="+56 9 1234 5678"
                  maxLength={17}
                  className={errores.telefono ? 'invalido' : ''}
                />
                {errores.telefono && <span className="campo__error">{errores.telefono}</span>}
              </div>
            </div>

            <div className="campo">
              <label htmlFor="email">Correo electrónico <span className="req">*</span></label>
              <input
                id="email"
                name="email"
                type="email"
                value={datos.email}
                onChange={cambiar}
                placeholder="tucorreo@ejemplo.cl"
                className={errores.email ? 'invalido' : ''}
              />
              {errores.email && <span className="campo__error">{errores.email}</span>}
            </div>

            <div className="campo">
              <label htmlFor="motivacion">Motivación <span className="req">*</span></label>
              <textarea
                id="motivacion"
                name="motivacion"
                value={datos.motivacion}
                onChange={cambiar}
                placeholder="¿Por qué quieres ser voluntario de la 3ra Compañía?"
                className={errores.motivacion ? 'invalido' : ''}
              />
              {errores.motivacion && <span className="campo__error">{errores.motivacion}</span>}
            </div>

            <h3 className="form-bloque-titulo">Documentos requeridos</h3>

            {DOCUMENTOS.map((d) => (
              <div className="campo" key={d.clave}>
                <label>{d.titulo} <span className="req">*</span></label>
                <div
                  className={`dropzone ${archivos[d.clave] ? 'dropzone--ok' : ''} ${errores[d.clave] ? 'dropzone--error' : ''}`}
                  onClick={() => inputs.current[d.clave]?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && inputs.current[d.clave]?.click()}
                >
                  <IconoArchivo width={26} />
                  <p className="dropzone__titulo">
                    {archivos[d.clave] ? 'Cambiar archivo' : 'Haz clic para adjuntar'}
                  </p>
                  <span className="dropzone__ayuda">{d.ayuda}</span>
                  <input
                    ref={(el) => (inputs.current[d.clave] = el)}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => elegirArchivo(d.clave, e)}
                  />
                  {archivos[d.clave] && (
                    <span className="dropzone__archivo">
                      <IconoCheck width={15} /> {archivos[d.clave].name}
                    </span>
                  )}
                </div>
                {errores[d.clave] && <span className="campo__error">{errores[d.clave]}</span>}
              </div>
            ))}

            <button
              type="submit"
              className="btn btn-primario"
              style={{ width: '100%', marginTop: 8, opacity: enviando ? 0.7 : 1 }}
              disabled={enviando}
            >
              {enviando ? 'Enviando postulación...' : 'Enviar postulación'}
            </button>
          </form>
        </div>
      </section>

      {codigo && (
        <div className="modal-fondo" role="dialog" aria-modal="true">
          <div className="modal">
            <span className="modal__icono"><IconoCheck width={32} /></span>
            <h2 className="modal__titulo">Postulación enviada</h2>
            <p className="modal__texto">
              Gracias por su postulación. El Capitán revisará los antecedentes y se pondrá en contacto con usted por WhatsApp una vez aprobados sus documentos.
            </p>
            <div className="modal__codigo">
              <span>Código de postulación</span>
              <strong>{codigo}</strong>
            </div>
            <div className="modal__acciones">
              <button className="btn btn-fantasma" onClick={() => navigate('/')}>Volver al inicio</button>
              <button className="btn btn-primario" onClick={nuevaPostulacion}>Realizar nueva postulación</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}