package co.edu.usco.agrotrack.controller;

import co.edu.usco.agrotrack.model.Rol;
import co.edu.usco.agrotrack.model.Usuario;
import co.edu.usco.agrotrack.repository.RolRepository;
import co.edu.usco.agrotrack.repository.UsuarioRepository;
import co.edu.usco.agrotrack.security.JwtTokenProvider;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;

import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    @Autowired
    private AuthenticationManager authenticationManager;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private RolRepository rolRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        try {
            Authentication authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.getUsername(), request.getPassword())
            );

            SecurityContextHolder.getContext().setAuthentication(authentication);

            String token = jwtTokenProvider.generarToken(authentication);
            return ResponseEntity.ok(new AuthResponse(token, "Autenticación correcta"));
        } catch (AuthenticationException ex) {
            // Return 401 with a friendly message instead of 500
            return ResponseEntity.status(401).body(new AuthResponse(null, "Credenciales inválidas"));
        }
    }

    @PostMapping("/registro")
    public ResponseEntity<String> registro(@Valid @RequestBody RegisterRequest request) {
        if (usuarioRepository.existsByUsername(request.getUsername())) {
            return ResponseEntity.badRequest().body("El nombre de usuario ya está en uso");
        }

        Usuario usuario = new Usuario();
        usuario.setUsername(request.getUsername());
        usuario.setPassword(passwordEncoder.encode(request.getPassword()));
        usuario.setEmail(request.getEmail());

        Rol rolEmpleado = rolRepository.findByNombre("ROLE_EMPLEADO")
                .orElseGet(() -> rolRepository.save(new Rol("ROLE_EMPLEADO")));
        usuario.setRoles(Collections.singleton(rolEmpleado));

        usuarioRepository.save(usuario);
        return ResponseEntity.ok("Usuario registrado correctamente");
    }

    @GetMapping("/me")
    public ResponseEntity<UserInfoResponse> me(Authentication authentication) {
        if (authentication == null) {
            return ResponseEntity.status(401).build();
        }

        String username = authentication.getName();
        List<String> roles = authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .collect(Collectors.toList());

        Usuario usuario = usuarioRepository.findByUsername(username).orElse(null);
        String email = usuario != null ? usuario.getEmail() : null;

        UserInfoResponse info = new UserInfoResponse();
        info.setUsername(username);
        info.setEmail(email);
        info.setRoles(roles);
        // Suggest target page based on highest privilege role
        String target = null;
        if (roles.stream().anyMatch(r -> r.equals("ROLE_ADMIN"))) target = "admin";
        else if (roles.stream().anyMatch(r -> r.equals("ROLE_EMPLEADO"))) target = "empleado";
        else if (roles.stream().anyMatch(r -> r.equals("ROLE_CONSULTA"))) target = "consulta";
        info.setTargetPage(target);

        return ResponseEntity.ok(info);
    }

    @PostMapping("/logout")
    public ResponseEntity<String> logout(HttpServletRequest request, HttpServletResponse response) {
        try {
            // Invalidate session and clear context
            try { request.getSession(false).invalidate(); } catch (Exception ignore) {}
            // Use SecurityContextLogoutHandler to properly clear authentication (pass current auth)
            try { new SecurityContextLogoutHandler().logout(request, response, SecurityContextHolder.getContext().getAuthentication()); } catch (Exception ignore) {}
            SecurityContextHolder.clearContext();
            // Remove JSESSIONID cookie if present
            try {
                jakarta.servlet.http.Cookie cookie = new jakarta.servlet.http.Cookie("JSESSIONID", null);
                cookie.setPath("/");
                cookie.setHttpOnly(true);
                cookie.setMaxAge(0);
                response.addCookie(cookie);
            } catch (Exception ignore) {}
            return ResponseEntity.ok("Logged out");
        } catch (Exception ex) {
            return ResponseEntity.status(500).body("Error during logout");
        }
    }

    // ==== DTOs ====

    public static class LoginRequest {
        private String username;
        private String password;

        public String getUsername() {
            return username;
        }

        public void setUsername(String username) {
            this.username = username;
        }

        public String getPassword() {
            return password;
        }

        public void setPassword(String password) {
            this.password = password;
        }
    }

    public static class RegisterRequest {
        private String username;
        private String password;
        private String email;

        public String getUsername() {
            return username;
        }

        public void setUsername(String username) {
            this.username = username;
        }

        public String getPassword() {
            return password;
        }

        public void setPassword(String password) {
            this.password = password;
        }

        public String getEmail() {
            return email;
        }

        public void setEmail(String email) {
            this.email = email;
        }
    }

    public static class AuthResponse {
        private String token;
        private String mensaje;

        public AuthResponse(String token, String mensaje) {
            this.token = token;
            this.mensaje = mensaje;
        }

        public String getToken() {
            return token;
        }

        public void setToken(String token) {
            this.token = token;
        }

        public String getMensaje() {
            return mensaje;
        }

        public void setMensaje(String mensaje) {
            this.mensaje = mensaje;
        }
    }

    public static class UserInfoResponse {
        private String username;
        private String email;
        private List<String> roles;
        private String targetPage;

        public String getUsername() {
            return username;
        }

        public void setUsername(String username) {
            this.username = username;
        }

        public String getEmail() {
            return email;
        }

        public void setEmail(String email) {
            this.email = email;
        }

        public List<String> getRoles() {
            return roles;
        }

        public void setRoles(List<String> roles) {
            this.roles = roles;
        }

        public String getTargetPage() {
            return targetPage;
        }

        public void setTargetPage(String targetPage) {
            this.targetPage = targetPage;
        }

    }
}