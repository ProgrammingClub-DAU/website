package com.cpclub.backend.codeforces;

import com.cpclub.backend.codeforces.client.CodeforcesApiClient;
import com.cpclub.backend.codeforces.dto.CfAuthor;
import com.cpclub.backend.codeforces.dto.CfSubmission;
import com.cpclub.backend.codeforces.entity.CfProblem;
import com.cpclub.backend.codeforces.repository.CfProblemRepository;
import com.cpclub.backend.codeforces.service.CodeforcesSubmissionSyncService;
import com.cpclub.backend.support.PostgresIntegrationTest;
import com.cpclub.backend.user.entity.User;
import com.cpclub.backend.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.Statement;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.when;

/**
 * A member's Codeforces solves, synced against real PostgreSQL and, as in
 * production, outside any transaction (so not {@code @Transactional}). Each page
 * is written with batched upserts, which is what is under test: the earliest
 * accepted submission per problem wins, across pages and across syncs, and a
 * stored problem gains a rating it lacked.
 */
class CodeforcesSubmissionSyncIntegrationTest extends PostgresIntegrationTest {

    private static final String HANDLE = "bulk_sync_member";
    private static final List<String> KEYS = List.of("990001/A", "990001/B", "990001/C", "990001/D");

    @MockitoBean
    private CodeforcesApiClient codeforces;

    @Autowired private CodeforcesSubmissionSyncService syncService;
    @Autowired private CfProblemRepository problemRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private NamedParameterJdbcTemplate jdbc;
    @Autowired private DataSource dataSource;

    private User member;

    @BeforeEach
    void setUp() {
        member = userRepository.save(User.builder().name("Bulk Sync").email("bulk-sync@dau.ac.in")
                .codeforcesHandle(HANDLE).build());

        // Known from the problemset sync, before Codeforces published its rating.
        CfProblem known = new CfProblem();
        known.setProblemKey("990001/B");
        known.setContestId(990001);
        known.setProblemIndex("B");
        known.setName("Beta");
        known.setSolvedCount(0);
        problemRepository.save(known);
    }

    @AfterEach
    void tearDown() {
        jdbc.update("DELETE FROM cf_solves WHERE user_id = :id", new MapSqlParameterSource("id", member.getId()));
        jdbc.update("DELETE FROM cf_problems WHERE problem_key IN (:keys)", new MapSqlParameterSource("keys", KEYS));
        userRepository.deleteById(member.getId());
    }

    @Test
    @DisplayName("First sync keeps each problem's earliest accepted submission, across pages")
    void firstSync() {
        // Newest first, as Codeforces returns them; a first sync pages 500 at a time.
        when(codeforces.userStatus(HANDLE, 1, 500)).thenReturn(List.of(
                sub(106, "A", "OK", 6000, "PRACTICE", null),
                sub(105, "B", "WRONG_ANSWER", 5000, "PRACTICE", null),
                sub(104, "A", "OK", 4000, "VIRTUAL", null),
                sub(103, "B", "OK", 3000, "PRACTICE", 1500),
                sub(102, null, "OK", 2500, "PRACTICE", null)));
        when(codeforces.userStatus(HANDLE, 501, 500)).thenReturn(List.of(
                sub(101, "A", "OK", 1000, "PRACTICE", null),
                sub(100, "C", "OK", 900, "PRACTICE", 800)));

        syncService.syncMember(member);

        Map<String, Solve> solves = solves();
        assertEquals(3, solves.size());
        assertEquals(new Solve(at(1000), 101, "PRACTICE"), solves.get("990001/A"));
        assertEquals(new Solve(at(3000), 103, "PRACTICE"), solves.get("990001/B"));
        assertEquals(new Solve(at(900), 100, "PRACTICE"), solves.get("990001/C"));

        CfProblem known = problemRepository.findByProblemKey("990001/B").orElseThrow();
        assertEquals(1500, known.getRating());
        assertEquals("Beta", known.getName());
        CfProblem created = problemRepository.findByProblemKey("990001/C").orElseThrow();
        assertEquals("Problem 990001C", created.getName());
        assertEquals(800, created.getRating());
        assertEquals(0, created.getSolvedCount());

        User synced = userRepository.findById(member.getId()).orElseThrow();
        assertEquals(106L, synced.getCfLastSubmissionId());
        assertNotNull(synced.getCfSyncedAt());
    }

