package com.cpclub.backend.codeforces.service;

import com.cpclub.backend.codeforces.client.CodeforcesApiClient;
import com.cpclub.backend.codeforces.dto.CfSubmission;
import com.cpclub.backend.common.model.Platform;
import com.cpclub.backend.stats.service.ContestHistorySyncService;
import com.cpclub.backend.sync.entity.SyncJob;
import com.cpclub.backend.sync.event.SyncTriggerEvent;
import com.cpclub.backend.sync.service.SyncRunRecorder;
import com.cpclub.backend.user.entity.User;
import com.cpclub.backend.user.repository.UserRepository;
import com.cpclub.backend.user.service.HandleGuard;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.function.BinaryOperator;

@Service
@RequiredArgsConstructor
@Slf4j
public class CodeforcesSubmissionSyncService {

    private final CodeforcesApiClient codeforcesApiClient;
    private final NamedParameterJdbcTemplate jdbc;
    private final HandleGuard handleGuard;
    private final ContestHistorySyncService contestHistorySyncService;
    private final UserRepository userRepository;
    private final SyncRunRecorder syncRunRecorder;

    /**
     * Not transactional: a first sync pages through up to a hundred rate-limited
     * requests, and a transaction around it held one of three pooled connections
     * for the whole backfill. Each write commits on its own, and the run stops when
     * the member changes their handle while it is under way.
     */
    public void syncMember(User user) {
        if (user.getCodeforcesHandle() == null || user.getCodeforcesHandle().isBlank()) {
            return;
        }
        
        long highestIdSeen = -1;
        boolean isBackfill = user.getCfLastSubmissionId() == null;
        int count = isBackfill ? 500 : 100;
        int from = 1;
        long cursor = isBackfill ? -1 : user.getCfLastSubmissionId();
        
        Set<Integer> unratedContestIds = new HashSet<>();
        boolean continuePaging = true;
        
        while (continuePaging && from < 50000) { // A backstop: 100 pages of 500 on a first sync
            List<CfSubmission> submissions = codeforcesApiClient.userStatus(user.getCodeforcesHandle(), from, count);
            if (submissions == null || submissions.isEmpty()) {
                break;
            }
            
            List<CfSubmission> accepted = new ArrayList<>();
            List<CfSubmission> failed = new ArrayList<>();
            for (CfSubmission sub : submissions) {
                if (sub.getId() <= cursor) {
                    continuePaging = false;
                    break;
                }
                
                if (sub.getId() > highestIdSeen) {
                    highestIdSeen = sub.getId();
                }
                
                String verdict = sub.getVerdict();
                String pt = sub.getAuthor() != null ? sub.getAuthor().getParticipantType() : "";
                
                if ("CONTESTANT".equals(pt) || "OUT_OF_COMPETITION".equals(pt)) {
                    if (sub.getContestId() != null && sub.getContestId() < 100000) {
                        unratedContestIds.add(sub.getContestId());
                    }
                }
                
                if ("OK".equals(verdict)) {
                    accepted.add(sub);
                } else if (isFailedAttempt(verdict)) {
                    failed.add(sub);
                }
            }
            if (!savePage(user, accepted, failed)) return;
            
            if (!continuePaging) break;
            from += count;
        }
        
        if (!unratedContestIds.isEmpty()) {
            contestHistorySyncService.syncCodeforcesUnrated(user, unratedContestIds);
        }
        
        if (highestIdSeen != -1) {
            user.setCfLastSubmissionId(Math.max(highestIdSeen, cursor));
        }
        user.setCfSyncedAt(LocalDateTime.now(ZoneOffset.UTC));
        // Only the sync columns: save(user) would write back a profile as it was
        // when this run loaded it, minutes ago.
        userRepository.updateCodeforcesSubmissionCursor(
                user.getId(), user.getCodeforcesHandle(), user.getCfLastSubmissionId(), user.getCfSyncedAt());
    }

