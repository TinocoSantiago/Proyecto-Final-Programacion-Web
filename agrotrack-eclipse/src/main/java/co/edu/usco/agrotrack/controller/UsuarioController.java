package co.edu.usco.agrotrack.controller;

import co.edu.usco.agrotrack.model.Usuario;
import co.edu.usco.agrotrack.repository.UsuarioRepository;
import co.edu.usco.agrotrack.repository.RolRepository;
import co.edu.usco.agrotrack.service.CodigoService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.dao.DataIntegrityViolationException;

import java.util.List;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private RolRepository rolRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private CodigoService codigoService;

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping
    public List<Usuario> listar() {
        return usuarioRepository.findAll();
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/{id}")
    public ResponseEntity<Usuario> obtener(@PathVariable Long id) {
        return usuarioRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/by-codigo/{codigo}")
    public ResponseEntity<Usuario> obtenerPorCodigo(@PathVariable Integer codigo) {
        return usuarioRepository.findByCodigo(codigo)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // Create new user (ADMIN only)
    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping
    public ResponseEntity<?> crearUsuario(@Valid @RequestBody Usuario usuario) {
        // Validate username/email uniqueness
        if (usuarioRepository.existsByUsername(usuario.getUsername())) {
            return ResponseEntity.badRequest().body("El nombre de usuario ya está en uso");
        }
        if (usuario.getEmail() != null && usuarioRepository.existsByEmail(usuario.getEmail())) {
            return ResponseEntity.badRequest().body("El correo ya está en uso");
        }
        // Assign reusable codigo if not provided
        if (usuario.getCodigo() == null || usuario.getCodigo() <= 0) {
            usuario.setCodigo(codigoService.nextUsuarioCodigo());
        }
        // Encode password if provided
        if (usuario.getPassword() != null && !usuario.getPassword().isBlank()) {
            usuario.setPassword(passwordEncoder.encode(usuario.getPassword()));
        } else {
            usuario.setPassword("");
        }
        // Ensure a default role is set (empleado) if none provided
        if (usuario.getRoles() == null || usuario.getRoles().isEmpty()) {
            var rolEmpleado = rolRepository.findByNombre("ROLE_EMPLEADO")
                    .orElseGet(() -> rolRepository.save(new co.edu.usco.agrotrack.model.Rol("ROLE_EMPLEADO")));
            usuario.setRoles(java.util.Collections.singleton(rolEmpleado));
        }

        // 👇 MUY IMPORTANTE: marcar el usuario como habilitado
        usuario.setEnabled(true);

        try {
            Usuario saved = usuarioRepository.save(usuario);
            return ResponseEntity.ok(saved);
        } catch (DataIntegrityViolationException ex) {
            return ResponseEntity.status(409).body("Error de integridad al crear usuario");
        }
    }

    // Allow admin to update basic user information (email, username, password). Roles managed with specific endpoint.
    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/{id}")
    public ResponseEntity<?> actualizarUsuario(@PathVariable Long id, @Valid @RequestBody Usuario usuario) {
        return usuarioRepository.findById(id)
                .map(existente -> {
                    // If email changed, ensure uniqueness
                    String newEmail = usuario.getEmail();
                    if (newEmail != null && !newEmail.equals(existente.getEmail())) {
                        if (usuarioRepository.existsByEmail(newEmail)) {
                            return ResponseEntity.badRequest().body("El correo ya está en uso");
                        }
                        existente.setEmail(newEmail);
                    }
                    // If username changed, ensure uniqueness
                    String newUser = usuario.getUsername();
                    if (newUser != null && !newUser.equals(existente.getUsername())) {
                        if (usuarioRepository.existsByUsername(newUser)) {
                            return ResponseEntity.badRequest().body("El nombre de usuario ya está en uso");
                        }
                        existente.setUsername(newUser);
                    }
                    // Update password if provided
                    String pw = usuario.getPassword();
                    if (pw != null && !pw.isBlank()) {
                        existente.setPassword(passwordEncoder.encode(pw));
                    }
                    Usuario saved = usuarioRepository.save(existente);
                    return ResponseEntity.ok(saved);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    // Change return type to ResponseEntity<?> to avoid generics mismatch
    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/{id}")
    public ResponseEntity<?> eliminar(@PathVariable Long id) {
        var optTarget = usuarioRepository.findById(id);
        if (optTarget.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Usuario target = optTarget.get();

        // Usuario autenticado actual
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String currentUsername = auth.getName();
        var optCurrent = usuarioRepository.findByUsername(currentUsername);
        if (optCurrent.isEmpty()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Usuario autenticado no encontrado");
        }
        Usuario actual = optCurrent.get();

        // 1) No permitir que un admin se borre a sí mismo
        if (actual.getId().equals(target.getId())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body("No puedes eliminar tu propio usuario.");
        }

        // 2) No permitir borrar usuarios con rol ADMIN
        boolean esAdmin = target.getRoles().stream()
                .anyMatch(r -> "ROLE_ADMIN".equals(r.getNombre()));
        if (esAdmin) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("No puedes eliminar usuarios con rol ADMIN.");
        }

        usuarioRepository.delete(target);
        return ResponseEntity.noContent().build();
    }

    // Permite a un administrador cambiar el rol principal de un usuario.
    // Request: { "roleName": "ROLE_ADMIN" }
    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/{id}/rol")
    public ResponseEntity<Usuario> cambiarRol(@PathVariable Long id, @RequestBody RoleChangeRequest req) {
        var opt = usuarioRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Usuario usuario = opt.get();
        String roleName = req.getRoleName();
        if (roleName == null || roleName.isBlank()) {
            return ResponseEntity.badRequest().build();
        }
        var rolOpt = rolRepository.findByNombre(roleName);
        if (rolOpt.isEmpty()) {
            return ResponseEntity.badRequest().build();
        }
        usuario.getRoles().clear();
        usuario.getRoles().add(rolOpt.get());
        usuarioRepository.save(usuario);
        return ResponseEntity.ok(usuario);
    }

    public static class RoleChangeRequest {
        private String roleName;

        public String getRoleName() {
            return roleName;
        }

        public void setRoleName(String roleName) {
            this.roleName = roleName;
        }
    }
}