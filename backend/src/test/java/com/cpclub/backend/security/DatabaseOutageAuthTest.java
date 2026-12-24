package com.cpclub.backend.security;

import com.cpclub.backend.security.jwt.JwtUtils;
import com.cpclub.backend.security.service.UserDetailsServiceImpl;
import com.cpclub.backend.user.entity.Role;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.web.context.WebApplicationContext;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * A signed-in member whose account cannot be loaded because the database is in
 * trouble. The website signs a member out on a 401, so they must get a 503.
 */
@SpringBootTest
@ActiveProfiles("test")
class DatabaseOutageAuthTest {

    private static final String EMAIL = "outage-test@dau.ac.in";

    @MockitoBean private UserDetailsServiceImpl userDetailsService;

    @Autowired private WebApplicationContext context;
    @Autowired private JwtUtils jwtUtils;

    private MockMvc mockMvc;
    private String bearer;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(SecurityMockMvcConfigurers.springSecurity())
                .build();
        bearer = "Bearer " + jwtUtils.generateToken(session(EMAIL), 1L, Role.ROLE_USER.name());
    }

    @Test
    @DisplayName("A route protected by the URL rules answers 503, not 401")
    void protectedRoute() throws Exception {
        when(userDetailsService.loadUserByUsername(anyString()))
                .thenThrow(new CannotCreateTransactionException("no connection available"));

        mockMvc.perform(get("/api/users/profile").header("Authorization", bearer))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    @DisplayName("Session renewal, guarded on the method, answers 503, not 401")
    void sessionRenewal() throws Exception {
        when(userDetailsService.loadUserByUsername(anyString()))
                .thenThrow(new DataAccessResourceFailureException("connection reset"));

        mockMvc.perform(post("/api/auth/refresh").header("Authorization", bearer))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    @DisplayName("A public page is still served")
    void publicRoute() throws Exception {
        when(userDetailsService.loadUserByUsername(anyString()))
                .thenThrow(new CannotCreateTransactionException("no connection available"));

        mockMvc.perform(get("/api/events/upcoming").header("Authorization", bearer))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("A token for an account that no longer exists is still 401")
    void deletedAccount() throws Exception {
        when(userDetailsService.loadUserByUsername(anyString()))
                .thenThrow(new UsernameNotFoundException("User not found"));

        mockMvc.perform(get("/api/users/profile").header("Authorization", bearer))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/auth/refresh").header("Authorization", bearer))
                .andExpect(status().isUnauthorized());
    }

    private static JwtUtils.Session session(String email) {
        return new JwtUtils.Session(email, 0, java.time.Instant.now());
    }
}
