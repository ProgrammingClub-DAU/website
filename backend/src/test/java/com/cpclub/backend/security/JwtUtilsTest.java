package com.cpclub.backend.security;

import com.cpclub.backend.security.jwt.JwtUtils;
import com.cpclub.backend.user.entity.Role;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;

import static org.junit.jupiter.api.Assertions.*;

class JwtUtilsTest {

    /** Any sufficiently long value that is not the previously-leaked one. */
    private static final String TEST_SECRET =
            "test-only-signing-key-not-used-anywhere-outside-this-suite-0123456789";

    /** The value that leaked via this repository's git history. */
    private static final String LEAKED_SECRET =
            "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970";

    private JwtUtils jwtUtils;

    @BeforeEach
    void setUp() {
        jwtUtils = new JwtUtils();
        ReflectionTestUtils.setField(jwtUtils, "jwtSecret", TEST_SECRET);
        ReflectionTestUtils.setField(jwtUtils, "jwtExpirationMs", 3600000);
        ReflectionTestUtils.setField(jwtUtils, "maxSessionMs", 7776000000L);
    }

    @Test
    @DisplayName("Should generate a valid JWT carrying the member's address")
    void generateToken_Success() {
        // The only way tokens are issued now. Sign-in verifies a Google ID token
        // and mints one of these from the address inside it, so there is no
        // Spring Security Authentication to generate from.
        String token = jwtUtils.generateToken(session("alice@dau.ac.in"), 1L, Role.ROLE_USER.name());

        assertNotNull(token);
        assertTrue(jwtUtils.validateJwtToken(token));
        assertEquals("alice@dau.ac.in", jwtUtils.parseSession(token).email());
    }
    @Test
    @DisplayName("A 30-day lifetime fits: it is past the range of an int")
    void generateToken_ThirtyDayLifetime() {
        ReflectionTestUtils.setField(jwtUtils, "jwtExpirationMs", 30L * 24 * 60 * 60 * 1000);

        String token = jwtUtils.generateToken(session("alice@dau.ac.in"), 1L, Role.ROLE_USER.name());

        assertTrue(jwtUtils.validateJwtToken(token), "an overflowed lifetime would issue an already-expired token");
    }

    @Test
    @DisplayName("Should reject invalid or malformed JWT token")
    void validateJwtToken_Malformed() {
        String invalidToken = "not.a.valid.jwt.token";

        boolean isValid = jwtUtils.validateJwtToken(invalidToken);

        assertFalse(isValid);
    }

    @Test
    @DisplayName("Should reject an expired JWT token")
    void validateJwtToken_Expired() {
        ReflectionTestUtils.setField(jwtUtils, "jwtExpirationMs", -1);
        String expiredToken = jwtUtils.generateToken(session("alice@example.com"), 1L, "ROLE_USER");

        assertFalse(jwtUtils.validateJwtToken(expiredToken));
    }

    @Test
    @DisplayName("Should reject a JWT with an invalid signature")
    void validateJwtToken_InvalidSignature() {
        String validToken = jwtUtils.generateToken(session("alice@example.com"), 1L, "ROLE_USER");
        // Changing a character in the middle of the signature guarantees a different byte array
        String invalidSignatureToken = validToken.substring(0, validToken.length() - 5) + "invalid";

        assertFalse(jwtUtils.validateJwtToken(invalidSignatureToken));
    }

    /**
     * Rotation is a dashboard action, so nothing in the codebase can force it.
     * This guard is the substitute: if the leaked secret is still configured, the
     * application refuses to start rather than serving traffic on a key anyone
     * can read from the git history.
     */
    @Test
    @DisplayName("Startup fails when the previously-leaked secret is configured")
    void validateSecret_RejectsKnownCompromisedSecret() {
        JwtUtils utils = new JwtUtils();
        ReflectionTestUtils.setField(utils, "jwtSecret", LEAKED_SECRET);

        IllegalStateException thrown = assertThrows(IllegalStateException.class,
                () -> ReflectionTestUtils.invokeMethod(utils, "validateSecret"));
        assertTrue(thrown.getMessage().contains("publicly known"),
                "the message must tell the operator why it refused: " + thrown.getMessage());
    }

    @Test
    @DisplayName("Startup fails when the secret is too short to be safe")
    void validateSecret_RejectsShortSecret() {
        JwtUtils utils = new JwtUtils();
        ReflectionTestUtils.setField(utils, "jwtSecret", "too-short");

        assertThrows(IllegalStateException.class,
                () -> ReflectionTestUtils.invokeMethod(utils, "validateSecret"));
    }

