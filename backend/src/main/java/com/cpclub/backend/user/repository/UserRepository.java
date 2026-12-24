package com.cpclub.backend.user.repository;

import com.cpclub.backend.leaderboard.dto.LeaderboardEntryProjection;
import com.cpclub.backend.user.entity.ClubRole;
import com.cpclub.backend.user.entity.Role;
import com.cpclub.backend.user.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * JPA repository interface for managing {@link User} database entities.
 * Includes custom queries for paginated rating lookups (leaderboard) and matching handles/names.
 */
@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    /**
     * Finds the member whose normalized email is used as the login principal.
     *
     * @param email unique member email
     * @return matching member when one exists
     */
    Optional<User> findByEmail(String email);

    /**
     * Checks email uniqueness without loading the full entity during registration.
     *
     * @param email candidate email
     * @return whether a member already owns the email
     */
    Boolean existsByEmail(String email);
    /**
     * Counts the members holding one platform role.
     *
     * <p>Read before a demotion or a deletion, to refuse the change that would
     * leave the club with no administrator at all.</p>
     *
     * @param role platform role to count
     * @return number of members holding that role
     */
    long countByRole(Role role);

    /**
     * Checks whether a Codeforces handle is linked to any member.
     *
     * @param codeforcesHandle candidate external-account handle
     * @return whether the handle is already linked
     */
    Boolean existsByCodeforcesHandle(String codeforcesHandle);

    /**
     * Case-insensitive check used by the CF proxy endpoint to verify a handle
     * belongs to a registered member before forwarding it to Codeforces.
     * Codeforces treats handles case-insensitively, so this check must too.
     *
     * @param codeforcesHandle candidate external-account handle
     * @return whether the handle is linked to any registered member
     */
    Boolean existsByCodeforcesHandleIgnoreCase(String codeforcesHandle);

    /**
     * Locates a member by their linked Codeforces handle for synchronization workflows.
     *
     * @param codeforcesHandle external-account handle
     * @return matching member when one exists
     */
    Optional<User> findByCodeforcesHandle(String codeforcesHandle);

    /**
     * Returns members eligible for Codeforces synchronization.
     *
     * @return members that have supplied a Codeforces handle
     */
    List<User> findByCodeforcesHandleIsNotNull();

    /**
     * Members with a linked handle that has never synced: the handle was just
     * linked or changed (both clear the synced-at time) and its refresh has not
     * finished. Handles the platform said do not exist are left out.
     */
    @Query("SELECT u.id FROM User u WHERE "
            + "(u.codeforcesHandle IS NOT NULL AND u.codeforcesHandle <> '' "
            + "AND u.cfSyncedAt IS NULL AND u.cfHandleInvalidAt IS NULL) "
            + "OR (u.leetcodeHandle IS NOT NULL AND u.leetcodeHandle <> '' "
            + "AND u.leetcodeSyncedAt IS NULL AND u.leetcodeHandleInvalidAt IS NULL) "
            + "ORDER BY u.id")
    List<Long> findIdsAwaitingFirstSync();

    /** Returns the registered builders of this website for the public credits section. */
    List<User> findByIsPlatformCreatorTrueOrderByNameAsc();

    /**
     * Returns members eligible for LeetCode synchronization.
     *
     * <p>The bulk sync iterates this rather than {@code findAll()}: most members
     * never link a LeetCode account, and each one that has costs a rate-limited
     * HTTP round trip.</p>
     *
     * @return members that have supplied a LeetCode handle
     */
    List<User> findByLeetcodeHandleIsNotNull();

    /** Members opted in to 24-hour event reminders (D29). */
    List<User> findByNotifyEventsTrue();

    /** Members opted in to the daily contest digest (D29). */
    List<User> findByNotifyContestsTrue();

    /**
     * Checks whether a LeetCode handle is linked to any member.
     *
     * <p>The column is unique, so without this check a duplicate handle would
     * surface as a constraint violation at flush time rather than a 400.</p>
     *
     * @param leetcodeHandle candidate external-account handle
     * @return whether the handle is already linked
     */
    Boolean existsByLeetcodeHandle(String leetcodeHandle);

    /**
     * Returns members holding any of the given club positions.
     *
     * <p>Backs the leaderboard's role filter. {@code STUDENTS} cannot use this
     * method, because its definition includes members with no role at all and
     * {@code IN} never matches NULL â€” see {@code LeaderboardService}.</p>
     *
     * @param roles positions to match
     * @return members holding one of them
     */
    List<User> findByClubRoleIn(List<ClubRole> roles);

    /**
     * Resolves paginated list of users ordered by rating descending.
     * Non-rated members (null ratings) are pushed to the end of the ranking list.
     *
     * @param pageable requested page and size
     * @return page of members in ranking order
     */
    @Query("SELECT u FROM User u ORDER BY u.rating DESC NULLS LAST, u.id ASC")
    Page<User> findAllByOrderByRatingDescNullsLast(Pageable pageable);

    /**
     * One page of the leaderboard for a given platform and membership slice, with
     * each member's rank already computed by the database.
     *
     * <p>Both variable parts are bound parameters compared against literals inside
     * the SQL rather than interpolated into it. {@code platform} and {@code filter}
     * arrive as enum names, so the set of possible values is closed, but building
     * the statement by concatenation would still make this the one place in the
     * codebase where a repository takes a caller-supplied fragment.</p>
     *
     * <p>The {@code WHERE} clause runs before the window function, so
     * {@code RANK()} numbers the filtered board: viewing the core team shows ranks
     * 1..n within the core team, not their positions in the club overall. That is
     * the intended reading of a filtered leaderboard.</p>
     *
     * <p>{@code STUDENTS} cannot be expressed as an {@code IN} list. Its definition
     * includes members with no position recorded, and {@code IN} never matches
     * NULL â€” every pre-Phase-2 account would vanish from the board.</p>
     *
     * <p>Column aliases are deliberately single lowercase words; see
     * {@link com.cpclub.backend.leaderboard.dto.LeaderboardEntryProjection}.</p>
     *
     * @param platform {@code CODEFORCES} or {@code LEETCODE}
     * @param filter {@code ALL}, {@code CORE}, {@code BATCH_REP} or {@code STUDENTS}
     * @param pageable requested page and size
     * @return one page of ranked members
     */
    @Query(value = """
            SELECT u.id AS id,
                   u.name AS name,
                   CASE WHEN CAST(:platform AS VARCHAR) = 'LEETCODE'
                        THEN u.leetcode_handle ELSE u.codeforces_handle END AS handle,
                   CASE WHEN CAST(:platform AS VARCHAR) = 'LEETCODE'
                        THEN u.leetcode_rating ELSE u.rating END AS rating,
                   u.club_role AS clubrole,
                   u.avatar_url AS avatarurl,
                   COALESCE(u.equipped_banner_id, 'rookie') AS equippedbannerid,
                   COALESCE(u.max_rating, CASE WHEN CAST(:platform AS VARCHAR) = 'LEETCODE' THEN u.leetcode_rating ELSE u.rating END) AS maxrating,
                   u.is_platform_creator AS isplatformcreator,
                   RANK() OVER (
                       ORDER BY CASE WHEN CAST(:platform AS VARCHAR) = 'LEETCODE'
                                     THEN u.leetcode_rating ELSE u.rating END DESC NULLS LAST
                   ) AS placement
            FROM users u
            WHERE CAST(:filter AS VARCHAR) = 'ALL'
               OR (CAST(:filter AS VARCHAR) = 'CORE'
                   AND u.club_role IN ('CONVENOR', 'DEPUTY_CONVENOR', 'CORE', 'ASSOCIATE_CORE'))
               OR (CAST(:filter AS VARCHAR) = 'BATCH_REP'
                   AND u.club_role = 'BATCH_REPRESENTATIVE')
               OR (CAST(:filter AS VARCHAR) = 'STUDENTS'
                   AND (u.club_role = 'STUDENT' OR u.club_role IS NULL))
            ORDER BY CASE WHEN CAST(:platform AS VARCHAR) = 'LEETCODE'
                          THEN u.leetcode_rating ELSE u.rating END DESC NULLS LAST,
                     u.id ASC
            """,
            countQuery = """
            SELECT count(*)
            FROM users u
            WHERE CAST(:filter AS VARCHAR) = 'ALL'
               OR (CAST(:filter AS VARCHAR) = 'CORE'
                   AND u.club_role IN ('CONVENOR', 'DEPUTY_CONVENOR', 'CORE', 'ASSOCIATE_CORE'))
               OR (CAST(:filter AS VARCHAR) = 'BATCH_REP'
                   AND u.club_role = 'BATCH_REPRESENTATIVE')
               OR (CAST(:filter AS VARCHAR) = 'STUDENTS'
                   AND (u.club_role = 'STUDENT' OR u.club_role IS NULL))
            """,
            nativeQuery = true)
    Page<LeaderboardEntryProjection> findFilteredLeaderboardPage(
            @Param("platform") String platform,
            @Param("filter") String filter,
            Pageable pageable);

    /**
     * Case-insensitive keyword search matching user names or Codeforces handles.
     *
     * @param query optional name or Codeforces-handle fragment
     * @param pageable requested page and sort order
     * @return page of matching members
     */
    /**
     * Finds members for the attendance panel, by the things an admin can actually
     * read off a student card or a message.
     *
     * <p>Matches, in one pass: the student ID that starts a DAU address, so
     * 202401226 finds 202401226@dau.ac.in; the whole email address; part of a
     * name; or an exact Codeforces handle. The database id is deliberately not
     * searchable -- nobody knows their own.</p>
     *
     * @param query student ID, email address, name fragment or Codeforces handle
     * @param pageable caps how many matches come back
     * @return matching members, ordered by name
     */
    @Query("SELECT u FROM User u WHERE " +
           "LOWER(u.email) LIKE LOWER(CONCAT(:query, '@%')) " +
           "OR LOWER(u.email) = LOWER(:query) " +
           "OR LOWER(u.name) LIKE LOWER(CONCAT('%', :query, '%')) " +
           "OR LOWER(u.codeforcesHandle) = LOWER(:query) " +
           "ORDER BY u.name ASC")
    List<User> searchForAttendance(@Param("query") String query, Pageable pageable);

    @Query("SELECT u FROM User u WHERE " +
           "(:query IS NULL OR LOWER(u.name) LIKE LOWER(CONCAT('%', :query, '%')) OR LOWER(u.codeforcesHandle) LIKE LOWER(CONCAT('%', :query, '%')))")
    Page<User> searchUsers(@Param("query") String query, Pageable pageable);

    /** Case-insensitive twin of {@link #existsByLeetcodeHandle}; LeetCode usernames are not case-sensitive. */
    Boolean existsByLeetcodeHandleIgnoreCase(String leetcodeHandle);

    /** Ends every session the member has, by outdating the version their tokens carry. */
    @Modifying
    @Transactional
    @Query(value = "UPDATE users SET token_version = token_version + 1 WHERE email = :email", nativeQuery = true)
    int revokeSessions(@Param("email") String email);

    // ── Sync writes ──────────────────────────────────────────────────────────
    //
    // The syncs load every member at the start of a run and reach each one up to
    // several minutes later. Saving that loaded entity wrote back every column as
    // it was at load time, so a member who edited their profile meanwhile lost the
    // edit -- and one who changed a handle had the old handle written back. These
    // touch only the columns a sync owns, and only while the handle the data was
    // fetched for is still the member's handle.

    /** Locks the member's row until the transaction ends. Empty when no handle is linked. See {@code HandleGuard}. */
    @Query(value = "SELECT codeforces_handle FROM users WHERE id = :id FOR UPDATE", nativeQuery = true)
    Optional<String> lockCodeforcesHandle(@Param("id") Long id);

    /** As {@link #lockCodeforcesHandle}, for LeetCode. */
    @Query(value = "SELECT leetcode_handle FROM users WHERE id = :id FOR UPDATE", nativeQuery = true)
    Optional<String> lockLeetcodeHandle(@Param("id") Long id);

    @Modifying
    @Transactional
    @Query("UPDATE User u SET u.rating = :rating, u.maxRating = :maxRating, u.cfHandleInvalidAt = NULL "
            + "WHERE u.id = :id AND u.codeforcesHandle = :handle")
    int updateCodeforcesRating(@Param("id") Long id, @Param("handle") String handle,
                               @Param("rating") Integer rating, @Param("maxRating") Integer maxRating);

    @Modifying
    @Transactional
    @Query("UPDATE User u SET u.cfLastSubmissionId = :cursor, u.cfSyncedAt = :syncedAt "
            + "WHERE u.id = :id AND u.codeforcesHandle = :handle")
    int updateCodeforcesSubmissionCursor(@Param("id") Long id, @Param("handle") String handle,
                                         @Param("cursor") Long cursor, @Param("syncedAt") LocalDateTime syncedAt);

    @Modifying
    @Transactional
    @Query("UPDATE User u SET u.leetcodeRating = :rating, u.leetcodeTotalSolved = :total, "
            + "u.leetcodeEasySolved = :easy, u.leetcodeMediumSolved = :medium, u.leetcodeHardSolved = :hard, "
            + "u.leetcodeSyncedAt = :syncedAt, u.leetcodeHandleInvalidAt = NULL "
            + "WHERE u.id = :id AND u.leetcodeHandle = :handle")
    int updateLeetcodeStats(@Param("id") Long id, @Param("handle") String handle,
                            @Param("rating") Integer rating, @Param("total") Integer total,
                            @Param("easy") Integer easy, @Param("medium") Integer medium,
                            @Param("hard") Integer hard, @Param("syncedAt") LocalDateTime syncedAt);

    /** Codeforces said this handle does not exist. Matched case-insensitively, as Codeforces handles are. */
    @Modifying
    @Transactional
    @Query("UPDATE User u SET u.cfHandleInvalidAt = :at WHERE LOWER(u.codeforcesHandle) = :handleLower")
    int markCodeforcesHandleInvalid(@Param("handleLower") String handleLower, @Param("at") LocalDateTime at);

    /** Codeforces returned these handles, so they exist -- rated or not. */
    @Modifying
    @Transactional
    @Query("UPDATE User u SET u.cfHandleInvalidAt = NULL "
            + "WHERE u.cfHandleInvalidAt IS NOT NULL AND LOWER(u.codeforcesHandle) IN :handlesLower")
    int clearCodeforcesHandleInvalid(@Param("handlesLower") java.util.Collection<String> handlesLower);

    /** LeetCode said this username does not exist. Only while it is still the member's username. */
    @Modifying
    @Transactional
    @Query("UPDATE User u SET u.leetcodeHandleInvalidAt = :at WHERE u.id = :id AND u.leetcodeHandle = :handle")
    int markLeetcodeHandleInvalid(@Param("id") Long id, @Param("handle") String handle, @Param("at") LocalDateTime at);
}
