package com.cpclub.backend.security;

import com.cpclub.backend.security.jwt.JwtUtils;
import com.cpclub.backend.user.entity.Role;
import com.cpclub.backend.user.entity.User;
import com.cpclub.backend.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * POST /api/auth/refresh through the real filter chain.
 *
 * <p>{@code /api/auth/**} is permitAll in the filter chain, so the only thing that
 * keeps an anonymous caller from minting a token here is the method's
 * {@code @PreAuthorize}. The standalone controller test cannot see that; this does.</p>
 */
@SpringBootTest
@ActiveProfiles("test")
@Transactional
class SessionRenewalIntegrationTest {

    private static final String EMAIL = "session-renewal-test@dau.ac.in";

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtUtils jwtUtils;

    @Autowired
    private jakarta.persistence.EntityManager entityManager;

    private MockMvc mockMvc;
    private User member;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(SecurityMockMvcConfigurers.springSecurity())
                .build();
        member = userRepository.save(User.builder()
                .name("Session Renewal")
                .email(EMAIL)
                .role(Role.ROLE_USER)
                .build());
    }

    @Test
    @DisplayName("A valid token is exchanged for a fresh, valid token for the same member")
    void validTokenIsRenewed() throws Exception {
        String current = jwtUtils.generateToken(session(EMAIL), member.getId(), Role.ROLE_USER.name());

        MvcResult result = mockMvc.perform(post("/api/auth/refresh")
                        .header("Authorization", "Bearer " + current))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value(EMAIL))
                .andReturn();

        String fresh = com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.data.token");
        assertTrue(jwtUtils.validateJwtToken(fresh));
        assertEquals(EMAIL, jwtUtils.parseSession(fresh).email());
    }

    @Test
    @DisplayName("No token, no renewal")
    void anonymousCallerIsRefused() throws Exception {
        mockMvc.perform(post("/api/auth/refresh"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("A forged or garbled token is not renewed")
    void invalidTokenIsRefused() throws Exception {
        mockMvc.perform(post("/api/auth/refresh")
                        .header("Authorization", "Bearer not.a.token"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Renewal keeps the original sign-in time, so it cannot extend a session for ever")
    void renewalKeepsTheSignInTime() throws Exception {
        JwtUtils.Session monthOld = new JwtUtils.Session(EMAIL, 0,
                java.time.Instant.now().truncatedTo(java.time.temporal.ChronoUnit.SECONDS).minusSeconds(30 * 86_400));

        MvcResult result = mockMvc.perform(post("/api/auth/refresh").header("Authorization", bearer(monthOld)))
                .andExpect(status().isOk())
                .andReturn();

        String fresh = com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.data.token");
        assertEquals(monthOld, jwtUtils.parseSession(fresh));
    }

    @Test
    @DisplayName("Signing out everywhere refuses every token issued so far, and only this member's")
    void signOutEverywhereRevokesEveryToken() throws Exception {
        User other = userRepository.saveAndFlush(User.builder().name("Someone Else")
                .email("session-other-test@dau.ac.in").role(Role.ROLE_USER).build());
        String phone = bearer(session(EMAIL));
        String laptop = bearer(new JwtUtils.Session(EMAIL, 0, java.time.Instant.now().minusSeconds(3600)));

        mockMvc.perform(post("/api/auth/sign-out-everywhere").header("Authorization", phone))
                .andExpect(status().isOk());
        entityManager.clear();

        for (String revoked : java.util.List.of(phone, laptop)) {
            mockMvc.perform(get("/api/auth/me").header("Authorization", revoked)).andExpect(status().isUnauthorized());
            mockMvc.perform(post("/api/auth/refresh").header("Authorization", revoked)).andExpect(status().isUnauthorized());
        }
        mockMvc.perform(get("/api/auth/me").header("Authorization", bearer(session(other.getEmail()))))
                .andExpect(status().isOk());
        // Signing in again gives a token at the new version.
        mockMvc.perform(get("/api/auth/me").header("Authorization",
                        bearer(new JwtUtils.Session(EMAIL, 1, java.time.Instant.now()))))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Saving a member loaded before the sign-out does not bring the old tokens back")
    void aStaleSaveDoesNotUndoTheSignOut() {
        User stale = userRepository.findByEmail(EMAIL).orElseThrow();
        userRepository.revokeSessions(EMAIL);
        stale.setName("Renamed");
        userRepository.saveAndFlush(stale);
        entityManager.clear();

        User reloaded = userRepository.findByEmail(EMAIL).orElseThrow();
        assertEquals("Renamed", reloaded.getName());
        assertEquals(1, reloaded.getTokenVersion());
    }

    @Test
    @DisplayName("Signing out everywhere needs a session")
    void signOutEverywhereNeedsASession() throws Exception {
        mockMvc.perform(post("/api/auth/sign-out-everywhere")).andExpect(status().isUnauthorized());
    }

    private String bearer(JwtUtils.Session session) {
        return "Bearer " + jwtUtils.generateToken(session, member.getId(), Role.ROLE_USER.name());
    }

    private static JwtUtils.Session session(String email) {
        return new JwtUtils.Session(email, 0, java.time.Instant.now());
    }
}
