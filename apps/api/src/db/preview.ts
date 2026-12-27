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
      modelVersion: 1 | 2 | 3,
      digest: string,
      idleSeconds: number,
    ) {
      const {
        rows: [result],
      } = await pool.query<{
        sessionValid: boolean;
        scopeValid: boolean;
        expiresAt: Date | null;
      }>(
        `SELECT session_valid AS "sessionValid", scope_valid AS "scopeValid",
           expires_at AS "expiresAt"
           FROM sepherix.issue_preview_grant($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          session.sessionDigest,
          idleSeconds,
          session.userId,
          digest,
          scope.tenantId,
          scope.projectId,
          revision,
          modelVersion,
        ],
      );
      return result;
    },

    async read(session: Session, digest: string, idleSeconds: number) {
      const { rows } = await pool.query<Grant>(
        `SELECT tenant_id AS "tenantId", project_id AS "projectId", revision,
          model_version AS "modelVersion", fixture_version AS "fixtureVersion",
          expires_at AS "expiresAt", expired
          FROM sepherix.read_preview_grant($1, $2, $3, $4)`,
        [digest, session.sessionDigest, session.userId, idleSeconds],
      );
      return rows[0];
    },

    async cleanup() {
      await pool.query("SELECT sepherix.cleanup_preview_grants()");
    },
  };
}
