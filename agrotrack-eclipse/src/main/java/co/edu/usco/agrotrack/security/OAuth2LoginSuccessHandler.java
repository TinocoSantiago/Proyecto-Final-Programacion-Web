package co.edu.usco.agrotrack.security;

import co.edu.usco.agrotrack.model.Rol;
import co.edu.usco.agrotrack.model.Usuario;
import co.edu.usco.agrotrack.repository.RolRepository;
import co.edu.usco.agrotrack.repository.UsuarioRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.*;

@Component
public class OAuth2LoginSuccessHandler implements AuthenticationSuccessHandler {

    private static final Logger logger = LoggerFactory.getLogger(OAuth2LoginSuccessHandler.class);

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private RolRepository rolRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request, HttpServletResponse response, Authentication authentication) throws IOException, ServletException {
        // authentication.getPrincipal() is an OAuth2User
        Object principal = authentication.getPrincipal();
        if (!(principal instanceof OAuth2User)) {
            response.sendRedirect("/login.html");
            return;
        }

        OAuth2User oauthUser = (OAuth2User) principal;
        String registrationId = authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(a -> a.startsWith("ROLE_") == false)
                .findFirst().orElse("oauth");

        // Determine provider from the token (simpler: use auth name)
        String provider = Optional.ofNullable(authentication.getName()).orElse("OAUTH").toUpperCase();

        Map<String, Object> attributes = oauthUser.getAttributes();

        // Try to extract email or login
        String email = attributes.containsKey("email") ? String.valueOf(attributes.get("email")) : null;
        String login = attributes.containsKey("login") ? String.valueOf(attributes.get("login")) : null;
        String name = attributes.containsKey("name") ? String.valueOf(attributes.get("name")) : null;

        // Build a username for DB: prefer email local part, else login, else provider + id
        String candidate;
        if (email != null && !email.isEmpty()) {
            candidate = email.split("@")[0];
        } else if (login != null && !login.isEmpty()) {
            candidate = login;
        } else {
            // fallback to hash of attributes
            candidate = provider + "_" + Math.abs(attributes.hashCode());
        }

        String username = candidate;
        // Ensure username uniqueness by appending suffix if necessary
        int suffix = 0;
        while (usuarioRepository.findByUsername(username).isPresent()) {
            suffix++;
            username = candidate + "_" + suffix;
        }

        Usuario usuario = usuarioRepository.findByUsername(username).orElse(null);
        if (usuario == null) {
            // create new user with ROLE_CONSULTA
            usuario = new Usuario();
            usuario.setUsername(username);
            // set a random password (not used for oauth logins)
            usuario.setPassword(passwordEncoder.encode(UUID.randomUUID().toString()));
            usuario.setEmail(email != null ? email : (name != null ? name : username + "@oauth"));
            usuario.setProveedor(provider);

            Rol rolConsulta = rolRepository.findByNombre("ROLE_CONSULTA").orElseGet(() -> rolRepository.save(new Rol("ROLE_CONSULTA")));
            usuario.setRoles(Collections.singleton(rolConsulta));
            usuarioRepository.save(usuario);
            logger.info("Created new OAuth2 user: {} provider={}", username, provider);
        } else {
            // update provider if not set
            if (usuario.getProveedor() == null || usuario.getProveedor().isEmpty()) {
                usuario.setProveedor(provider);
                usuarioRepository.save(usuario);
            }
        }

        // Build a simple Authentication to generate token
        List<GrantedAuthority> authorities = new ArrayList<>();
        for (Rol r : usuario.getRoles()) {
            authorities.add(new SimpleGrantedAuthority(r.getNombre()));
        }
        org.springframework.security.core.Authentication authForToken = new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(
                new User(usuario.getUsername(), usuario.getPassword(), authorities), null, authorities);

        String token = jwtTokenProvider.generarToken(authForToken);

        // Redirect to login page with token in query so frontend can pick it up
        String redirectUrl = "/login.html?token=" + token;
        response.sendRedirect(redirectUrl);
    }
}