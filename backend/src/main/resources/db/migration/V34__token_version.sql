-- Lets a member end every session they have. Each site token carries the version it
-- was issued under and is refused once the member's version has moved on, so raising
-- this number signs out all devices. Tokens issued before this column existed carry
-- no version and count as 0, so nobody is signed out by the change itself.
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;
