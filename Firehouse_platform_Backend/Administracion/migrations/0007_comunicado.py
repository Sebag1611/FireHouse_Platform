# Generated manually for Comunicado model

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('Administracion', '0006_postulacion_bombero_estado'),
    ]

    operations = [
        migrations.CreateModel(
            name='Comunicado',
            fields=[
                ('id_comunicado', models.AutoField(primary_key=True, serialize=False)),
                ('titulo', models.CharField(max_length=150)),
                ('tipo', models.CharField(choices=[('Protocolo', 'Protocolo'), ('Citación', 'Citación'), ('Circular', 'Circular'), ('Documento', 'Documento'), ('Comunicado', 'Comunicado')], default='Comunicado', max_length=50)),
                ('descripcion', models.TextField(blank=True, null=True)),
                ('nombre_archivo', models.CharField(blank=True, max_length=255, null=True)),
                ('tipo_mime', models.CharField(blank=True, max_length=120, null=True)),
                ('tamano_bytes', models.IntegerField(default=0)),
                ('archivo_contenido', models.TextField(blank=True, null=True)),
                ('fecha_publicacion', models.DateField(auto_now_add=True)),
                ('creado_por', models.ForeignKey(db_column='RUT', on_delete=django.db.models.deletion.CASCADE, to='Administracion.bombero')),
            ],
        ),
    ]
