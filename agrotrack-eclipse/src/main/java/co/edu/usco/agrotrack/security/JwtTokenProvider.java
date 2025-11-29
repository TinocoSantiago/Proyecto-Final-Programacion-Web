package co.edu.usco.agrotrack.security;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.Date;

@Component
public class JwtTokenProvider {

    /**
     * Se puede configurar en application.properties:
     * jwt.secret=TU_SECRETO_LARGO
     */
    @Value("${jwt.secret:}")
    private String jwtSecret;

    @Value("${jwt.expiration-ms:86400000}")
    private long jwtExpirationMs;

    /**
     * Devuelve la clave de firma. Si el secreto es nulo o demasiado corto,
     * usa un valor de desarrollo por defecto (>= 32 bytes).
     */
    private byte[] getSigningKey() {
        String secret = this.jwtSecret;
        if (secret == null || secret.trim().length() < 32) {
            // Fallback de desarrollo. Para producción, configura jwt.secret.
            secret = "AGROTRACK_DEV_FALLBACK_SECRET_KEY_123456";
        }
        return secret.getBytes(StandardCharsets.UTF_8);
    }

    public String generarToken(Authentication authentication) {
        String username = authentication.getName();
        Date ahora = new Date();
        Date expiracion = new Date(ahora.getTime() + jwtExpirationMs);

        return Jwts.builder()
                .setSubject(username)
                .setIssuedAt(ahora)
                .setExpiration(expiracion)
                .signWith(Keys.hmacShaKeyFor(getSigningKey()), SignatureAlgorithm.HS256)
                .compact();
    }

    public String obtenerUsernameDeToken(String token) {
        Claims claims = Jwts.parserBuilder()
                .setSigningKey(Keys.hmacShaKeyFor(getSigningKey()))
                .build()
                .parseClaimsJws(token)
                .getBody();
        return claims.getSubject();
    }

    public boolean validarToken(String token) {
        try {
            Jwts.parserBuilder()
                    .setSigningKey(Keys.hmacShaKeyFor(getSigningKey()))
                    .build()
                    .parseClaimsJws(token);
            return true;
        } catch (JwtException | IllegalArgumentException ex) {
            return false;
        }
    }
}
