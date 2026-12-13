# Savvo

Plataforma bilingüe para descubrir colecciones, promociones locales y cupones QR.

## Ejecución propia

Con Node.js 22 o superior, `npm ci`, `npm test` y `npm start`. El entorno local usa SQLite en `.savvo-db`. Para iniciar contra un PostgreSQL independiente, define `DATABASE_URL`. El archivo de ejemplo describe las variables. Para pruebas de desarrollo, carga las variables con tu shell o con `node --env-file=.env src/server.js`.

Define `ADMIN_EMAIL` y `ADMIN_PASSWORD` para configurar el primer administrador en un despliegue propio. El inicio automático solo crea la primera cuenta. `npm run admin` permite crear o restablecer una cuenta administradora con un correo y una contraseña entregados como variables de entorno, e invalida sus sesiones previas.

## Publicación temporal

La aplicación se monta en `/savvo` en el servicio existente. Su base relacional usa `/data/savvo`, un directorio dedicado, y sus cookies llevan nombres de Savvo y se limitan a `/savvo`. Los comercios y administradores se guardan en la base de Savvo. El panel de PB y su base no se usan para almacenar estos datos.

Para la configuración inicial, entra al Centro de Control de PB y abre `/savvo/admin/setup` en el mismo navegador. Esa autorización inicial se cierra cuando se crea el primer administrador. Desde entonces inicia sesión en `/savvo/admin` con la cuenta de Savvo.

## Operación

- Los comercios se registran gratis y envían ofertas para revisión. La administración aprueba el comercio y publica sus ofertas; fechas y disponibilidad determinan qué se muestra.
- El comprador puede reclamar un cupón por navegador y oferta. La plataforma usa una transacción para respetar el límite bajo solicitudes simultáneas.
- El comercio escanea el QR o escribe el código en el panel. La confirmación requiere una sesión del comercio dueño de la oferta o una cuenta administradora. Un cupón se puede canjear una sola vez.
- Cerrar los reclamos resguarda los cupones emitidos hasta su vencimiento. Suspender el comercio o archivar la oferta retira también la posibilidad de canje.
- Los horarios de las ofertas se ingresan y se muestran en hora de Puerto Rico (UTC−4).
- El panel permite editar colecciones, productos, comercios por estado y ofertas. Cuenta separadamente clics afiliados, reclamos y canjes.

## Separación e integraciones

La carpeta contiene un proyecto Node completo y puede convertirse en su propio repositorio. Incluye un Blueprint de ejemplo para un servicio Render independiente con PostgreSQL configurado externamente. El nivel gratuito de PostgreSQL de Render vence a los 30 días y sirve para pruebas temporales. Para el corte, protege la copia de la base de origen, pausa las escrituras, migra los datos, arranca el nuevo servicio y valida los enlaces QR. Antes de cambiar de URL, conserva una redirección de la ruta original de canje y alinea el dominio público con `PUBLIC_URL`.

Las cuatro listas y el escaparate de Amazon conservan las URL y el identificador de afiliado existentes. Savvo administra enlaces por proveedor y separa sus métricas. Otros programas pueden añadirse como enlaces aprobados antes de conectar sus fuentes de datos. No hay conectores de pagos ni llamadas a proveedores de IA. El buscador y `GET /api/v1/offers` devuelven únicamente ofertas activas y pueden servir como fuente verificable para una futura integración.

Las fotos de categorías se reutilizaron de la implementación autorizada de Bori-Aguza’o. Son ilustrativas.

Para transportar datos, detén escrituras y exporta desde la base de origen con `node src/transfer.js export /ruta/privada/savvo.json`, indicando el directorio de origen en `SAVVO_DB_DIR`. Selecciona una base de destino sin uso mediante `DATABASE_URL` y ejecuta `node src/transfer.js import /ruta/privada/savvo.json`. El archivo contiene correos y hashes de contraseña. Guárdalo en un lugar privado. El traspaso conserva identificadores, cupones y métricas, y requiere que todos vuelvan a iniciar sesión.
