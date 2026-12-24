-- Codeforces and LeetCode handles are case-insensitive, but the unique constraints
-- on them are not. The service checks for a taken handle before saving, so two
-- members linking 'Tourist' and 'tourist' at the same moment could both succeed.
-- These indexes let the database refuse the second one.
CREATE UNIQUE INDEX IF NOT EXISTS uk_users_codeforces_handle_lower ON users (LOWER(codeforces_handle));
CREATE UNIQUE INDEX IF NOT EXISTS uk_users_leetcode_handle_lower ON users (LOWER(leetcode_handle));
