AgroTrack - Inventario (modificaciones)

Resumen de los cambios realizados (pulido básico):

- Separé los archivos estáticos (CSS/JS) y moví los scripts inline a archivos dedicados:
  - `src/main/resources/static/css/styles.css` (nuevo)
  - `src/main/resources/static/js/login.js` (nuevo)
  - `src/main/resources/static/js/productos.js` (nuevo)

- Actualicé las páginas HTML para referenciar los nuevos archivos y añadí pequeñas mejoras de accesibilidad y usabilidad:
  - `src/main/resources/static/login.html` (meta viewport, noscript, referencia a CSS/JS)
  - `src/main/resources/static/productos.html` (botón de cerrar sesión y referencia a CSS/JS)

- Hice el `DataInitializer` (carga inicial de roles y usuarios) más robusto y transaccional:
  - `src/main/java/co/edu/usco/agrotrack/config/DataInitializer.java` (ahora usa logging, es idempotente y está anotado con @Transactional)

- Añadí comprobaciones cliente (redirigir si ya existe token, manejo de errores básicos en fetch) en los JS.

Archivos modificados/creados (resumen):
- Modificados:
  - `src/main/resources/static/login.html`
  - `src/main/resources/static/productos.html`
  - `src/main/java/co/edu/usco/agrotrack/config/DataInitializer.java`
- Creados:
  - `src/main/resources/static/css/styles.css`
  - `src/main/resources/static/js/login.js`
  - `src/main/resources/static/js/productos.js`

Cómo compilar y ejecutar (Windows, desde cmd.exe):

1) Requisitos:
   - Java 17+ (según configuración del proyecto)
   - Maven (o usa el IDE Eclipse para ejecutar la aplicación)

2) Compilar y ejecutar desde la línea de comandos:

   cd "c:\\Users\\Santi\\Downloads\\agrotrack-eclipse-modificado"
   mvn -DskipTests package
   mvn spring-boot:run

   Si no tienes `mvn` en PATH, usa tu IDE (Eclipse) para importar el proyecto como Maven y ejecutar la aplicación.

3) Acceder a la UI y API:
   - UI (estático): http://localhost:8080/login.html  (página de login)
   - API Swagger si está habilitado: http://localhost:8080/swagger-ui/

Credenciales por defecto creadas por el inicializador:
- admin / admin123  (roles: ROLE_ADMIN, ROLE_EMPLEADO, ROLE_CONSULTA)
- empleado / empleado123 (roles: ROLE_EMPLEADO)
- consulta / consulta123 (roles: ROLE_CONSULTA)

Notas y siguientes pasos sugeridos:
- Implementar las páginas CRUD para productos y categorías (formularios separados y llamadas AJAX a los endpoints REST existentes).
- Añadir validación y mensajes de éxito/fracaso en el frontend.
- Añadir pruebas unitarias e integración (SpringBootTest) para los controladores y repositorios.
- Si prefieres que extraiga más HTML (listados, formularios para crear/editar productos), puedo generarlos en archivos separados y enlazar CSS/JS según tu diseño.

Verificación realizada en este entorno:
- No fue posible ejecutar `mvn` aquí porque `mvn` no está disponible en la máquina que ejecuta la assistant (error: 'mvn' no se reconoce). Por lo tanto, sólo realicé edición de archivos y comprobaciones de errores estáticos dentro del workspace.

Contacto:
- Indícame si quieres que continúe con la implementación de las páginas CRUD, pruebas, o integrar Swagger UI/ejemplos de endpoints en la documentación HTML.
