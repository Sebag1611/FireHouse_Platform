import jwt
import datetime
from django.conf import settings
from rest_framework import authentication, exceptions, permissions
from functools import wraps
from .models import Persona, Bombero, Aspirante
from .rangos import normalizar_rango

JWT_SECRET = getattr(settings, 'SECRET_KEY', 'firehouse-secret-key-fallback')
JWT_ALGORITHM = 'HS256'

# Tiempos de vida reglamentarios de tokens
ACCESS_TOKEN_LIFETIME = datetime.timedelta(hours=12)   # 12 horas (turno operativo)
REFRESH_TOKEN_LIFETIME = datetime.timedelta(days=7)     # 7 días

def generar_tokens(persona, bombero=None, aspirante=None):
    """
    Genera un par de tokens JWT (access y refresh) para una Persona.
    Incluye claims de identidad, rol, rango, nivel y vencimiento.
    """
    ahora = datetime.datetime.now(datetime.timezone.utc)

    # Identificar rol y rango del voluntario/personal
    tipo_usuario = "Usuario"
    rango = ""
    nivel = ""

    if bombero is None and aspirante is None:
        try:
            if Bombero.objects.filter(rut=persona).exists():
                bombero = Bombero.objects.get(rut=persona)
            elif Aspirante.objects.filter(rut=persona).exists():
                aspirante = Aspirante.objects.get(rut=persona)
        except Exception:
            pass

    if bombero:
        tipo_usuario = "Bombero"
        rango = normalizar_rango(bombero.rango) if bombero.rango else ""
        nivel = bombero.nivel or ""
    elif aspirante:
        tipo_usuario = "Aspirante"
        rango = "Aspirante"
        nivel = "Aspirante"

    payload_access = {
        'rut': persona.rut,
        'nombres': persona.nombres,
        'apellidos': persona.apellidos,
        'correo': persona.correo,
        'tipo_usuario': tipo_usuario,
        'rango': rango,
        'nivel': nivel,
        'token_type': 'access',
        'iat': ahora,
        'exp': ahora + ACCESS_TOKEN_LIFETIME
    }

    payload_refresh = {
        'rut': persona.rut,
        'token_type': 'refresh',
        'iat': ahora,
        'exp': ahora + REFRESH_TOKEN_LIFETIME
    }

    access_token = jwt.encode(payload_access, JWT_SECRET, algorithm=JWT_ALGORITHM)
    refresh_token = jwt.encode(payload_refresh, JWT_SECRET, algorithm=JWT_ALGORITHM)

    return {
        'access_token': access_token,
        'refresh_token': refresh_token,
        'token_type': 'Bearer',
        'expires_in': int(ACCESS_TOKEN_LIFETIME.total_seconds()),
        'tipo_usuario': tipo_usuario,
        'rango': rango,
        'nivel': nivel,
        'usuario': {
            'rut': persona.rut,
            'nombres': persona.nombres,
            'apellidos': persona.apellidos,
            'tipo_usuario': tipo_usuario,
            'rango': rango,
            'nivel': nivel
        }
    }

def decodificar_token(token, verificar_expiracion=True):
    """
    Decodifica y valida la firma y vigencia de un JWT.
    Lanza jwt.ExpiredSignatureError o jwt.InvalidTokenError si falla.
    """
    return jwt.decode(
        token,
        JWT_SECRET,
        algorithms=[JWT_ALGORITHM],
        options={'verify_exp': verificar_expiracion}
    )

def obtener_token_de_request(request):
    """
    Extrae el token Bearer desde el header Authorization o HTTP_AUTHORIZATION.
    Soporta formato 'Bearer <token>' o 'Token <token>'.
    """
    auth_header = None
    if hasattr(request, 'headers') and 'Authorization' in request.headers:
        auth_header = request.headers['Authorization']
    elif hasattr(request, 'META') and 'HTTP_AUTHORIZATION' in request.META:
        auth_header = request.META['HTTP_AUTHORIZATION']

    if not auth_header:
        return None

    partes = str(auth_header).strip().split(' ')
    if len(partes) == 2 and partes[0].lower() in ('bearer', 'token'):
        return partes[1].strip()
    elif len(partes) == 1:
        # Por si el cliente envía directamente el token en el header
        return partes[0].strip()

    return None

