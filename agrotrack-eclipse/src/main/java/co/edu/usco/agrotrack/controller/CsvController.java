package co.edu.usco.agrotrack.controller;

import co.edu.usco.agrotrack.model.Category;
import co.edu.usco.agrotrack.model.Product;
import co.edu.usco.agrotrack.model.Rol;
import co.edu.usco.agrotrack.model.Usuario;
import co.edu.usco.agrotrack.repository.CategoryRepository;
import co.edu.usco.agrotrack.repository.ProductRepository;
import co.edu.usco.agrotrack.repository.RolRepository;
import co.edu.usco.agrotrack.repository.UsuarioRepository;
import co.edu.usco.agrotrack.service.CodigoService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api")
public class CsvController {

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private RolRepository rolRepository;

    @Autowired
    private CodigoService codigoService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    // =======================
    //  CSV PRODUCTOS
    // =======================

    /**
     * EXPORTAR CSV DE PRODUCTOS
     * GET /api/productos/export.csv
     * Usado por admin.html, empleado.html y productos.html
     */
    @PreAuthorize("hasAnyRole('ADMIN', 'EMPLEADO')")
    @GetMapping(value = "/productos/export.csv", produces = "text/csv")
    public ResponseEntity<byte[]> exportProductosCsv() {
        List<Product> productos = productRepository.findAll();

        String header = "id,codigo,nombre,descripcion,precio,stock,stockMinimo,categoria,imagen";
        List<String> lines = new ArrayList<>();
        lines.add(header);

        for (Product p : productos) {
            String categoriaNombre = (p.getCategoria() != null && p.getCategoria().getNombre() != null)
                    ? p.getCategoria().getNombre()
                    : "";
            String linea = String.join(",",
                    csv(p.getId()),
                    csv(p.getCodigo()),
                    csv(p.getNombre()),
                    csv(p.getDescripcion()),
                    csv(p.getPrecio()),
                    csv(p.getStock()),
                    csv(p.getStockMinimo()),
                    csv(categoriaNombre),
                    csv(p.getImagen())
            );
            lines.add(linea);
        }

        String csv = String.join("\n", lines);
        byte[] bytes = csv.getBytes(StandardCharsets.UTF_8);

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"productos.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(bytes);
    }

