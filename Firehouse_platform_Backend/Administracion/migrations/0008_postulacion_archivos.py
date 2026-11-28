# Generated manually for storing Postulacion document files

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('Administracion', '0007_comunicado'),
    ]

    operations = [
        migrations.AddField(
            model_name='postulacion',
            name='doc_antecedentes_contenido',
            field=models.TextField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='postulacion',
            name='doc_antecedentes_mime',
            field=models.CharField(blank=True, max_length=120, null=True),
        ),
        migrations.AddField(
            model_name='postulacion',
            name='doc_cedula_contenido',
            field=models.TextField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='postulacion',
            name='doc_cedula_mime',
            field=models.CharField(blank=True, max_length=120, null=True),
        ),
        migrations.AddField(
            model_name='postulacion',
            name='doc_salud_contenido',
            field=models.TextField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='postulacion',
            name='doc_salud_mime',
            field=models.CharField(blank=True, max_length=120, null=True),
        ),
    ]