    public void syncAll() {
        SyncRunRecorder.RunHandle run = syncRunRecorder.start(SyncJob.CF_SUBMISSIONS);
        int ok = 0;
        int failed = 0;
        String errorSample = null;

        List<User> users = userRepository.findByCodeforcesHandleIsNotNull();
        for (User user : users) {
            if (user.getCodeforcesHandle() == null || user.getCodeforcesHandle().isBlank()) {
                continue;
            }
            try {
                syncMember(user);
                ok++;
            } catch (Exception e) {
                log.error("Failed to sync CF submissions for user {}: {}", user.getCodeforcesHandle(), e.getMessage());
                failed++;
                if (errorSample == null) {
                    errorSample = user.getCodeforcesHandle() + ": " + e.getMessage();
                }
            }
        }
        run.complete(ok, failed, errorSample);
    }

    @EventListener(condition = "#event.job.name() == 'CF_SUBMISSIONS'")
    public void handleManualTrigger(SyncTriggerEvent event) {
        syncAll();
    }
    
    /** New problems are added; a stored problem only gains a rating it lacked. */
    private static final String UPSERT_PROBLEM = """
            INSERT INTO cf_problems (problem_key, contest_id, problemset_name, problem_index, name, rating, solved_count)
            VALUES (:key, :contestId, :problemsetName, :problemIndex, :name, :rating, 0)
            ON CONFLICT (problem_key) DO UPDATE SET rating = EXCLUDED.rating
            WHERE cf_problems.rating IS NULL AND EXCLUDED.rating IS NOT NULL
            """;

    /** A new solve is added; a stored one is replaced only by an earlier accepted submission. */
    private static final String UPSERT_SOLVE = """
            INSERT INTO cf_solves (user_id, problem_id, first_ac_at, first_ac_submission_id, participant_type)
            VALUES (:userId, :problemId, :firstAcAt, :submissionId, :participantType)
            ON CONFLICT (user_id, problem_id) DO UPDATE SET
                first_ac_at = EXCLUDED.first_ac_at,
                first_ac_submission_id = EXCLUDED.first_ac_submission_id,
                participant_type = EXCLUDED.participant_type
            WHERE EXCLUDED.first_ac_at < cf_solves.first_ac_at
            """;

    /** The latest failed submission per problem; an older one never replaces it. */
    private static final String UPSERT_ATTEMPT = """
            INSERT INTO cf_attempts (user_id, problem_id, last_attempt_at, last_submission_id, last_verdict)
            VALUES (:userId, :problemId, :attemptAt, :submissionId, :verdict)
            ON CONFLICT (user_id, problem_id) DO UPDATE SET
                last_attempt_at = EXCLUDED.last_attempt_at,
                last_submission_id = EXCLUDED.last_submission_id,
                last_verdict = EXCLUDED.last_verdict
            WHERE EXCLUDED.last_attempt_at > cf_attempts.last_attempt_at
            """;

    /**
     * Verdicts that are not a real try at the problem: it did not compile, was
     * never judged, or the judge itself failed.
     */
    private static final Set<String> NOT_AN_ATTEMPT = Set.of(
            "COMPILATION_ERROR", "SKIPPED", "TESTING", "REJECTED", "FAILED");