    @Test
    @DisplayName("Later syncs add new solves and leave earlier ones as they were")
    void incrementalSync() {
        when(codeforces.userStatus(HANDLE, 1, 500)).thenReturn(List.of(
                sub(101, "A", "OK", 1000, "PRACTICE", 1200)));
        syncService.syncMember(member);

        // Incremental: 100 at a time, stopping at the last submission already seen.
        // A later accepted submission of A must not replace the earlier one, and a
        // rating already stored is not overwritten.
        when(codeforces.userStatus(HANDLE, 1, 100)).thenReturn(List.of(
                sub(108, "D", "OK", 8000, "VIRTUAL", null),
                sub(107, "A", "OK", 7000, "PRACTICE", 1900),
                sub(101, "A", "OK", 1000, "PRACTICE", 1200)));
        syncService.syncMember(userRepository.findById(member.getId()).orElseThrow());

        Map<String, Solve> solves = solves();
        assertEquals(2, solves.size());
        assertEquals(new Solve(at(1000), 101, "PRACTICE"), solves.get("990001/A"));
        assertEquals(new Solve(at(8000), 108, "VIRTUAL"), solves.get("990001/D"));
        assertEquals(1200, problemRepository.findByProblemKey("990001/A").orElseThrow().getRating());
        assertEquals(108L, userRepository.findById(member.getId()).orElseThrow().getCfLastSubmissionId());
    }

    @Test
    @DisplayName("A page that fails keeps earlier pages, leaves the cursor unset, and a retry completes the history")
    void pageFailureThenRetry() {
        when(codeforces.userStatus(HANDLE, 1, 500)).thenReturn(List.of(
                sub(106, "A", "OK", 6000, "PRACTICE", null)));
        when(codeforces.userStatus(HANDLE, 501, 500))
                .thenThrow(new CodeforcesApiClient.CodeforcesApiException("HTTP 503"))
                .thenReturn(List.of(sub(101, "A", "OK", 1000, "PRACTICE", null),
                        sub(100, "C", "OK", 900, "PRACTICE", 800)));

        assertThrows(CodeforcesApiClient.CodeforcesApiException.class, () -> syncService.syncMember(member));

        assertEquals(Map.of("990001/A", new Solve(at(6000), 106, "PRACTICE")), solves());
        User afterFailure = userRepository.findById(member.getId()).orElseThrow();
        assertNull(afterFailure.getCfLastSubmissionId());
        assertNull(afterFailure.getCfSyncedAt());

        syncService.syncMember(afterFailure);

        assertEquals(Map.of("990001/A", new Solve(at(1000), 101, "PRACTICE"),
                "990001/C", new Solve(at(900), 100, "PRACTICE")), solves());
        assertEquals(106L, userRepository.findById(member.getId()).orElseThrow().getCfLastSubmissionId());
    }

    @Test
    @DisplayName("Failed submissions keep each problem's latest failure; compile errors are not attempts")
    void failedAttempts() {
        when(codeforces.userStatus(HANDLE, 1, 500)).thenReturn(List.of(
                sub(206, "C", "TIME_LIMIT_EXCEEDED", 6000, "PRACTICE", null),
                sub(205, "C", "WRONG_ANSWER", 5000, "PRACTICE", null),
                sub(204, "D", "COMPILATION_ERROR", 4000, "PRACTICE", null),
                sub(203, "A", "OK", 3000, "PRACTICE", null),
                sub(202, "A", "WRONG_ANSWER", 2000, "PRACTICE", null)));
        syncService.syncMember(member);

        assertEquals(Map.of("990001/C", "TIME_LIMIT_EXCEEDED@206", "990001/A", "WRONG_ANSWER@202"), attempts());
        // Only a compile error: neither an attempt nor a problem worth storing.
        assertTrue(problemRepository.findByProblemKey("990001/D").isEmpty());

        // A later failure replaces the earlier one.
        when(codeforces.userStatus(HANDLE, 1, 100)).thenReturn(List.of(
                sub(207, "C", "WRONG_ANSWER", 7000, "PRACTICE", null),
                sub(206, "C", "TIME_LIMIT_EXCEEDED", 6000, "PRACTICE", null)));
        syncService.syncMember(userRepository.findById(member.getId()).orElseThrow());

        assertEquals("WRONG_ANSWER@207", attempts().get("990001/C"));
    }

