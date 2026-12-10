# Activar el acceso con cuentas en TAN FX

TAN FX utiliza el mismo proyecto de Firebase que Aprende con Tan y guarda sus solicitudes en la colección separada `tanfxAccess`.

## Una sola vez: activar el servicio

1. En Firebase Console, abre el proyecto de Aprende con Tan.
2. En **Authentication → Sign-in method**, activa **Email/Password**.
3. En **Authentication → Settings → Authorized domains**, agrega el dominio de GitHub Pages de TAN FX: `tanbarbudoclown-source.github.io`.
4. Combina el pull request de reglas de Firestore en Aprende con Tan y publica el archivo actualizado `firestore.rules` desde **Firestore Database → Rules → Publish**.
5. Confirma que tu propia cuenta ya aparece en la colección `users` de Firestore con `role: admin` y `status: approved`. TAN FX usa esa cuenta administradora existente.

## Flujo para cada comprador

1. El comprador crea una cuenta con nombre, correo y contraseña.
2. Verifica el correo desde el enlace que Firebase le envía.
3. La solicitud aparece como pendiente en el panel de TAN FX.
4. Después de confirmar el pago, abre TAN FX con tu cuenta administradora y pulsa **ADMIN** en la cabecera.
5. Pulsa **Aprobar**. El comprador podrá entrar la próxima vez que TAN FX compruebe su estado.
6. Si corresponde, pulsa **Rechazar** o **Quitar acceso** para cerrar su cuenta en TAN FX.

No hay cobro automático: la aprobación la haces tú manualmente después de recibir el pago.

## Compatibilidad con el almacenamiento actual

Los shows, pads, archivos de audio, notas y la cola DJ se guardan localmente en el dispositivo mediante IndexedDB y almacenamiento del navegador. Después de una validación aprobada en línea, TAN FX guarda una autorización local que permite volver a abrir la app sin conexión hasta por 30 días. Al reconectarse, Firebase vuelve a validar el estado; si la cuenta fue revocada, la app cierra el acceso cuando recibe esa actualización.

La autorización offline es una facilidad para el uso en vivo, no un mecanismo inviolable contra manipulación del navegador. La persona necesita internet para el primer ingreso y para renovar el plazo. Si borra los datos del navegador o cambia de dispositivo, deberá conectarse e iniciar sesión otra vez. Esta versión tampoco sincroniza shows, notas ni archivos entre celular y PC; para trasladarlos se puede usar la opción de exportación e importación.

La salida Bluetooth puede seleccionarse en navegadores compatibles. Si el dispositivo elegido se desconecta, TAN FX intenta volver a la salida predeterminada y muestra cómo seleccionarlo de nuevo. Los dispositivos móviles que no permiten elegir salida desde el navegador requieren seleccionar el parlante en los controles de audio del sistema.

## Límite del acceso web

El inicio de sesión controla quién puede usar la dirección oficial de TAN FX. El proyecto actual se publica como una app web estática y su código de navegador se descarga al dispositivo, por lo que el inicio de sesión por sí solo no impide que alguien copie o modifique ese código. Las reglas de Firestore sí protegen las solicitudes y las decisiones de acceso; no convierten en privados los archivos estáticos del sitio.