    /**
     * IMPORTAR CSV DE PRODUCTOS
     * POST /api/productos/import
     * Body: multipart/form-data con campo "file"
     */
    @PreAuthorize("hasAnyRole('ADMIN', 'EMPLEADO')")
    @PostMapping("/productos/import")
    public ResponseEntity<Map<String, Object>> importProductosCsv(@RequestParam("file") MultipartFile file) {
        Map<String, Object> result = new HashMap<>();
        if (file == null || file.isEmpty()) {
            result.put("mensaje", "Archivo vacío");
            return ResponseEntity.badRequest().body(result);
        }

        int procesados = 0;
        int creados = 0;
        int actualizados = 0;
        List<String> errores = new ArrayList<>();

        try (BufferedReader br = new BufferedReader(
                new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {

            String headerLine = null;
            // saltar líneas vacías hasta encontrar encabezado
            while ((headerLine = br.readLine()) != null) {
                if (!headerLine.trim().isEmpty()) break;
            }
            if (headerLine == null) {
                result.put("mensaje", "CSV sin contenido");
                return ResponseEntity.badRequest().body(result);
            }

            List<String> headers = parseCsvLine(headerLine).stream()
                    .map(String::trim)
                    .collect(Collectors.toList());

            int idxId = headers.indexOf("id");
            int idxNombre = headers.indexOf("nombre");
            int idxDescripcion = headers.indexOf("descripcion");
            int idxPrecio = headers.indexOf("precio");
            int idxStock = headers.indexOf("stock");
            int idxStockMinimo = headers.indexOf("stockMinimo");
            int idxCategoria = headers.indexOf("categoria");
            int idxImagen = headers.indexOf("imagen");

            String line;
            while ((line = br.readLine()) != null) {
                if (line.trim().isEmpty()) continue;
                List<String> cols = parseCsvLine(line);
                procesados++;

                try {
                    Long id = readLong(cols, idxId);
                    String nombre = readString(cols, idxNombre);
                    if (nombre == null || nombre.isBlank()) {
                        errores.add("Fila " + procesados + ": nombre vacío, se omite");
                        continue;
                    }

                    Product p;
                    boolean nuevo = false;
                    if (id != null) {
                        p = productRepository.findById(id).orElse(null);
                    } else {
                        p = null;
                    }
                    if (p == null) {
                        p = new Product();
                        // nuevo producto => asignar código
                        p.setCodigo(codigoService.nextProductCodigo());
                        nuevo = true;
                    }

                    p.setNombre(nombre);
                    p.setDescripcion(readString(cols, idxDescripcion));

                    BigDecimal precio = readBigDecimal(cols, idxPrecio);
                    if (precio == null) precio = BigDecimal.ZERO;
                    p.setPrecio(precio);

                    Integer stock = readInteger(cols, idxStock);
                    if (stock == null) stock = 0;
                    p.setStock(stock);

                    Integer stockMinimo = readInteger(cols, idxStockMinimo);
                    if (stockMinimo == null) stockMinimo = 0;
                    p.setStockMinimo(stockMinimo);

                    // categoría por nombre
                    String categoriaNombre = readString(cols, idxCategoria);
                    if (categoriaNombre != null && !categoriaNombre.isBlank()) {
                        Category categoria = categoryRepository
                                .findAll()
                                .stream()
                                .filter(c -> c.getNombre() != null &&
                                        c.getNombre().equalsIgnoreCase(categoriaNombre.trim()))
                                .findFirst()
                                .orElse(null);
                        if (categoria == null) {
                            // si no existe, la creamos
                            categoria = new Category();
                            categoria.setNombre(categoriaNombre.trim());
                            categoria.setDescripcion(null);
                            categoria = categoryRepository.save(categoria);
                        }
                        p.setCategoria(categoria);
                    } else {
                        p.setCategoria(null);
                    }

                    String imagen = readString(cols, idxImagen);
                    if (imagen != null) {
                        p.setImagen(imagen);
                    }

                    productRepository.save(p);
                    if (nuevo) creados++; else actualizados++;

                } catch (Exception ex) {
                    errores.add("Fila " + procesados + ": " + ex.getMessage());
                }
            }

        } catch (IOException e) {
            result.put("mensaje", "Error leyendo el archivo");
            result.put("detalle", e.getMessage());
            return ResponseEntity.status(500).body(result);
        }

        result.put("procesados", procesados);
        result.put("creados", creados);
        result.put("actualizados", actualizados);
        result.put("errores", errores);
        result.put("mensaje", "Importación de productos completada");
        return ResponseEntity.ok(result);
    }

    // =======================
    //  CSV USUARIOS
    // =======================

    /**
     * EXPORTAR CSV DE USUARIOS
     * GET /api/usuarios/export.csv
     * Solo ADMIN
     *
     * Por seguridad: la columna "passwordHash" contiene el hash BCrypt,
     * nunca texto plano.
     */
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping(value = "/usuarios/export.csv", produces = "text/csv")
    public ResponseEntity<byte[]> exportUsuariosCsv() {
        List<Usuario> usuarios = usuarioRepository.findAll();

        String header = "id,codigo,username,email,passwordHash,proveedor,roles";
        List<String> lines = new ArrayList<>();
        lines.add(header);

        for (Usuario u : usuarios) {
            String rolesStr = u.getRoles().stream()
                    .map(Rol::getNombre)
                    .collect(Collectors.joining("|"));
            String linea = String.join(",",
                    csv(u.getId()),
                    csv(u.getCodigo()),
                    csv(u.getUsername()),
                    csv(u.getEmail()),
                    csv(u.getPassword()),     // hash bcrypt
                    csv(u.getProveedor()),
                    csv(rolesStr)
            );
            lines.add(linea);
        }

        String csv = String.join("\n", lines);
        byte[] bytes = csv.getBytes(StandardCharsets.UTF_8);

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"usuarios.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(bytes);
    }

    /**
     * IMPORTAR CSV DE USUARIOS
     * POST /api/usuarios/import
     * Solo ADMIN
     *
     * Soporta:
     *  - passwordHash con bcrypt (empieza por "$2") => se usa tal cual.
     *  - contraseña en claro => se codifica con BCrypt.
     *  - roles separados por "|" (ej: ROLE_ADMIN|ROLE_EMPLEADO)
     */
    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/usuarios/import")
    public ResponseEntity<Map<String, Object>> importUsuariosCsv(@RequestParam("file") MultipartFile file) {
        Map<String, Object> result = new HashMap<>();
        if (file == null || file.isEmpty()) {
            result.put("mensaje", "Archivo vacío");
            return ResponseEntity.badRequest().body(result);
        }

        int procesados = 0;
        int creados = 0;
        int actualizados = 0;
        List<String> errores = new ArrayList<>();

        try (BufferedReader br = new BufferedReader(
                new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {

            String headerLine = null;
            while ((headerLine = br.readLine()) != null) {
                if (!headerLine.trim().isEmpty()) break;
            }
            if (headerLine == null) {
                result.put("mensaje", "CSV sin contenido");
                return ResponseEntity.badRequest().body(result);
            }

            List<String> headers = parseCsvLine(headerLine).stream()
                    .map(String::trim)
                    .collect(Collectors.toList());

            int idxId = headers.indexOf("id");
            int idxUsername = headers.indexOf("username");
            int idxEmail = headers.indexOf("email");
            int idxPassword = headers.indexOf("passwordHash"); // preferimos este nombre
            if (idxPassword < 0) {
                idxPassword = headers.indexOf("password");
            }
            int idxProveedor = headers.indexOf("proveedor");
            int idxRoles = headers.indexOf("roles");

            String line;
            while ((line = br.readLine()) != null) {
                if (line.trim().isEmpty()) continue;
                List<String> cols = parseCsvLine(line);
                procesados++;

                try {
                    Long id = readLong(cols, idxId);
                    String username = readString(cols, idxUsername);
                    String email = readString(cols, idxEmail);

                    if (username == null || username.isBlank()) {
                        errores.add("Fila " + procesados + ": username vacío, se omite");
                        continue;
                    }

                    Usuario usuario = null;
                    boolean nuevo = false;

                    if (id != null) {
                        usuario = usuarioRepository.findById(id).orElse(null);
                    }
                    if (usuario == null) {
                        usuario = usuarioRepository.findByUsername(username).orElse(null);
                    }
                    if (usuario == null) {
                        usuario = new Usuario();
                        usuario.setCodigo(codigoService.nextUsuarioCodigo());
                        nuevo = true;
                    }

                    usuario.setUsername(username);
                    if (email != null && !email.isBlank()) {
                        usuario.setEmail(email);
                    }

                    // proveedor
                    String proveedor = readString(cols, idxProveedor);
                    if (proveedor != null && !proveedor.isBlank()) {
                        usuario.setProveedor(proveedor.trim());
                    } else if (usuario.getProveedor() == null) {
                        usuario.setProveedor("LOCAL");
                    }

                    // password / hash
                    String pwVal = readString(cols, idxPassword);
                    if (pwVal != null && !pwVal.isBlank()) {
                        String trimmed = pwVal.trim();
                        if (trimmed.startsWith("$2a$") || trimmed.startsWith("$2b$")
                                || trimmed.startsWith("$2y$")) {
                            // Parece hash bcrypt => se usa tal cual
                            usuario.setPassword(trimmed);
                        } else {
                            // Texto plano => se codifica
                            usuario.setPassword(passwordEncoder.encode(trimmed));
                        }
                    } else if (usuario.getPassword() == null || usuario.getPassword().isBlank()) {
                        // Sin password => generar una aleatoria
                        String random = UUID.randomUUID().toString();
                        usuario.setPassword(passwordEncoder.encode(random));
                    }

                    // roles
                    Set<Rol> roles = new HashSet<>();
                    String rolesStr = readString(cols, idxRoles);
                    if (rolesStr != null && !rolesStr.isBlank()) {
                        String[] partes = rolesStr.split("[|,;]");
                        for (String rname : partes) {
                            String rn = rname.trim();
                            if (rn.isEmpty()) continue;
                            Rol rol = rolRepository.findByNombre(rn)
                                    .orElseGet(() -> rolRepository.save(new Rol(rn)));
                            roles.add(rol);
                        }
                    }

                    if (roles.isEmpty()) {
                        // default ROLE_EMPLEADO si no se definió nada
                        Rol rolEmpleado = rolRepository.findByNombre("ROLE_EMPLEADO")
                                .orElseGet(() -> rolRepository.save(new Rol("ROLE_EMPLEADO")));
                        roles.add(rolEmpleado);
                    }

                    usuario.setRoles(roles);

                    try {
                        usuarioRepository.save(usuario);
                        if (nuevo) creados++; else actualizados++;
                    } catch (DataIntegrityViolationException dive) {
                        errores.add("Fila " + procesados + ": conflicto de integridad (username/email duplicado)");
                    }

                } catch (Exception ex) {
                    errores.add("Fila " + procesados + ": " + ex.getMessage());
                }
            }

        } catch (IOException e) {
            result.put("mensaje", "Error leyendo el archivo");
            result.put("detalle", e.getMessage());
            return ResponseEntity.status(500).body(result);
        }

        result.put("procesados", procesados);
        result.put("creados", creados);
        result.put("actualizados", actualizados);
        result.put("errores", errores);
        result.put("mensaje", "Importación de usuarios completada");
        return ResponseEntity.ok(result);
    }

    // =======================
    //   Helpers CSV
    // =======================

    // Escapar a CSV: comillas y retorno en cadena
    private String csv(Object value) {
        if (value == null) return "";
        String s = String.valueOf(value);
        boolean needQuotes = s.contains(",") || s.contains("\"") || s.contains("\n") || s.contains("\r");
        if (s.contains("\"")) {
            s = s.replace("\"", "\"\"");
        }
        return needQuotes ? "\"" + s + "\"" : s;
    }

    // Parseo simple de línea CSV con soporte de comillas dobles
    private List<String> parseCsvLine(String line) {
        List<String> result = new ArrayList<>();
        if (line == null) return result;
        StringBuilder current = new StringBuilder();
        boolean inQuotes = false;
        for (int i = 0; i < line.length(); i++) {
            char c = line.charAt(i);
            if (c == '"') {
                if (inQuotes && i + 1 < line.length() && line.charAt(i + 1) == '"') {
                    // comillas escapadas ""
                    current.append('"');
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (c == ',' && !inQuotes) {
                result.add(current.toString());
                current.setLength(0);
            } else {
                current.append(c);
            }
        }
        result.add(current.toString());
        return result;
    }

    private String readString(List<String> cols, int idx) {
        if (idx < 0 || idx >= cols.size()) return null;
        String v = cols.get(idx);
        return (v == null || v.isBlank()) ? null : v;
    }

    private Long readLong(List<String> cols, int idx) {
        String s = readString(cols, idx);
        if (s == null) return null;
        try {
            return Long.parseLong(s.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private Integer readInteger(List<String> cols, int idx) {
        String s = readString(cols, idx);
        if (s == null) return null;
        try {
            return Integer.parseInt(s.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private BigDecimal readBigDecimal(List<String> cols, int idx) {
        String s = readString(cols, idx);
        if (s == null) return null;
        try {
            return new BigDecimal(s.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
