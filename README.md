# Mis 30 añitos · Flor Maria

Invitación interactiva inspirada en tarjetas infantiles de librería y carteles de tecnopor de las fiestas peruanas de los 2000. La portada abre un sobre animado y revela la tarjeta con Marie. Las ilustraciones, los textos y los datos se mantienen por separado.

## Abrir

Abre `index.html` en un navegador o inicia el servidor local con Node.js

```powershell
node tools/serve.cjs
```

Visita `http://127.0.0.1:8000`. Puedes cambiar el puerto con la variable de entorno `PORT`.

## Configurar la fiesta

Edita `config.js`. Completa `dateTime` con fecha y hora ISO y el desfase de Lima, por ejemplo `2027-01-16T16:00:00-05:00`. El ejemplo muestra el formato. La fecha real sigue pendiente. Puedes indicar `endDateTime` si conoces la hora de cierre.

También puedes completar `venue`, `address`, `mapUrl`, `whatsapp` y `dressCode`. Escribe el número de WhatsApp con código de país y sin símbolos.

La cuenta regresiva y los recordatorios se habilitan al configurar la fecha. El formulario ya está conectado a Google Sheets mediante `rsvpEndpoint` en `config.js`. Se verificó un envío de prueba desde el navegador y se retiró la fila de prueba. Si cambias de hoja o implementación, consulta la [guía de Apps Script](google-apps-script/README.md). Sin un endpoint, el formulario puede preparar un mensaje para WhatsApp si indicas el número.

## Publicar

El proyecto estático está preparado para `https://alaya1803.github.io/invitacion-flower/`. La vista previa ya usa esa dirección y la imagen `assets/papeleria/portada-social.png`. Si cambias la dirección o el mensaje, puedes actualizarla con el siguiente comando.

```powershell
node tools/configure-share.cjs "https://alaya1803.github.io/invitacion-flower/" --title "Mis 30 añitos · Flor Maria" --description "¡Flor Maria cumple 30 añitos! Abre el sobre y confirma tu asistencia."
```

El comando actualiza las etiquetas Open Graph de `index.html` con la URL pública de la imagen. Puedes indicar otra imagen PNG del proyecto con `--image "ruta/imagen.png"` y su descripción accesible con `--alt "Descripción"`. WhatsApp decide cómo mostrar la vista previa y puede conservar una versión anterior en caché. El texto que acompaña al enlace se escribe al compartirlo.

Desde esta carpeta, si todavía no inicializaste Git, puedes subir los archivos con

```powershell
git init
git add .
git commit -m "Publicar invitación de Flor Maria"
git branch -M main
git remote add origin https://github.com/ALAYA1803/invitacion-flower.git
git push -u origin main
```

Si `origin` ya existe, comprueba su destino con `git remote -v` antes del envío. Revisa `git status` antes de confirmar, especialmente las referencias y capturas que quedarán públicas.

En GitHub abre **Settings → Pages → Build and deployment**, elige **Deploy from a branch**, rama `main` y carpeta `/(root)`. Guarda y espera a que GitHub muestre la URL publicada. Este proyecto aún no se ha subido desde aquí.

## Referencia funcional

Se revisaron el HTML, CSS y JavaScript de [inivtacion-Luis](https://github.com/ALAYA1803/inivtacion-Luis). Se conservaron la cuenta regresiva, el mapa, la copia de dirección y los recordatorios. Esta invitación incluye su propio código de Apps Script para las confirmaciones.

## Revisar

```powershell
node tests/smoke.cjs
```

La prueba utiliza Edge, Chrome o Chromium instalados. Si el navegador está en otra ruta, define `BROWSER_PATH`. Revisa siete anchos entre 320 y 1440 px, la apertura, las imágenes, el formulario, el mapa y los enlaces de calendario. Guarda capturas en `tests/screenshots/` y actualiza la portada social.

Las pruebas normales usan datos simulados y mantienen desactivado el envío real. La variable `LIVE_RSVP_TEST=1` habilita expresamente un envío de prueba a la hoja configurada. El comando muestra el ID para que puedas retirar esa fila.

Las capturas muestran la invitación con los datos reales aún pendientes. La prueba de configuración usa datos ficticios solo dentro del navegador de prueba.

## Recursos

`assets/asset-sources.md` registra la procedencia, las condiciones conocidas y la instrucción de generación del cartel. Las copias optimizadas se encuentran en `assets/optimized/`. El script `tools/prepare-art.ps1` permite reconstruir las copias y los gráficos de papelería en Windows. Los originales y las referencias se conservan.

La portada usa `assets/characters/gatita-marie.png`. El GIF de cierre se reproduce en bucle y muestra una imagen fija si el dispositivo solicita movimiento reducido. `tools/loop-gif.cjs` crea la copia en bucle.

`referencias/` y `tests/screenshots/` se conservan en tu equipo y se excluyen de Git. Las pruebas pueden regenerar las capturas. El antiguo script `tools/prepare-animated-marie.py` requiere los GIF originales de `referencias/` para reconstruir el baile anterior.

El archivo `.gitignore` excluye también dependencias, cachés y credenciales locales. Los archivos de la invitación, las imágenes de `assets/` y el código de Apps Script se incluyen en Git.
