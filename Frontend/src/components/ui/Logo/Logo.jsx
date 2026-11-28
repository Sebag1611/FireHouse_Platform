import logoTercera from '../../../assets/images/logo-tercera.png'
import './Logo.css'

/**
 * Logo institucional: emblema de la Tercera Compañía + wordmark "FIREHOUSE PLATFORM".
 *
 * @param {boolean} compacto - Versión reducida para barras (navbar/panel).
 */
export default function Logo({ compacto = false }) {
  return (
    <span className={`logo ${compacto ? 'logo--compacto' : ''}`}>
      <img
        className="logo__escudo"
        src={logoTercera}
        alt="Emblema Tercera Compañía de Bomberos de Calama"
      />
      <span className="logo__texto">
        <strong>FIREHOUSE</strong>
        <em>PLATFORM</em>
      </span>
    </span>
  )
}
