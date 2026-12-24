package com.cpclub.backend.user.service;

import com.cpclub.backend.common.model.Platform;
import com.cpclub.backend.user.entity.User;
import com.cpclub.backend.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Optional;

/**
 * Stores data fetched for a member's handle only while the member still has it.
 *
 * <p>A sync loads the member once and may run for minutes. Solves, attempts and
 * contests are stored by member id, so a sync still running when the member
 * switched accounts wrote the old account's history into the new one, where
 * nothing ever removed it.</p>
 *
 * <p>The member's row is locked, not just read: a handle change takes the same
 * lock before it deletes the old account's data. Either the writes commit first
 * and are then deleted, or the change commits first and the writes are skipped.</p>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class HandleGuard {

    private final UserRepository userRepository;
    private final TransactionTemplate transaction;

    /**
     * Runs {@code writes} in one transaction, unless the member's handle on
     * {@code platform} is no longer the one {@code user} was loaded with.
     *
     * @return false when the handle has changed and nothing was written
     */
    public boolean writeIfCurrent(User user, Platform platform, Runnable writes) {
        return Boolean.TRUE.equals(transaction.execute(status -> {
            String fetchedFor = platform == Platform.CODEFORCES ? user.getCodeforcesHandle() : user.getLeetcodeHandle();
            Optional<String> current = platform == Platform.CODEFORCES
                    ? userRepository.lockCodeforcesHandle(user.getId())
                    : userRepository.lockLeetcodeHandle(user.getId());
            // Neither platform's handles are case-sensitive.
            if (current.isEmpty() || !current.get().equalsIgnoreCase(fetchedFor)) {
                log.info("Member {} no longer has the {} handle '{}'; discarding what was fetched for it",
                        user.getId(), platform, fetchedFor);
                return false;
            }
            writes.run();
            return true;
        }));
    }
}
