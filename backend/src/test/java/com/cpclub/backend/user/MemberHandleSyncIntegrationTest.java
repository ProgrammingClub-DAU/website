package com.cpclub.backend.user;

import com.cpclub.backend.codeforces.client.CodeforcesApiClient;
import com.cpclub.backend.codeforces.dto.CfAuthor;
import com.cpclub.backend.codeforces.dto.CfProblem;
import com.cpclub.backend.codeforces.dto.CfRatingChange;
import com.cpclub.backend.codeforces.dto.CfSubmission;
import com.cpclub.backend.codeforces.service.CodeforcesSyncService;
import com.cpclub.backend.leetcode.service.LeetCodeSyncService;
import com.cpclub.backend.score.service.MemberScoreService;
import com.cpclub.backend.common.model.Platform;
import com.cpclub.backend.support.PostgresIntegrationTest;
import com.cpclub.backend.user.dto.UserProfileUpdateRequest;
import com.cpclub.backend.user.entity.User;
import com.cpclub.backend.user.repository.UserRepository;
import com.cpclub.backend.user.service.HandleGuard;
import com.cpclub.backend.user.service.MemberStatsSyncService;
import com.cpclub.backend.user.service.UserService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.support.TransactionTemplate;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.BooleanSupplier;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Linking or changing a handle, through the real refresh queue and worker against
 * real PostgreSQL. Only the calls to Codeforces and LeetCode, and the club-wide
 * score computation, are stubbed.
 */
class MemberHandleSyncIntegrationTest extends PostgresIntegrationTest {

    private static final String OLD = "handle_sync_old";
    private static final String NEW = "handle_sync_new";

    @MockitoBean private CodeforcesApiClient codeforces;
    @MockitoBean private CodeforcesSyncService ratingSync;
    @MockitoBean private LeetCodeSyncService leetCodeSync;
    @MockitoBean private MemberScoreService scores;

    @Autowired private UserService userService;
    @Autowired private HandleGuard handleGuard;
    @Autowired private MemberStatsSyncService queue;
    @Autowired private UserRepository userRepository;
    @Autowired private TransactionTemplate transaction;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private DataSource dataSource;

    private Long memberId;

    @BeforeEach
    void setUp() {
        memberId = userRepository.save(User.builder().name("Handle Sync").email("handle-sync@dau.ac.in").build()).getId();
        when(codeforces.userStatus(eq(NEW), eq(1), anyInt())).thenReturn(List.of(solve(992002, 40)));
    }

    @AfterEach
    void tearDown() {
        await(() -> !queue.isQueued(memberId));
        jdbc.update("DELETE FROM users WHERE id = ?", memberId);
        jdbc.update("DELETE FROM cf_problems WHERE contest_id IN (992001, 992002)");
    }

    @Test
    @DisplayName("A first handle is synced: the refresh starts only after the profile has committed")
    void firstHandleIsSynced() {
        transaction.executeWithoutResult(status -> {
            linkThroughProfile(NEW);
            // A refresh queued too early runs here, before the handle is visible to it.
            await(() -> !queue.isQueued(memberId));
        });

        await(this::synced);
        assertEquals(List.of("992002/A"), solvedProblems());
    }

    @Test
    @DisplayName("A profile save that rolls back queues nothing")
    void rolledBackSaveQueuesNothing() {
        transaction.executeWithoutResult(status -> {
            linkThroughProfile(NEW);
            status.setRollbackOnly();
        });

        assertFalse(queue.isQueued(memberId));
        verify(codeforces, never()).userStatus(anyString(), anyInt(), anyInt());
    }

    @Test
    @DisplayName("Changing the handle while its solves are being fetched keeps only the new account's solves")
    void handleChangedWhileFetchingSolves() {
        when(codeforces.userStatus(eq(OLD), eq(1), anyInt())).thenAnswer(call -> {
            linkThroughProfile(NEW);
            return List.of(solve(992001, 30));
        });

        linkThroughProfile(OLD);

        await(this::synced);
        assertEquals(List.of("992002/A"), solvedProblems());
        assertEquals(40L, userRepository.findById(memberId).orElseThrow().getCfLastSubmissionId());
    }

    @Test
    @DisplayName("Changing the handle while its contests are being fetched keeps none of the old account's contests")
    void handleChangedWhileFetchingContests() {
        when(codeforces.userRating(OLD)).thenAnswer(call -> {
            linkThroughProfile(NEW);
            CfRatingChange change = new CfRatingChange();
            change.setContestId(1700);
            change.setContestName("Old account's contest");
            change.setRatingUpdateTimeSeconds(1_600_000_000L);
            return List.of(change);
        });

        linkThroughProfile(OLD);

        await(() -> synced() && !queue.isQueued(memberId));
        assertEquals(0, jdbc.queryForObject(
                "SELECT COUNT(*) FROM contest_participations WHERE user_id = ?", Integer.class, memberId));
        assertEquals(List.of("992002/A"), solvedProblems());
    }

