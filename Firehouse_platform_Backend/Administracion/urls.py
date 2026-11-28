from django.urls import path
from Administracion import views, views_guardias, views_comunicados

urlpatterns = [
       # Gestión de usuarios
    path('crear-aspirante/', views.crear_aspirante),
    path('crear-bombero/', views.crear_bombero),
    path('Personal/listar/', views.listar_personal),
    path('cambiar-rango/', views.cambiar_rango_bombero),
    path('editar-bombero/<str:rut_bombero>/', views.editar_bombero),
    path('ascender-aspirante/<str:rut_bombero>/', views.ascender_aspirante, name='ascender_aspirante'),
    path('eliminar-bombero/<str:rut_bombero>/', views.eliminar_bombero, name='eliminar_bombero'),
    
    # Autenticación y sesión JWT
    path('perfil/', views.obtener_perfil),
    path('perfil/actualizar/', views.actualizar_perfil),
    path('login/', views.inicio_sesion),
    path('token/refresh/', views.refrescar_token, name='token_refresh'),
    path('token/verify/', views.verificar_token, name='token_verify'),
    
    # Gestión de contraseñas
    path('cambiar-contrasena/', views.cambiar_contraseña),
    path('solicitar-recuperacion/', views.solicitar_recuperacion),
    path('recuperar-contrasena/', views.cambiar_contraseña_recuperada),

    #Noticias
    path('noticias/', views.listar_noticias),
    path('noticias/crear/', views.crear_noticia),
    path('noticias/eliminar/<int:id_noticia>/', views.eliminar_noticia),
    path('noticias/editar/<int:id_noticia>/', views.editar_noticia),

    #Postulaciones
    path('Postulaciones/crear/', views.postular, name='crear_postulacion'),
    path('Postulaciones/listar/', views.listar_postulaciones, name='listar_postulaciones'),
    path('Postulaciones/<int:id_postulacion>/resolver/', views.resolver_postulacion, name='resolver_postulacion'),
    path('Postulaciones/<int:id_postulacion>/archivo/<str:tipo_doc>/', views.ver_archivo_postulacion, name='ver_archivo_postulacion'),

    # Guardias y Turnos
    path('guardias/listar/', views_guardias.listar_guardias, name='listar_guardias'),
    path('guardias/activo/', views_guardias.guardia_activa_inicio, name='guardia_activa_inicio'),
    path('guardias/crear/', views_guardias.crear_guardia, name='crear_guardia'),
    path('guardias/inscribir/', views_guardias.inscribir_guardia, name='inscribir_guardia'),
    path('guardias/desinscribir/', views_guardias.desinscribir_guardia, name='desinscribir_guardia'),
    path('guardias/<int:id_encuesta>/encargado/', views_guardias.cambiar_encargado_planilla, name='cambiar_encargado_planilla'),
    path('guardias/<int:id_encuesta>/eliminar/', views_guardias.eliminar_planilla_guardia, name='eliminar_planilla_guardia'),
    path('guardias/bloque/<int:id_guardia>/editar/', views_guardias.editar_bloque_guardia, name='editar_bloque_guardia'),
    path('guardias/bloque/<int:id_guardia>/eliminar/', views_guardias.eliminar_bloque_guardia, name='eliminar_bloque_guardia'),
    path('guardias/tarea/<int:id_instruccion>/eliminar/', views_guardias.eliminar_tarea_guardia, name='eliminar_tarea_guardia'),

    # Comunicados y Documentos
    path('comunicados/', views_comunicados.listar_comunicados, name='listar_comunicados'),
    path('comunicados/crear/', views_comunicados.crear_comunicado, name='crear_comunicado'),
    path('comunicados/<int:id_comunicado>/archivo/', views_comunicados.ver_archivo_comunicado, name='ver_archivo_comunicado'),
    path('comunicados/eliminar/<int:id_comunicado>/', views_comunicados.eliminar_comunicado, name='eliminar_comunicado'),
    
]