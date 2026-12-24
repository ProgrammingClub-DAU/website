package com.cpclub.backend.security.jwt;

import com.cpclub.backend.security.service.UserDetailsImpl;
import io.jsonwebtoken.*;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.time.Instant;
import java.util.Date;
import java.util.Set;

/**
 * Creates and verifies signed JSON Web Tokens used by the stateless security layer.
 *
 * <p>Tokens carry the principal email, identifier and authority, the member's token version
 * and the time they signed in. Signature and expiry
 * validation happen before a request is considered authenticated.</p>
 */
@Component
@Slf4j
public class JwtUtils {

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    /**
     * How long a token stays valid. 30 days by default, and renewed on every visit
     * through POST /api/auth/refresh, so a member who uses the site at least once a
     * month stays signed in. A long lifetime is safe here because the token only names
     * the member: {@code AuthTokenFilter} reloads their role from the database on
     * every request, so a demoted admin loses admin at once, not when the token ends.
     *
     * <p>A {@code long}: 30 days in milliseconds is past the range of an {@code int}.</p>
     */
    @Value("${app.jwt.expiration-ms:2592000000}")
    private long jwtExpirationMs;

    /**
     * How long one sign-in can last, however often its token is renewed. 90 days by
     * default. Renewal asks only for a valid token, so without a limit whoever held a
     * stolen one could renew it for ever, and someone who had lost their university
     * account would never be asked for it again.
     */
    @Value("${app.jwt.max-session-ms:7776000000}")
    private long maxSessionMs;

    private static final String VERSION_CLAIM = "ver";
    private static final String SIGNED_IN_AT_CLAIM = "auth_time";

    /**
     * What a verified token says about its session.
     *
     * @param email member the token was issued to
     * @param version the member's token version at the time; see {@code User.tokenVersion}
     * @param signedInAt when the member last signed in with Google; renewal keeps it
     */
    public record Session(String email, int version, Instant signedInAt) {
    }

    /**
     * Secrets that must never sign a real token.
     *
     * <p>The first entry was committed to this repository as a fallback default
     * for a period, so it is public in the git history and, being the canonical
     * value from a widely-copied tutorial, appears in thousands of other public
     * repositories. Anyone holding it can forge a token for any account,
     * including an administrator.
     *
     * <p>A length check alone cannot catch this: the value is 64 characters and
     * passes every strength test. It has to be rejected by identity.
     */
    private static final Set<String> KNOWN_COMPROMISED_SECRETS = Set.of(
            "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970"
    );

    /**
     * Validates the JWT secret on application startup.
     *
     * <p>Deliberately fails startup rather than warning. A running application on
     * a compromised or weak secret looks completely healthy from the outside,
     * so there is nothing to notice until an account is taken over.
     */
    @jakarta.annotation.PostConstruct
    private void validateSecret() {
        if (jwtSecret == null || jwtSecret.isBlank() || jwtSecret.length() < 32) {
            throw new IllegalStateException(
                "[SECURITY] app.jwt.secret must be configured and at least 32 characters long. " +
                "Set the JWT_SECRET environment variable before starting the application."
            );
        }

        if (KNOWN_COMPROMISED_SECRETS.contains(jwtSecret.trim())) {
            throw new IllegalStateException(
                "[SECURITY] app.jwt.secret is a publicly known value that was previously " +
                "committed to this repository. Anyone can forge tokens with it. " +
                "Generate a new one (openssl rand -base64 48) and set JWT_SECRET before starting."
            );
        }
    }

    /**
     * Derives the HMAC signing key from the configured secret.
     *
     * <p>Note that {@link Keys#hmacShaKeyFor} picks the key's algorithm from its
     * length: 64 bytes or more yields HmacSHA512, 48 yields HmacSHA384, and 32
     * yields HmacSHA256. The signing algorithm is therefore stated explicitly at
     * each call site rather than inferred from this key â€” a bare
     * {@code signWith(key())} would silently change the token's {@code alg}
     * header whenever the deployed secret's length crossed one of those
     * boundaries. The secret suggested in {@code .env.example}
     * ({@code openssl rand -base64 48}) is 64 bytes, so inference would give
     * HS512 there while the test suite and this class's documentation both
     * describe HS256.</p>
     *
     * @return HMAC key used to sign and verify tokens
     */
    private SecretKey key() {
        return Keys.hmacShaKeyFor(Decoders.BASE64.decode(
                jwtSecret.length() < 32 ?
                        java.util.Base64.getEncoder().encodeToString(String.format("%-32s", jwtSecret).getBytes()) :
                        java.util.Base64.getEncoder().encodeToString(jwtSecret.getBytes())
        ));
    }

    /**
     * Issues a token for a session, at sign-in or on renewal.
     *
     * @param session the member and the sign-in the token belongs to
     * @param id persisted user identifier
     * @param role authorization role claim
     * @return compact signed JWT, never valid past the session's maximum length
     */
    public String generateToken(Session session, Long id, String role) {
        Instant now = Instant.now();
        Instant expiresAt = now.plusMillis(jwtExpirationMs);
        Instant sessionEnds = session.signedInAt().plusMillis(maxSessionMs);
        return Jwts.builder()
                .subject(session.email())
                .claim("id", id)
                .claim("role", role)
                .claim(VERSION_CLAIM, session.version())
                .claim(SIGNED_IN_AT_CLAIM, session.signedInAt().getEpochSecond())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt.isBefore(sessionEnds) ? expiresAt : sessionEnds))
                .signWith(key(), Jwts.SIG.HS256)
                .compact();
    }

    /**
     * Reads the session out of a token, verifying it.
     *
     * <p>Tokens issued before the version and sign-in time were added carry neither.
     * They count as version 0, and as signed in when they were issued.</p>
     *
     * @param token compact JWT string
     * @throws JwtException if the token cannot be verified or parsed
     */
    public Session parseSession(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(key())
                .build()
                .parseSignedClaims(token)
                .getPayload();
        int version = claims.get(VERSION_CLAIM) instanceof Number v ? v.intValue() : 0;
        Instant signedInAt = claims.get(SIGNED_IN_AT_CLAIM) instanceof Number seconds
                ? Instant.ofEpochSecond(seconds.longValue())
                : claims.getIssuedAt().toInstant();
        return new Session(claims.getSubject(), version, signedInAt);
    }

    /**
     * Checks the token signature, structure, and expiry without exposing parsing errors to callers.
     *
     * @param authToken compact JWT supplied in an authorization header
     * @return {@code true} only when the token is currently valid
     */
    public boolean validateJwtToken(String authToken) {
        try {
            Jwts.parser().verifyWith(key()).build().parseSignedClaims(authToken);
            return true;
        } catch (MalformedJwtException e) {
            log.error("Invalid JWT token: {}", e.getMessage());
        } catch (ExpiredJwtException e) {
            log.error("JWT token is expired: {}", e.getMessage());
        } catch (UnsupportedJwtException e) {
            log.error("JWT token is unsupported: {}", e.getMessage());
        } catch (JwtException e) {
            // Signature and other parser failures are invalid tokens, not server failures.
            log.error("JWT token verification failed: {}", e.getMessage());
        } catch (IllegalArgumentException e) {
            log.error("JWT claims string is empty: {}", e.getMessage());
        }
        return false;
    }
}
