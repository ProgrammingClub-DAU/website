package com.cpclub.backend.security.jwt;

import com.cpclub.backend.security.service.UserDetailsImpl;
import com.cpclub.backend.security.service.UserDetailsServiceImpl;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.TransactionException;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Per-request filter that converts a valid bearer JWT into Spring Security authentication.
 *
 * <p>The filter does not reject a malformed token itself; it leaves the request unauthenticated
 * so the configured entry point can apply the endpoint's authorization policy consistently.</p>
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class AuthTokenFilter extends OncePerRequestFilter {

    /** What a member sees when their session is fine but the database is not. */
    public static final String LOOKUP_FAILED_MESSAGE = "The site is having trouble right now. Please try again in a minute.";
    private static final String LOOKUP_FAILED = AuthTokenFilter.class.getName() + ".LOOKUP_FAILED";
    private static final String SESSION = AuthTokenFilter.class.getName() + ".SESSION";

    private final JwtUtils jwtUtils;
    private final UserDetailsServiceImpl userDetailsService;

    /**
     * Loads the current user only after JWT verification and stores its authorities in the context.
     *
     * @param request incoming HTTP request
     * @param response outgoing HTTP response
     * @param filterChain remaining request filter chain
     * @throws ServletException if a downstream servlet fails
     * @throws IOException if a downstream filter writes unsuccessfully
     */
    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        try {
            String jwt = parseJwt(request);
            if (jwt != null && jwtUtils.validateJwtToken(jwt)) {
                JwtUtils.Session session = jwtUtils.parseSession(jwt);

                UserDetailsImpl userDetails = userDetailsService.loadUserByUsername(session.email());
                if (session.version() == userDetails.getTokenVersion()) {
                    UsernamePasswordAuthenticationToken authentication =
                            new UsernamePasswordAuthenticationToken(
                                    userDetails,
                                    null,
                                    userDetails.getAuthorities());
                    authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));

                    SecurityContextHolder.getContext().setAuthentication(authentication);
                    request.setAttribute(SESSION, session);
                } else {
                    log.debug("Refused a token from a session that member {} has ended", userDetails.getId());
                }
            }
        } catch (DataAccessException | TransactionException e) {
            // The token was good and the database was not. Answered with 401, the
            // browser dropped the token and signed the member out.
            log.error("Could not load the signed-in member: {}", e.getMessage());
            request.setAttribute(LOOKUP_FAILED, true);
        } catch (Exception e) {
            log.error("Cannot set user authentication: {}", e.getMessage());
        }

        filterChain.doFilter(request, response);
    }

    /**
     * True when this request carried a valid token but the member could not be loaded, so a refusal
     * must say "try again" (503), not "sign in" (401).
     */
    public static boolean memberLookupFailed(HttpServletRequest request) {
        return Boolean.TRUE.equals(request.getAttribute(LOOKUP_FAILED));
    }

    /** The session behind this request's token, or {@code null} when it is not signed in. */
    public static JwtUtils.Session sessionOf(HttpServletRequest request) {
        return (JwtUtils.Session) request.getAttribute(SESSION);
    }

    /**
     * Extracts a bearer token from the standard Authorization header.
     *
     * @param request incoming HTTP request
     * @return token without the {@code Bearer } prefix, or {@code null} when absent
     */
    private String parseJwt(HttpServletRequest request) {
        String headerAuth = request.getHeader("Authorization");

        if (StringUtils.hasText(headerAuth) && headerAuth.startsWith("Bearer ")) {
            return headerAuth.substring(7);
        }

        return null;
    }
}
