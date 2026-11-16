import { useState } from 'react'
import { IconoCerrar, IconoCheck } from '../../../../components/ui/Icono'
import { formatearTelefono } from '../../../../data/formatoChileno'
import { telefonoValido, correoValido } from '../../../../data/validaciones'

const OPCIONES_RANGOS = [
  { clave: 'Bombero', nombre: 'Bombero' },
  { clave: 'Teniente', nombre: 'Teniente' },
  { clave: 'Capitán', nombre: 'Capitán' },
  { clave: 'Director', nombre: 'Director' }
]

export default function FormEditarPersonal({ bombero, onGuardar, onCerrar }) {
  // Garantizar que estado sea siempre 'activo' o 'inactivo'
  const estadoInicial = (bombero?.estado === false || String(bombero?.estado).toLowerCase() === 'inactivo')
    ? 'inactivo'
    : 'activo'

  const [form, setForm] = useState({
    rango: bombero?.rango || 'Bombero',
    nivel: bombero?.nivel || 'Nivel 1',
    estado: estadoInicial,
    telefono: bombero?.telefono || '',
    correo: bombero?.correo || '',
    direccion: bombero?.direccion || '',
    ingreso: bombero?.fecha_ingreso || bombero?.ingreso || '',
  })
  const [error, setError] = useState('')

  const nombreCompleto = bombero?.nombre || `${bombero?.nombres || ''} ${bombero?.apellidos || ''}`.trim()

  const cambiar = (campo, valor) => {
    setForm((prev) => ({ ...prev, [campo]: valor }))
    setError('')
  }

  const salirTelefono = () => {
    setForm((prev) => ({ ...prev, telefono: formatearTelefono(prev.telefono) }))
  }

  const guardar = () => {
    if (!form.telefono.trim()) {
      setError('El teléfono es obligatorio.')
      return
    }
    if (!telefonoValido(form.telefono)) {
      setError('El teléfono no tiene un formato válido (ej. +56 9 1234 5678).')
      return
    }
    if (form.correo && !correoValido(form.correo)) {
      setError('El correo no tiene un formato válido.')
      return
    }

    onGuardar(bombero.rut, form)
  }

  return (
    <div className="modal-fondo" onClick={onCerrar}>
      <div
        className="form-personal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="form-personal__head">
          <h2>Editar bombero</h2>
          <button
            className="form-personal__cerrar"
            onClick={onCerrar}
            aria-label="Cerrar"
          >
            <IconoCerrar width={20} />
          </button>
        </div>

        <div className="form-personal__grid">
          {/* Identificación (Solo lectura) */}
          <label className="campo-form campo-form--ancho">
            Bombero
            <input
              value={`${nombreCompleto} (${bombero?.rut})`}
              disabled
              style={{ opacity: 0.7, cursor: 'not-allowed' }}
            />
          </label>

          {/* Rango Jerárquico */}
          <label className="campo-form">
            Rango jerárquico *
            <select
              value={form.rango}
              onChange={(e) => cambiar('rango', e.target.value)}
            >
              {OPCIONES_RANGOS.map((r) => (
                <option key={r.clave} value={r.clave}>
                  {r.nombre}
                </option>
              ))}
            </select>
          </label>

          {/* Nivel (1 al 5) */}
          <label className="campo-form">
            Nivel operativo *
            <select
              value={form.nivel}
              onChange={(e) => cambiar('nivel', e.target.value)}
            >
              <option value="Nivel 1">Nivel 1</option>
              <option value="Nivel 2">Nivel 2</option>
              <option value="Nivel 3">Nivel 3</option>
              <option value="Nivel 4">Nivel 4</option>
              <option value="Nivel 5">Nivel 5</option>
            </select>
          </label>

          {/* Estado (Activo / Inactivo) */}
          <label className="campo-form">
            Estado operativo *
            <select
              value={form.estado}
              onChange={(e) => cambiar('estado', e.target.value)}
            >
              <option value="activo">Activo</option>
              <option value="inactivo">Inactivo</option>
            </select>
          </label>

          {/* Fecha de ingreso */}
          <label className="campo-form">
            Fecha de ingreso
            <input
              type="date"
              value={form.ingreso}
              onChange={(e) => cambiar('ingreso', e.target.value)}
            />
          </label>

          {/* Teléfono */}
          <label className="campo-form">
            Teléfono *
            <input
              value={form.telefono}
              onChange={(e) => cambiar('telefono', formatearTelefono(e.target.value))}
              onBlur={salirTelefono}
              placeholder="+56 9 XXXX XXXX"
              maxLength={15}
              required
            />
          </label>

          {/* Correo electrónico */}
          <label className="campo-form">
            Correo electrónico
            <input
              type="email"
              value={form.correo}
              onChange={(e) => cambiar('correo', e.target.value)}
              placeholder="correo@ejemplo.cl"
            />
          </label>

          {/* Dirección */}
          <label className="campo-form campo-form--ancho">
            Dirección
            <input
              value={form.direccion}
              onChange={(e) => cambiar('direccion', e.target.value)}
              placeholder="Calle, número, sector"
            />
          </label>
        </div>

        {error && <p className="form-personal__error">{error}</p>}

        <div className="form-personal__acciones">
          <button className="btn btn-fantasma" onClick={onCerrar}>
            Cancelar
          </button>
          <button className="btn btn-primario" onClick={guardar}>
            <IconoCheck width={16} /> Guardar cambios
          </button>
        </div>
      </div>
    </div>
  )
}