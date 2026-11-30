from django.db import migrations
from Administracion.rangos import normalizar_rango


def normalizar_rangos_existentes(apps, schema_editor):
    Bombero = apps.get_model("Administracion", "Bombero")
    for bombero in Bombero.objects.all():
        rango_canonico = normalizar_rango(bombero.rango)
        if bombero.rango != rango_canonico:
            bombero.rango = rango_canonico
            bombero.save(update_fields=["rango"])


class Migration(migrations.Migration):

    dependencies = [
        ("Administracion", "0008_postulacion_archivos"),
    ]

    operations = [
        migrations.RunPython(normalizar_rangos_existentes, migrations.RunPython.noop),
    ]
