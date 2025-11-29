package co.edu.usco.agrotrack.security;

import co.edu.usco.agrotrack.model.Rol;
import co.edu.usco.agrotrack.model.Usuario;
import co.edu.usco.agrotrack.repository.RolRepository;
import co.edu.usco.agrotrack.repository.UsuarioRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;

import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Component
public class CustomOAuth2SuccessHandler implements AuthenticationSuccessHandler {

    private static final Logger logger = LoggerFactory.getLogger(CustomOAuth2SuccessHandler.class);

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private RolRepository rolRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request, HttpServletResponse response, Authentication authentication) throws IOException, ServletException {
        try {
            Object principal = authentication.getPrincipal();
            if (!(principal instanceof OAuth2User)) {
                logger.warn("OAuth2 principal is not an OAuth2User");
                response.sendRedirect("/login.html");
                return;
            }

            OAuth2User oauthUser = (OAuth2User) principal;

            // Try to infer provider from authentication token when available
            String provider = "OAUTH";
            try {
                if (authentication instanceof OAuth2AuthenticationToken) {
                    OAuth2AuthenticationToken oauthToken = (OAuth2AuthenticationToken) authentication;
                    String regId = oauthToken.getAuthorizedClientRegistrationId();
                    if (regId != null && !regId.isEmpty()) {
                        provider = regId.toUpperCase();
                    }
                }
            } catch (Exception ex) {
                // ignore and fall back to default provider
            }

            // Determine username candidate (prefer email)
            String email = null;
            Object emailAttr = oauthUser.getAttributes().get("email");
            if (emailAttr != null) {
                email = emailAttr.toString();
            }

            String username;
            if (email != null && !email.isEmpty()) {
                username = email;
            } else if (oauthUser.getAttributes().get("login") != null) {
                username = provider.toLowerCase() + "_" + oauthUser.getAttributes().get("login").toString();
            } else if (oauthUser.getAttributes().get("id") != null) {
                username = provider.toLowerCase() + "_" + oauthUser.getAttributes().get("id").toString();
            } else if (oauthUser.getName() != null) {
                username = provider.toLowerCase() + "_" + oauthUser.getName();
            } else {
                username = provider.toLowerCase() + "_user" + System.currentTimeMillis();
            }

            Optional<Usuario> opt = Optional.empty();
            // Prefer lookup by email for account linking
            if (email != null && !email.isEmpty()) {
                opt = usuarioRepository.findByEmail(email);
            }
            if (opt.isEmpty()) {
                opt = usuarioRepository.findByUsername(username);
            }
            Usuario usuario;
            if (opt.isPresent()) {
                usuario = opt.get();
                if (usuario.getProveedor() == null || usuario.getProveedor().isEmpty()) {
                    usuario.setProveedor(provider);
                    usuarioRepository.save(usuario);
                }
            } else {
                // If email is present but existsByEmail says true (race), link to that user
                if (email != null && !email.isEmpty()) {
                    var maybe = usuarioRepository.findByEmail(email);
                    if (maybe.isPresent()) {
                        usuario = maybe.get();
                        if (usuario.getProveedor() == null || usuario.getProveedor().isEmpty()) {
                            usuario.setProveedor(provider);
                            usuarioRepository.save(usuario);
                        }
                    } else {
                        // proceed to create a new user
                        usuario = null;
                    }
                } else {
                    usuario = null;
                }

                if (usuario == null) {
                    // Ensure username uniqueness - append suffix if needed
                    String baseUsername = username;
                    int suffix = 0;
                    while (usuarioRepository.existsByUsername(username)) {
                        suffix++;
                        username = baseUsername + "_" + suffix;
                    }

                    // Create a new user with ROLE_CONSULTA
                    usuario = new Usuario();
                    usuario.setUsername(username);
                    usuario.setEmail(email);
                    usuario.setProveedor(provider);

                    Rol rolConsulta = rolRepository.findByNombre("ROLE_CONSULTA").orElseGet(() -> rolRepository.save(new Rol("ROLE_CONSULTA")));
                    Set<Rol> roles = new HashSet<>();
                    roles.add(rolConsulta);
                    usuario.setRoles(roles);

                    // Generate a random password and store it hashed so the DB is consistent
                    String random = java.util.UUID.randomUUID().toString();
                    usuario.setPassword(passwordEncoder.encode(random));
                    try {
                        usuarioRepository.save(usuario);
                        logger.info("Created OAuth2 user {} with provider {} and default role ROLE_CONSULTA", username, provider);
                    } catch (DataIntegrityViolationException dive) {
                        logger.error("Data integrity error while creating OAuth2 user: {}", dive.getMessage());
                        response.sendRedirect("/login.html?error=oauth");
                        return;
                    }
                }
            }

            // Build authorities and generate JWT
            List<SimpleGrantedAuthority> authorities = usuario.getRoles().stream()
                    .map(r -> new SimpleGrantedAuthority(r.getNombre()))
                    .collect(Collectors.toList());

            var authForToken = new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(usuario.getUsername(), null, authorities);

            // Important: set authentication into SecurityContext so server creates a session
            SecurityContextHolder.getContext().setAuthentication(authForToken);
            // Save security context to session so subsequent full-page requests are authenticated
            new HttpSessionSecurityContextRepository().saveContext(SecurityContextHolder.getContext(), request, response);

            String token = jwtTokenProvider.generarToken(authForToken);

            String encoded = URLEncoder.encode(token, StandardCharsets.UTF_8);

            // Determine target page based on roles to help frontend redirect (admin > empleado > consulta)
            String target = "consulta";
            try {
                boolean isAdmin = usuario.getRoles().stream().anyMatch(r -> "ROLE_ADMIN".equals(r.getNombre()));
                boolean isEmpleado = usuario.getRoles().stream().anyMatch(r -> "ROLE_EMPLEADO".equals(r.getNombre()));
                if (isAdmin) target = "admin";
                else if (isEmpleado) target = "empleado";
                else target = "consulta";
            } catch (Exception e) {
                target = "consulta";
            }

            // Redirect to post-login landing which will consume the token and redirect by role.
            String redirect = "/post-login.html?token=" + encoded + "&target=" + URLEncoder.encode(target, StandardCharsets.UTF_8);
            response.sendRedirect(redirect);

        } catch (Exception e) {
            logger.error("Error in OAuth2 success handler", e);
            response.sendRedirect("/login.html");
        }
    }
}