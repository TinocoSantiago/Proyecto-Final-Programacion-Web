package co.edu.usco.agrotrack.security;

import co.edu.usco.agrotrack.model.Rol;
import co.edu.usco.agrotrack.model.Usuario;
import co.edu.usco.agrotrack.repository.RolRepository;
import co.edu.usco.agrotrack.repository.UsuarioRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.web.client.RestTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class CustomOAuth2UserService implements OAuth2UserService<OAuth2UserRequest, OAuth2User> {

    private static final Logger logger = LoggerFactory.getLogger(CustomOAuth2UserService.class);

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private RolRepository rolRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private final DefaultOAuth2UserService delegate = new DefaultOAuth2UserService();

    @Override
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2User oauth2User = delegate.loadUser(userRequest);
        String registrationId = userRequest.getClientRegistration().getRegistrationId();
        String provider = registrationId != null ? registrationId.toUpperCase() : "OAUTH";

        Map<String, Object> attrs = oauth2User.getAttributes();

        // Try to obtain email
        String email = null;
        if (attrs.get("email") != null) email = attrs.get("email").toString();

        // Some providers (GitHub) may not return email in primary attributes. Attempt common alternatives.
        if (email == null && attrs.get("emails") != null) {
            Object e = attrs.get("emails");
            email = e.toString();
        }

        // Special handling for GitHub: try the /user/emails endpoint when email not present
        if ((email == null || email.isEmpty()) && "github".equalsIgnoreCase(registrationId)) {
            try {
                String token = userRequest.getAccessToken().getTokenValue();
                RestTemplate rest = new RestTemplate();
                HttpHeaders headers = new HttpHeaders();
                headers.set("Authorization", "token " + token);
                HttpEntity<String> entity = new HttpEntity<>(headers);
                ResponseEntity<java.util.List<java.util.Map<String,Object>>> resp = rest.exchange(
                        "https://api.github.com/user/emails",
                        HttpMethod.GET,
                        entity,
                        new ParameterizedTypeReference<java.util.List<java.util.Map<String,Object>>>(){}
                );
                if (resp.getStatusCode().is2xxSuccessful() && resp.getBody() != null) {
                    for (java.util.Map<String,Object> m : resp.getBody()) {
                        Boolean primary = (Boolean) m.get("primary");
                        Boolean verified = (Boolean) m.get("verified");
                        Object em = m.get("email");
                        if (em != null) {
                            String candidate = em.toString();
                            if (Boolean.TRUE.equals(primary) && Boolean.TRUE.equals(verified)) {
                                email = candidate;
                                break;
                            }
                            if (Boolean.TRUE.equals(verified) && email == null) {
                                email = candidate;
                            }
                            if (email == null) email = candidate;
                        }
                    }
                }
            } catch (Exception ex) {
                logger.warn("Could not retrieve emails from GitHub: {}", ex.getMessage());
            }
        }

        // Decide username: prefer email, otherwise provider + id or login
        String username;
        if (email != null && !email.isEmpty()) {
            username = email;
        } else if (attrs.get("login") != null) {
            username = provider.toLowerCase() + "_" + attrs.get("login").toString();
        } else if (attrs.get("id") != null) {
            username = provider.toLowerCase() + "_" + attrs.get("id").toString();
        } else {
            username = provider.toLowerCase() + "_user" + System.currentTimeMillis();
        }

        // Lookup by email for account linking if email present
        Usuario usuario = null;
        if (email != null && !email.isEmpty()) {
            usuario = usuarioRepository.findByEmail(email).orElse(null);
            if (usuario != null) {
                // Link provider if needed
                if (usuario.getProveedor() == null || usuario.getProveedor().isEmpty()) {
                    usuario.setProveedor(provider);
                    usuarioRepository.save(usuario);
                    logger.info("Linked existing user {} to provider {}", usuario.getUsername(), provider);
                }
            }
        }

        if (usuario == null) {
            // Try find by username (fallback)
            usuario = usuarioRepository.findByUsername(username).orElse(null);
        }

        if (usuario == null) {
            // Create new user with ROLE_CONSULTA
            usuario = new Usuario();
            usuario.setUsername(username);
            usuario.setEmail(email);
            usuario.setProveedor(provider);

            // Generate a random password and save it encoded to avoid empty/plain passwords
            String random = java.util.UUID.randomUUID().toString();
            usuario.setPassword(passwordEncoder.encode(random));

            Rol rolConsulta = rolRepository.findByNombre("ROLE_CONSULTA").orElseGet(() -> rolRepository.save(new Rol("ROLE_CONSULTA")));
            Set<Rol> roles = new HashSet<>();
            roles.add(rolConsulta);
            usuario.setRoles(roles);
            usuarioRepository.save(usuario);
            logger.info("Created new OAuth user {} (provider={})", username, provider);
        }

        // Build authorities from usuario roles so the returned OAuth2User has correct roles
        Set<SimpleGrantedAuthority> authorities = usuario.getRoles().stream()
                .map(r -> new SimpleGrantedAuthority(r.getNombre()))
                .collect(Collectors.toSet());

        // Return a DefaultOAuth2User with mapped authorities and original attributes
        String nameAttributeKey = userRequest.getClientRegistration().getProviderDetails().getUserInfoEndpoint().getUserNameAttributeName();
        if (nameAttributeKey == null) nameAttributeKey = "id";

        return new DefaultOAuth2User(authorities, attrs, nameAttributeKey);
    }
}