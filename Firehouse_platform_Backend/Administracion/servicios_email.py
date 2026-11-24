import os
import logging
import requests

logger = logging.getLogger(__name__)

def generar_plantilla_recuperacion_html(nombre_destinatario, codigo):
    """
    Genera el HTML institucional para el correo de recuperación de contraseña.
    """
    saludo = f"Hola, {nombre_destinatario}" if nombre_destinatario else "Hola"
    
    return f"""
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Recuperación de Contraseña - Firehouse Platform</title>
      <style>
        body {{
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          background-color: #f4f6f4;
          margin: 0;
          padding: 0;
          color: #1a1f1b;
        }}
        .email-container {{
          max-width: 580px;
          margin: 30px auto;
          background: #ffffff;
          border-radius: 12px;
          overflow: hidden;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
          border: 1px solid #e1e7e2;
        }}
        .email-header {{
          background: linear-gradient(135deg, #0f4c2e 0%, #15663f 100%);
          padding: 32px 24px;
          text-align: center;
          color: #ffffff;
        }}
        .email-header h1 {{
          margin: 0;
          font-size: 24px;
          letter-spacing: 1px;
          text-transform: uppercase;
        }}
        .email-header p {{
          margin: 8px 0 0;
          font-size: 14px;
          opacity: 0.9;
        }}
        .email-body {{
          padding: 32px 28px;
        }}
        .email-greeting {{
          font-size: 18px;
          font-weight: 600;
          margin-bottom: 16px;
          color: #0f4c2e;
        }}
        .email-text {{
          font-size: 15px;
          line-height: 1.6;
          color: #3b453e;
          margin-bottom: 24px;
        }}
        .code-container {{
          text-align: center;
          margin: 32px 0;
          padding: 24px 16px;
          background-color: #f0f7f2;
          border: 2px dashed #2e9d68;
          border-radius: 10px;
        }}
        .code-label {{
          display: block;
          font-size: 13px;
          text-transform: uppercase;
          letter-spacing: 1.5px;
          color: #15663f;
          font-weight: 600;
          margin-bottom: 10px;
        }}
        .code-digits {{
          font-size: 38px;
          font-weight: 800;
          letter-spacing: 10px;
          color: #0f4c2e;
          font-family: 'Courier New', Courier, monospace;
          display: inline-block;
          margin-left: 10px;
        }}
        .validity-notice {{
          font-size: 13px;
          color: #647368;
          margin-top: 10px;
        }}
        .security-box {{
          background-color: #fff9ea;
          border-left: 4px solid #f2a33c;
          padding: 14px 16px;
          border-radius: 4px;
          font-size: 13px;
          color: #725114;
          line-height: 1.5;
          margin-top: 24px;
        }}
        .email-footer {{
          background-color: #f7faf8;
          border-top: 1px solid #e1e7e2;
          padding: 20px;
          text-align: center;
          font-size: 12px;
          color: #88968c;
        }}
      </style>
    </head>
    <body>
      <div class="email-container">
        <div class="email-header">
          <h1>Firehouse Platform</h1>
          <p>Sistema Operativo y Administrativo de Bomberos</p>
        </div>
        <div class="email-body">
          <div class="email-greeting">{saludo}</div>
          <p class="email-text">
            Recibimos una solicitud para restablecer la contraseña de tu cuenta institucional en Firehouse Platform.
            Usa el siguiente código de verificación de 6 dígitos para continuar:
          </p>
          
          <div class="code-container">
            <span class="code-label">Código de Verificación</span>
            <span class="code-digits">{codigo}</span>
            <div class="validity-notice">Válido durante los próximos <strong>10 minutos</strong></div>
          </div>
          
          <p class="email-text">
            Ingresa este código en la ventana de recuperación de contraseña de la plataforma, e introduce tu nueva clave.
          </p>
          
          <div class="security-box">
            <strong>¿No solicitaste este cambio?</strong> Si no realizaste esta solicitud, puedes ignorar este mensaje de forma segura. Tu contraseña actual no cambiará sin este código.
          </div>
        </div>
        <div class="email-footer">
          <p style="margin: 0;">Mensaje generado automáticamente · Firehouse Platform</p>
          <p style="margin: 4px 0 0;">Cuerpo de Bomberos · Todos los derechos reservados</p>
        </div>
      </div>
    </body>
    </html>
    """

def enviar_con_resend(api_key, destinatario_correo, nombre_destinatario, codigo, html_content):
    """
    Envía un correo mediante la API HTTP de Resend (https://api.resend.com/emails).
    """
    from_email = os.getenv('RESEND_FROM_EMAIL') or 'Firehouse Platform <onboarding@resend.dev>'
    asunto = "Código de recuperación de contraseña - Firehouse Platform"
    
    url = "https://api.resend.com/emails"
    headers = {
        "Authorization": f"Bearer {api_key.strip()}",
        "Content-Type": "application/json"
    }
    payload = {
        "from": from_email,
        "to": [destinatario_correo],
        "subject": asunto,
        "html": html_content
    }
    
    try:
        response = requests.post(url, json=payload, headers=headers, timeout=12)
        if response.status_code in [200, 201]:
            logger.info("Correo enviado exitosamente vía Resend a %s", destinatario_correo)
            return {"exito": True, "proveedor": "Resend", "id": response.json().get("id")}
        
        error_msg = response.text
        try:
            error_data = response.json()
            error_msg = error_data.get("message") or error_data.get("name") or response.text
        except Exception:
            pass
            
        logger.error("Error en API de Resend (%s): %s", response.status_code, error_msg)
        return {"exito": False, "proveedor": "Resend", "error": f"Resend HTTP {response.status_code}: {error_msg}"}
    except Exception as exc:
        logger.exception("Excepción enviando correo con Resend a %s", destinatario_correo)
        return {"exito": False, "proveedor": "Resend", "error": str(exc)}