    @Test
    @DisplayName("A properly generated secret is accepted")
    void validateSecret_AcceptsGoodSecret() {
        JwtUtils utils = new JwtUtils();
        ReflectionTestUtils.setField(utils, "jwtSecret", TEST_SECRET);

        assertDoesNotThrow(() -> ReflectionTestUtils.invokeMethod(utils, "validateSecret"));
    }

    /**
     * Reads the {@code alg} straight out of the token's header segment rather
     * than through the parser, so the assertion does not depend on the same key
     * derivation it is meant to be checking.
     */
    private static String algorithmOf(String token) {
        return new String(
                java.util.Base64.getUrlDecoder().decode(token.split("\\.")[0]),
                java.nio.charset.StandardCharsets.UTF_8);
    }

    @Test
    @DisplayName("Tokens are signed with HS256 regardless of how long the secret is")
    void generateJwtToken_AlwaysUsesHs256() {
        // Keys.hmacShaKeyFor picks the key's algorithm from its length, so a
        // secret of 64 bytes or more yields an HmacSHA512 key. If the signing
        // algorithm were inferred from the key rather than stated, these two
        // secrets would produce different `alg` headers — which is exactly the
        // silent change this test exists to catch. TEST_SECRET is 69 bytes.
        String longSecretToken = jwtUtils.generateToken(session("a@dau.ac.in"), 1L, "ROLE_USER");

        JwtUtils shortKeyUtils = new JwtUtils();
        ReflectionTestUtils.setField(shortKeyUtils, "jwtSecret", "exactly-thirty-two-bytes-secret!");
        ReflectionTestUtils.setField(shortKeyUtils, "jwtExpirationMs", 3600000);
        ReflectionTestUtils.setField(shortKeyUtils, "maxSessionMs", 7776000000L);
        String shortSecretToken = shortKeyUtils.generateToken(session("b@dau.ac.in"), 2L, "ROLE_USER");

        assertTrue(algorithmOf(longSecretToken).contains("\"alg\":\"HS256\""),
                "64+ byte secret must still sign HS256, got: " + algorithmOf(longSecretToken));
        assertTrue(algorithmOf(shortSecretToken).contains("\"alg\":\"HS256\""),
                "32 byte secret must sign HS256, got: " + algorithmOf(shortSecretToken));
    }

    @Test
    @DisplayName("A token carries its session, and an old token without one still reads")
    void parseSession_ReadsNewAndOldTokens() {
        Instant signedInAt = Instant.now().truncatedTo(ChronoUnit.SECONDS).minus(10, ChronoUnit.DAYS);
        JwtUtils.Session session = new JwtUtils.Session("alice@dau.ac.in", 3, signedInAt);
        assertEquals(session, jwtUtils.parseSession(jwtUtils.generateToken(session, 1L, "ROLE_USER")));

        String old = Jwts.builder().subject("alice@dau.ac.in").claim("id", 1L).claim("role", "ROLE_USER")
                .issuedAt(Date.from(signedInAt)).expiration(Date.from(Instant.now().plusSeconds(60)))
                .signWith(Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8)), Jwts.SIG.HS256)
                .compact();
        assertEquals(new JwtUtils.Session("alice@dau.ac.in", 0, signedInAt), jwtUtils.parseSession(old));
    }

    @Test
    @DisplayName("Renewal cannot carry a session past its maximum length")
    void generateToken_NeverOutlivesTheSession() {
        Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        JwtUtils.Session almostOver = new JwtUtils.Session("a@dau.ac.in", 0, now.minus(90, ChronoUnit.DAYS).plusSeconds(120));
        JwtUtils.Session over = new JwtUtils.Session("a@dau.ac.in", 0, now.minus(90, ChronoUnit.DAYS).minusSeconds(1));

        String last = jwtUtils.generateToken(almostOver, 1L, "ROLE_USER");
        assertTrue(jwtUtils.validateJwtToken(last));
        assertEquals(now.plusSeconds(120), Jwts.parser()
                .verifyWith(Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8))).build()
                .parseSignedClaims(last).getPayload().getExpiration().toInstant());
        assertFalse(jwtUtils.validateJwtToken(jwtUtils.generateToken(over, 1L, "ROLE_USER")));
    }

    private static JwtUtils.Session session(String email) {
        return new JwtUtils.Session(email, 0, java.time.Instant.now());
    }
}
