import type { Pool } from "pg";

export function createConsoleAuthStore(pool: Pool) {
  return {
    async createChallenge(state: string, browser: string, verifier: string) {
      await pool.query(
        "DELETE FROM sepherix.console_login_challenges WHERE expires_at <= now()",
      );
      await pool.query(
        `INSERT INTO sepherix.console_login_challenges (state_digest, browser_digest, verifier, expires_at)
         VALUES ($1, $2, $3, now() + interval '5 minutes')`,
        [state, browser, verifier],
      );
    },
    async consumeChallenge(state: string, browser: string) {
      const { rows } = await pool.query<{ verifier: string }>(
        `DELETE FROM sepherix.console_login_challenges
         WHERE state_digest = $1 AND browser_digest = $2 AND expires_at > clock_timestamp()
         RETURNING verifier`,
        [state, browser],
      );
      return rows[0]?.verifier;
    },
    async issue(
      identity: { issuer: string; subject: string },
      digest: string,
      previousDigest: string | null,
      seconds: number,
    ) {
      const { rows } = await pool.query<{ id: string | null }>(
        "SELECT sepherix.issue_console_session($1, $2, $3, $4, $5) AS id",
        [identity.issuer, identity.subject, digest, previousDigest, seconds],
      );
      return rows[0]?.id;
    },
    async touch(digest: string, idleSeconds: number) {
      const { rows } = await pool.query<{ id: string | null }>(
        "SELECT sepherix.touch_console_session($1, $2) AS id",
        [digest, idleSeconds],
      );
      return rows[0]?.id;
    },
    async revoke(digest: string) {
      await pool.query("SELECT sepherix.revoke_console_session($1)", [digest]);
    },
  };
}

export type ConsoleAuthStore = ReturnType<typeof createConsoleAuthStore>;
