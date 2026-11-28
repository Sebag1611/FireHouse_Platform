"""
URL configuration for Firehouse_platform_Backend project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.0/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.http import JsonResponse
from django.urls import path, include
import Administracion.views as admin_views


def health_check(_request):
    return JsonResponse({'status': 'ok'})


urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/health/', health_check, name='api_health'),
    path('api/Operacion/', include('Operacion.urls')),
    path('api/Administracion/', include('Administracion.urls')),

    # Rutas directas para JWT
    path('api/token/', admin_views.inicio_sesion, name='api_token_obtain'),
    path('api/token/refresh/', admin_views.refrescar_token, name='api_token_refresh'),
    path('api/token/verify/', admin_views.verificar_token, name='api_token_verify'),
]