    @Test
    @DisplayName("Problem rows are locked in key order, so two syncs sharing problems cannot deadlock")
    void problemRowsAreLockedInKeyOrder() throws Exception {
        CfProblem first = new CfProblem();
        first.setProblemKey("990001/A");
        first.setContestId(990001);
        first.setProblemIndex("A");
        first.setName("Alpha");
        first.setSolvedCount(0);
        problemRepository.save(first);
        // Codeforces lists B before A here.
        when(codeforces.userStatus(HANDLE, 1, 500)).thenReturn(List.of(
                sub(302, "B", "OK", 2000, "PRACTICE", null),
                sub(301, "A", "OK", 1000, "PRACTICE", null)));

        CompletableFuture<Void> sync;
        try (Connection other = dataSource.getConnection(); Statement sql = other.createStatement()) {
            other.setAutoCommit(false);
            try {
                sql.execute("SELECT 1 FROM cf_problems WHERE problem_key = '990001/A' FOR UPDATE");
                sync = CompletableFuture.runAsync(() -> syncService.syncMember(member));
                awaitBlockedUpsert(sync);

                // The sync is waiting for A. Holding B meanwhile is the other half of a
                // deadlock with anyone who took A first; NOWAIT fails if it does.
                sql.execute("SELECT 1 FROM cf_problems WHERE problem_key = '990001/B' FOR UPDATE NOWAIT");
            } finally {
                other.rollback();
                other.setAutoCommit(true);
            }
        }

        sync.get(20, TimeUnit.SECONDS);
        assertEquals(Set.of("990001/A", "990001/B"), solves().keySet());
    }

    private void awaitBlockedUpsert(CompletableFuture<Void> sync) throws InterruptedException {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(20);
        while (System.nanoTime() < deadline && !sync.isDone()) {
            Integer blocked = jdbc.queryForObject("""
                    SELECT count(*) FROM pg_stat_activity
                    WHERE wait_event_type = 'Lock' AND query LIKE '%INSERT INTO cf_problems%'
                    """, new MapSqlParameterSource(), Integer.class);
            if (blocked != null && blocked > 0) return;
            Thread.sleep(20);
        }
        throw new AssertionError("the sync never waited for the locked problem row");
    }

    /** Problem key to "verdict@submission id" of the member's stored failed attempts. */
    private Map<String, String> attempts() {
        Map<String, String> byKey = new HashMap<>();
        jdbc.query("""
                SELECT p.problem_key, a.last_verdict, a.last_submission_id
                FROM cf_attempts a JOIN cf_problems p ON p.id = a.problem_id
                WHERE a.user_id = :id
                """, new MapSqlParameterSource("id", member.getId()),
                rs -> { byKey.put(rs.getString("problem_key"),
                        rs.getString("last_verdict") + "@" + rs.getLong("last_submission_id")); });
        return byKey;
    }

    private record Solve(LocalDateTime firstAcAt, long submissionId, String participantType) {}

    private Map<String, Solve> solves() {
        Map<String, Solve> byKey = new HashMap<>();
        jdbc.query("""
                SELECT p.problem_key, s.first_ac_at, s.first_ac_submission_id, s.participant_type
                FROM cf_solves s JOIN cf_problems p ON p.id = s.problem_id
                WHERE s.user_id = :id
                """, new MapSqlParameterSource("id", member.getId()),
                rs -> {
                    byKey.put(rs.getString("problem_key"), new Solve(
                            rs.getObject("first_ac_at", LocalDateTime.class),
                            rs.getLong("first_ac_submission_id"),
                            rs.getString("participant_type")));
                });
        return byKey;
    }

    private static LocalDateTime at(long epochSeconds) {
        return LocalDateTime.ofInstant(Instant.ofEpochSecond(epochSeconds), ZoneOffset.UTC);
    }

    private static CfSubmission sub(long id, String index, String verdict, long time,
                                    String participantType, Integer rating) {
        com.cpclub.backend.codeforces.dto.CfProblem problem = new com.cpclub.backend.codeforces.dto.CfProblem();
        problem.setContestId(990001);
        problem.setIndex(index);
        problem.setName(index == null ? null : "Problem 990001" + index);
        problem.setRating(rating);

        CfAuthor author = new CfAuthor();
        author.setParticipantType(participantType);

        CfSubmission sub = new CfSubmission();
        sub.setId(id);
        sub.setContestId(990001);
        sub.setCreationTimeSeconds(time);
        sub.setProblem(problem);
        sub.setVerdict(verdict);
        sub.setAuthor(author);
        return sub;
    }
}
