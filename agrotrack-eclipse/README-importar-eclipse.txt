Proyecto base AgroTrack - Inventario (Spring Boot + JWT + OAuth2 + bcrypt)

Pasos para importarlo en Eclipse IDE (con soporte para Maven):
1. Descomprime este .zip en alguna carpeta de tu PC.
2. En Eclipse ve a: File > Import... > Maven > Existing Maven Projects.
3. Selecciona la carpeta donde está el archivo pom.xml de este proyecto.
4. Eclipse descargará las dependencias y generará la estructura del proyecto.
5. Configura en src/main/resources/application.properties:
   - URL, usuario y contraseña de tu base de datos MySQL.
   - jwt.secret con una clave más larga y segura.
   - Datos reales de OAuth2 (por ejemplo, Google client-id y client-secret).
6. Ejecuta la clase AgrotrackInventarioApplication como "Java Application".
7. Podrás probar:
   - /swagger-ui.html para ver la documentación del API.
   - /api/auth/registro y /api/auth/login para registrar y loguear usuarios usando bcrypt + JWT.
   - /api/productos para el CRUD de productos ( protegidos por JWT ).

Este es un esqueleto básico; puedes ampliarlo para incluir más entidades,
validaciones, manejo de errores, etc., según lo descrito en el anteproyecto.