    @ParameterizedTest
    @EnumSource(names = {"CODEFORCES", "LEETCODE"})
    @DisplayName("A handle change waits for a sync that is storing the old account's data, then deletes it")
    void handleChangeWaitsForTheSyncsWrites(Platform platform) throws Exception {
        jdbc.update("UPDATE users SET codeforces_handle = ?, leetcode_handle = ? WHERE id = ?", OLD, OLD, memberId);
        User loaded = userRepository.findById(memberId).orElseThrow();
        AtomicReference<CompletableFuture<Void>> change = new AtomicReference<>();

        boolean written = handleGuard.writeIfCurrent(loaded, platform, () -> {
            // The guard has checked the handle and nothing is stored yet. Without the
            // row lock the change would commit here, and the row below would stay.
            change.set(CompletableFuture.runAsync(() -> {
                if (platform == Platform.CODEFORCES) linkThroughProfile(NEW, OLD);
                else linkThroughProfile(OLD, NEW);
            }));
            awaitWaitingForTheMembersRow(change.get());
            jdbc.update("""
                    INSERT INTO contest_participations (user_id, platform, external_contest_id, contest_name, started_at, rated)
                    VALUES (?, ?, 'old-account', 'Old account''s contest', now(), true)
                    """, memberId, platform.name());
        });
        change.get().get(20, TimeUnit.SECONDS);

        assertTrue(written);
        assertEquals(NEW, jdbc.queryForObject("SELECT " + platform.name().toLowerCase() + "_handle FROM users WHERE id = ?",
                String.class, memberId));
        assertEquals(0, jdbc.queryForObject(
                "SELECT COUNT(*) FROM contest_participations WHERE user_id = ?", Integer.class, memberId));
    }

    /**
     * Asked on a connection of its own: PostgreSQL shows a transaction the same
     * pg_stat_activity throughout, so the guard's would never see the change arrive.
     */
    private void awaitWaitingForTheMembersRow(CompletableFuture<Void> change) {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(20);
        try (Connection other = dataSource.getConnection(); Statement sql = other.createStatement()) {
            while (System.nanoTime() < deadline && !change.isDone()) {
                try (ResultSet waiting = sql.executeQuery("""
                        SELECT 1 FROM pg_stat_activity
                        WHERE wait_event_type = 'Lock' AND query ILIKE '%users%'
                        """)) {
                    if (waiting.next()) return;
                }
                Thread.sleep(20);
            }
        } catch (SQLException | InterruptedException e) {
            throw new IllegalStateException(e);
        }
        throw new AssertionError("the handle change did not wait for the sync's writes");
    }

    @Test
    @DisplayName("The database refuses a handle that differs from a taken one only in case")
    void handlesAreUniqueIgnoringCase() {
        jdbc.update("UPDATE users SET codeforces_handle = ?, leetcode_handle = ? WHERE id = ?", OLD, OLD, memberId);
        String taken = OLD.toUpperCase();

        assertRefusedBy("uk_users_codeforces_handle_lower", User.builder().codeforcesHandle(taken));
        assertRefusedBy("uk_users_leetcode_handle_lower", User.builder().leetcodeHandle(taken));
    }

    private void assertRefusedBy(String index, User.UserBuilder member) {
        User twin = member.name("Case Twin").email("case-twin@dau.ac.in").build();
        try {
            DataIntegrityViolationException refused = assertThrows(
                    DataIntegrityViolationException.class, () -> userRepository.saveAndFlush(twin));
            assertTrue(refused.getMessage().contains(index), refused.getMessage());
        } finally {
            jdbc.update("DELETE FROM users WHERE email = 'case-twin@dau.ac.in'");
        }
    }

    private void linkThroughProfile(String handle) {
        linkThroughProfile(handle, null);
    }

    private void linkThroughProfile(String codeforces, String leetcode) {
        userService.updateProfile(memberId, new UserProfileUpdateRequest(
                "Handle Sync", null, codeforces, leetcode, null, null, null, null, null, null, null, null));
    }

    /** The new account's solves have been read to the end. */
    private boolean synced() {
        return Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT cf_synced_at IS NOT NULL AND codeforces_handle = ? FROM users WHERE id = ?",
                Boolean.class, NEW, memberId));
    }

    private List<String> solvedProblems() {
        return jdbc.queryForList("""
                SELECT p.problem_key FROM cf_solves s JOIN cf_problems p ON p.id = s.problem_id
                WHERE s.user_id = ? ORDER BY 1
                """, String.class, memberId);
    }

    private static void await(BooleanSupplier condition) {
        long deadline = System.nanoTime() + 5_000_000_000L;
        while (!condition.getAsBoolean() && System.nanoTime() < deadline) {
            try {
                Thread.sleep(10);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return;
            }
        }
        assertTrue(condition.getAsBoolean(), "timed out waiting for the refresh");
    }

    private static CfSubmission solve(int contestId, long id) {
        CfProblem problem = new CfProblem();
        problem.setContestId(contestId);
        problem.setIndex("A");
        problem.setName("Problem " + contestId);
        CfAuthor author = new CfAuthor();
        author.setParticipantType("PRACTICE");
        CfSubmission sub = new CfSubmission();
        sub.setId(id);
        sub.setContestId(contestId);
        sub.setCreationTimeSeconds(id * 100);
        sub.setProblem(problem);
        sub.setVerdict("OK");
        sub.setAuthor(author);
        return sub;
    }
}