    /**
     * Records one page of submissions in one transaction: the problems on it, the
     * member's solves (each problem's earliest accepted submission) and failed
     * attempts (each problem's latest failed submission), with batched upserts.
     * This used to take two to four round trips to the database per accepted
     * submission, each committed on its own, so a new member's first sync --
     * often a thousand or more solves -- took minutes.
     *
     * @return false when the member's handle has changed since this run loaded it
     */
    private boolean savePage(User user, List<CfSubmission> accepted, List<CfSubmission> failed) {
        // Codeforces lists newest first; on a tie the first seen is kept.
        Map<String, CfSubmission> earliestAccepted = byProblem(accepted,
                (kept, other) -> other.getCreationTimeSeconds() < kept.getCreationTimeSeconds() ? other : kept);
        Map<String, CfSubmission> latestFailed = byProblem(failed,
                (kept, other) -> other.getCreationTimeSeconds() > kept.getCreationTimeSeconds() ? other : kept);
        if (earliestAccepted.isEmpty() && latestFailed.isEmpty()) return true;

        // Sorted: an upsert locks a stored problem's row even when it changes nothing,
        // so two syncs sharing problems must take those locks in the same order or
        // they can deadlock.
        Map<String, CfSubmission> problemsOnPage = new TreeMap<>(earliestAccepted);
        latestFailed.forEach(problemsOnPage::putIfAbsent);

        return handleGuard.writeIfCurrent(user, Platform.CODEFORCES, () -> {
            List<MapSqlParameterSource> problems = new ArrayList<>();
            problemsOnPage.forEach((key, sub) -> problems.add(new MapSqlParameterSource()
                    .addValue("key", key)
                    .addValue("contestId", sub.getProblem().getContestId())
                    .addValue("problemsetName", truncate(sub.getProblem().getProblemsetName(), 50))
                    .addValue("problemIndex", truncate(sub.getProblem().getIndex(), 10))
                    .addValue("name", truncate(sub.getProblem().getName() != null ? sub.getProblem().getName() : key, 255))
                    .addValue("rating", sub.getProblem().getRating())));
            jdbc.batchUpdate(UPSERT_PROBLEM, problems.toArray(new MapSqlParameterSource[0]));

            Map<String, Long> problemIds = new HashMap<>();
            jdbc.query("SELECT id, problem_key FROM cf_problems WHERE problem_key IN (:keys)",
                    new MapSqlParameterSource("keys", problemsOnPage.keySet()),
                    rs -> { problemIds.put(rs.getString("problem_key"), rs.getLong("id")); });

            if (!earliestAccepted.isEmpty()) {
                List<MapSqlParameterSource> solves = new ArrayList<>();
                earliestAccepted.forEach((key, sub) -> solves.add(new MapSqlParameterSource()
                        .addValue("userId", user.getId())
                        .addValue("problemId", problemIds.get(key))
                        .addValue("firstAcAt", utc(sub))
                        .addValue("submissionId", sub.getId())
                        .addValue("participantType",
                                sub.getAuthor() != null ? sub.getAuthor().getParticipantType() : "")));
                jdbc.batchUpdate(UPSERT_SOLVE, solves.toArray(new MapSqlParameterSource[0]));
            }

            if (!latestFailed.isEmpty()) {
                List<MapSqlParameterSource> attempts = new ArrayList<>();
                latestFailed.forEach((key, sub) -> attempts.add(new MapSqlParameterSource()
                        .addValue("userId", user.getId())
                        .addValue("problemId", problemIds.get(key))
                        .addValue("attemptAt", utc(sub))
                        .addValue("submissionId", sub.getId())
                        .addValue("verdict", truncate(sub.getVerdict(), 40))));
                jdbc.batchUpdate(UPSERT_ATTEMPT, attempts.toArray(new MapSqlParameterSource[0]));
            }
        });
    }

    /** One submission per problem key, chosen by {@code keep}; submissions with no usable key are dropped. */
    private static Map<String, CfSubmission> byProblem(List<CfSubmission> subs, BinaryOperator<CfSubmission> keep) {
        Map<String, CfSubmission> byKey = new LinkedHashMap<>();
        for (CfSubmission sub : subs) {
            String key = problemKey(sub);
            if (key != null) byKey.merge(key, sub, keep);
        }
        return byKey;
    }

    static boolean isFailedAttempt(String verdict) {
        return verdict != null && !"OK".equals(verdict) && !NOT_AN_ATTEMPT.contains(verdict);
    }

    private static LocalDateTime utc(CfSubmission sub) {
        return LocalDateTime.ofInstant(Instant.ofEpochSecond(sub.getCreationTimeSeconds()), ZoneOffset.UTC);
    }

    /** "contestId/index", or "problemsetName/index" for problems outside a contest. Null when unusable. */
    private static String problemKey(CfSubmission sub) {
        if (sub.getProblem() == null || sub.getProblem().getIndex() == null) return null;
        return sub.getProblem().getContestId() != null
                ? sub.getProblem().getContestId() + "/" + sub.getProblem().getIndex()
                : sub.getProblem().getProblemsetName() + "/" + sub.getProblem().getIndex();
    }

    private static String truncate(String value, int max) {
        return value == null || value.length() <= max ? value : value.substring(0, max);
    }
}
