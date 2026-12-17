# Conectar las confirmaciones a Google Sheets

La hoja guarda fecha, nombre, asistencia, número total de personas y el mensaje opcional. La última columna permite reconocer reintentos del mismo envío.

## Preparar Apps Script

1. Abre la hoja de confirmaciones de Drive y entra en **Extensiones → Apps Script**.
2. Reemplaza el contenido de `Código.gs` por `google-apps-script/Code.gs`.
3. En **Configuración del proyecto → Propiedades de la secuencia de comandos**, agrega `SHEET_ID` con el ID de tu hoja. Es el texto entre `/d/` y `/edit` en su URL. Si tu pestaña tiene otro nombre, agrega también `SHEET_NAME`. El valor predeterminado es `RSVP`.
4. Ejecuta `setup` y autoriza el acceso a la hoja desde tu cuenta. La función comprueba los encabezados y los crea si la pestaña está vacía.
5. Ve a **Implementar → Nueva implementación → Aplicación web**. Selecciona **Ejecutar como yo** y permite el acceso a **Cualquier persona** para que tus invitados puedan responder sin iniciar sesión. Algunas cuentas de Workspace restringen esta opción.
6. Copia la URL de la aplicación web que termina en `/exec` y pégala en `rsvpEndpoint` dentro de `config.js`. Publica los cambios de la invitación en GitHub Pages.
7. Envía una respuesta de prueba desde la invitación publicada y comprueba que aparece en la pestaña RSVP. Puedes borrar esa fila de prueba después.

Al cambiar el código de Apps Script, actualiza la implementación a una versión nueva desde **Administrar implementaciones**. Conserva la misma URL cuando actualices la implementación existente.

La hoja puede permanecer privada. El ID de la hoja se configura en Apps Script y no hace falta incluirlo en GitHub. La URL `/exec` será pública en la invitación y puede recibir envíos de terceros. El código valida los datos, evita fórmulas en las celdas y deduplica reintentos con el mismo ID. Si necesitas protección contra spam deliberado, añade una solución de verificación antes de distribuir ampliamente el enlace.

El formulario espera una respuesta JSON de Apps Script para mostrar que se guardó. Si el navegador bloquea esa respuesta, consulta un comprobante por ID aleatorio que no devuelve datos del invitado. Si falla la verificación, el invitado puede reintentar con los mismos datos. Comprueba la implementación y su acceso público si el problema persiste. Sin `rsvpEndpoint`, queda disponible la opción de WhatsApp si configuras el número.

Documentación oficial de [aplicaciones web](https://developers.google.com/apps-script/guides/web) y [Content Service](https://developers.google.com/apps-script/guides/content).
