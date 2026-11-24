from django.urls import path
from Administracion import views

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
    
]