class JWTAuthentication(authentication.BaseAuthentication):
    """
    Clase de autenticación para Django REST Framework que valida el JWT
    enviado en el header 'Authorization: Bearer <token>' y resuelve el
    usuario sobre el modelo Persona.
    """
    def authenticate(self, request):
        token = obtener_token_de_request(request)
        if not token:
            return None  # Permite que endpoints públicos sigan funcionando

        try:
            payload = decodificar_token(token)
        except jwt.ExpiredSignatureError:
            raise exceptions.AuthenticationFailed('El token JWT ha expirado. Por favor inicia sesión nuevamente.')
        except jwt.InvalidTokenError:
            raise exceptions.AuthenticationFailed('Token JWT inválido o corrupto.')

        rut = payload.get('rut')
        if not rut:
            raise exceptions.AuthenticationFailed('El token no contiene un RUT válido.')

        try:
            persona = Persona.objects.get(rut=rut)
        except Persona.DoesNotExist:
            raise exceptions.AuthenticationFailed('El usuario asociado a este token no existe.')
        except Exception:
            # Resiliencia: si la BD remota tiene un fallo transitorio de red,
            # instanciamos el usuario desde los claims criptográficamente firmados del JWT
            persona = Persona(
                rut=rut,
                nombres=payload.get('nombres', ''),
                apellidos=payload.get('apellidos', ''),
                correo=payload.get('correo', '')
            )

        # Inyectar propiedades para uso conveniente en vistas DRF
        persona.rango = payload.get('rango', '')
        persona.nivel = payload.get('nivel', '')
        persona.tipo_usuario = payload.get('tipo_usuario', '')
        persona.token_payload = payload

        return (persona, payload)

    def authenticate_header(self, request):
        return 'Bearer realm="api"'


def jwt_requerido(roles_permitidos=None):
    """
    Decorador para proteger vistas basadas en función.
    Valida el JWT del request y opcionalmente verifica que el rango/rol
    esté dentro de roles_permitidos (ej: ['capitan', 'teniente', 'director']).
    """
    def decorador(view_func):
        @wraps(view_func)
        def wrapper(request, *args, **kwargs):
            from rest_framework.response import Response
            from rest_framework import status

            token = obtener_token_de_request(request)
            if not token:
                return Response(
                    {'error': 'Autenticación requerida. Token JWT no proporcionado.'},
                    status=status.HTTP_401_UNAUTHORIZED
                )

            try:
                payload = decodificar_token(token)
            except jwt.ExpiredSignatureError:
                return Response(
                    {'error': 'El token JWT ha expirado. Inicia sesión nuevamente.'},
                    status=status.HTTP_401_UNAUTHORIZED
                )
            except jwt.InvalidTokenError:
                return Response(
                    {'error': 'Token JWT inválido.'},
                    status=status.HTTP_401_UNAUTHORIZED
                )

            rut = payload.get('rut')
            try:
                persona = Persona.objects.get(rut=rut)
            except Persona.DoesNotExist:
                return Response(
                    {'error': 'Usuario no encontrado en la base de datos.'},
                    status=status.HTTP_404_NOT_FOUND
                )

            # Verificar roles si se especificaron
            if roles_permitidos:
                roles_lower = [str(r).lower() for r in roles_permitidos]
                rango = str(payload.get('rango', '')).lower()
                tipo = str(payload.get('tipo_usuario', '')).lower()

                tiene_permiso = (
                    any(r in rango for r in roles_lower) or
                    any(r in tipo for r in roles_lower)
                )

                if not tiene_permiso:
                    return Response(
                        {'error': f'Acceso denegado. Se requiere uno de los siguientes roles: {", ".join(roles_permitidos)}'},
                        status=status.HTTP_403_FORBIDDEN
                    )

            # Inyectar usuario autenticado en request
            request.user = persona
            request.jwt_payload = payload

            return view_func(request, *args, **kwargs)
        return wrapper
    return decorador