def enviar_con_brevo(api_key, destinatario_correo, nombre_destinatario, codigo, html_content):
    """
    Envía un correo mediante la API HTTP de Brevo (Sendinblue) (https://api.brevo.com/v3/smtp/email).
    """
    sender_email = os.getenv('BREVO_SENDER_EMAIL') or 'soporte@firehouse.local'
    sender_name = os.getenv('BREVO_SENDER_NAME') or 'Firehouse Platform'
    asunto = "Código de recuperación de contraseña - Firehouse Platform"
    
    url = "https://api.brevo.com/v3/smtp/email"
    headers = {
        "api-key": api_key.strip(),
        "Content-Type": "application/json",
        "Accept": "application/json"
    }
    payload = {
        "sender": {
            "name": sender_name,
            "email": sender_email
        },
        "to": [
            {
                "email": destinatario_correo,
                "name": nombre_destinatario or destinatario_correo
            }
        ],
        "subject": asunto,
        "htmlContent": html_content
    }
    
    try:
        response = requests.post(url, json=payload, headers=headers, timeout=12)
        if response.status_code in [200, 201]:
            logger.info("Correo enviado exitosamente vía Brevo a %s", destinatario_correo)
            data = response.json() if response.content else {}
            return {"exito": True, "proveedor": "Brevo", "messageId": data.get("messageId")}
            
        error_msg = response.text
        try:
            error_data = response.json()
            error_msg = error_data.get("message") or response.text
        except Exception:
            pass
            
        logger.error("Error en API de Brevo (%s): %s", response.status_code, error_msg)
        return {"exito": False, "proveedor": "Brevo", "error": f"Brevo HTTP {response.status_code}: {error_msg}"}
    except Exception as exc:
        logger.exception("Excepción enviando correo con Brevo a %s", destinatario_correo)
        return {"exito": False, "proveedor": "Brevo", "error": str(exc)}

def enviar_codigo_recuperacion(destinatario_correo, nombre_destinatario, codigo):
    """
    Envía el código de 6 dígitos al correo usando la API HTTP de Resend o Brevo.
    Detecta automáticamente qué proveedor tiene su API KEY configurada en el entorno.
    """
    resend_key = os.getenv('RESEND_API_KEY')
    brevo_key = os.getenv('BREVO_API_KEY')
    proveedor_preferido = (os.getenv('EMAIL_PROVIDER') or '').strip().lower()
    
    html = generar_plantilla_recuperacion_html(nombre_destinatario, codigo)
    
    # 1. Si se configuró preferencia explícita por Brevo
    if proveedor_preferido == 'brevo' and brevo_key:
        return enviar_con_brevo(brevo_key, destinatario_correo, nombre_destinatario, codigo, html)
        
    # 2. Si hay clave de Resend configurada
    if resend_key:
        resultado = enviar_con_resend(resend_key, destinatario_correo, nombre_destinatario, codigo, html)
        # Si falla y hay Brevo configurado de respaldo
        if not resultado['exito'] and brevo_key:
            logger.warning("Fallo en Resend, reintentando con Brevo...")
            return enviar_con_brevo(brevo_key, destinatario_correo, nombre_destinatario, codigo, html)
        return resultado

    # 3. Si hay clave de Brevo configurada
    if brevo_key:
        return enviar_con_brevo(brevo_key, destinatario_correo, nombre_destinatario, codigo, html)

    # 4. Ningún proveedor configurado (Modo desarrollo / local)
    logger.warning(
        "[RECUPERACIÓN CONTRASEÑA - DEV] No se encontró RESEND_API_KEY ni BREVO_API_KEY en variables de entorno. "
        "Código generado para %s: %s",
        destinatario_correo,
        codigo
    )
    print(f"\n============================================================")
    print(f"[RECUPERACIÓN DE CONTRASEÑA - SIMULACIÓN DEV]")
    print(f"Para: {destinatario_correo} ({nombre_destinatario})")
    print(f"CÓDIGO DE 6 DÍGITOS: {codigo}")
    print(f"Configure RESEND_API_KEY o BREVO_API_KEY en .env para envío real.")
    print(f"============================================================\n")
    
    return {
        "exito": False,
        "sin_configurar": True,
        "codigo_dev": codigo,
        "error": "No se ha configurado RESEND_API_KEY ni BREVO_API_KEY en las variables de entorno (.env)."
    }
