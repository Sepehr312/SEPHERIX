import type { Pool } from "pg";

type Scope = { tenantId: string; projectId: string };
type Session = { userId: string; sessionDigest: string };
type Grant = Scope & {
  revision: number;
  modelVersion: number;
  fixtureVersion: number;
  expiresAt: Date;
  expired: boolean;
};

export function createPreviewStorage(pool: Pool) {
  return {
    async readSession(sessionDigest: string, idleSeconds: number) {
      const { rows } = await pool.query<{ userId: string }>(
        'SELECT user_id AS "userId" FROM sepherix.read_preview_session($1, $2)',
        [sessionDigest, idleSeconds],
      );
      return rows[0] && { ...rows[0], sessionDigest };
    },

    async issue(
      session: Session,
      scope: Scope,
      revision: number,
      digest: string,
      idleSeconds: number,
    ) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(
          "SELECT pg_advisory_xact_lock(260210, hashtext($1))",
          [session.sessionDigest],
        );
        await client.query(
          "SELECT pg_advisory_xact_lock(260211, hashtext($1))",
          [scope.projectId],
        );
        const {
          rows: [result],
        } = await client.query<{
          sessionValid: boolean;
          expiresAt: Date | null;
        }>(
          `WITH instant AS (SELECT clock_timestamp() AS t),
          actor AS (
            SELECT valid_until FROM instant, sepherix.read_preview_session($1, $2)
            WHERE user_id = $3 AND valid_until > t
          ), issued AS (
            INSERT INTO sepherix.preview_grants
              (digest, session_digest, user_id, tenant_id, project_id, revision,
               model_version, fixture_version, issued_at, expires_at)
            SELECT $4, $1, $3, $5, $6, $7, 1, 1, t,
                   least(t + interval '5 minutes', valid_until)
            FROM instant, actor
            WHERE (SELECT count(*) FROM sepherix.preview_grants
              WHERE session_digest = $1 AND issued_at > t - interval '1 minute') < 10
              AND (SELECT count(*) FROM sepherix.preview_grants
              WHERE project_id = $6 AND issued_at > t - interval '1 minute') < 30
              AND (SELECT count(*) FROM sepherix.preview_grants
              WHERE project_id = $6 AND expires_at > t) < 20
              AND (SELECT count(*) FROM sepherix.preview_grants
              WHERE project_id = $6 AND session_digest = $1 AND expires_at > t) < 5
            RETURNING expires_at
          )
          SELECT EXISTS (SELECT FROM actor) AS "sessionValid",
            (SELECT expires_at FROM issued) AS "expiresAt"`,
          [
            session.sessionDigest,
            idleSeconds,
            session.userId,
            digest,
            scope.tenantId,
            scope.projectId,
            revision,
          ],
        );
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },

    async read(session: Session, digest: string) {
      const { rows } = await pool.query<Grant>(
        `SELECT tenant_id AS "tenantId", project_id AS "projectId", revision,
          model_version AS "modelVersion", fixture_version AS "fixtureVersion",
          expires_at AS "expiresAt", expires_at <= clock_timestamp() AS expired
          FROM sepherix.preview_grants
          WHERE digest = $1 AND session_digest = $2 AND user_id = $3`,
        [digest, session.sessionDigest, session.userId],
      );
      return rows[0];
    },

    async cleanup() {
      await pool.query("SELECT sepherix.cleanup_preview_grants()");
    },
  };
}
