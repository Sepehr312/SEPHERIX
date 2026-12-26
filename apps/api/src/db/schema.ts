import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type PgTableExtraConfigValue,
} from "drizzle-orm/pg-core";
import { projectTypes } from "../registry/catalog.ts";
import type { ResolvedConfiguration } from "../registry/registry.ts";

const schema = pgSchema("sepherix");
export const accountStatus = schema.enum("account_status", [
  "active",
  "disabled",
]);
export const membershipRole = schema.enum("membership_role", [
  "owner",
  "staff",
]);
export const projectStatus = schema.enum("project_status", ["draft"]);
export const projectType = schema.enum("project_type", projectTypes);

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).defaultNow().notNull();

export const users = schema
  .table("users", {
    id: uuid().primaryKey().defaultRandom(),
    status: accountStatus().notNull().default("active"),
    createdAt: createdAt(),
  })
  .enableRLS();

export const externalIdentities = schema.table(
  "external_identities",
  {
    issuer: text().notNull(),
    subject: text().notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.issuer, table.subject] }),
    index().on(table.userId),
    check(
      "identity_nonempty",
      sql`length(btrim(${table.issuer})) > 0 AND length(${table.subject}) > 0`,
    ),
  ],
);

export const tenants = schema
  .table(
    "tenants",
    {
      id: uuid().primaryKey().defaultRandom(),
      name: text().notNull(),
      status: accountStatus().notNull().default("active"),
      createdAt: createdAt(),
    },
    (table) => [
      check(
        "tenant_name_length",
        sql`char_length(btrim(${table.name})) BETWEEN 1 AND 120`,
      ),
    ],
  )
  .enableRLS();

export const memberships = schema
  .table(
    "tenant_memberships",
    {
      tenantId: uuid("tenant_id")
        .notNull()
        .references(() => tenants.id),
      userId: uuid("user_id")
        .notNull()
        .references(() => users.id),
      role: membershipRole().notNull(),
      staffGrantId: uuid("staff_grant_id"),
      status: accountStatus().notNull().default("active"),
      createdAt: createdAt(),
    },
    (table) => [
      primaryKey({ columns: [table.tenantId, table.userId] }),
      foreignKey({
        name: "tenant_memberships_staff_grant_scope_fk",
        columns: [table.tenantId, table.userId, table.staffGrantId],
        foreignColumns: [
          staffInvitations.tenantId,
          staffInvitations.targetUserId,
          staffInvitations.id,
        ],
      }),
      index().on(table.userId),
      uniqueIndex("one_active_owner")
        .on(table.tenantId)
        .where(sql`${table.role} = 'owner' AND ${table.status} = 'active'`),
    ],
  )
  .enableRLS();

export const projects = schema
  .table(
    "projects",
    {
      id: uuid().primaryKey().defaultRandom(),
      tenantId: uuid("tenant_id")
        .notNull()
        .references(() => tenants.id),
      name: text().notNull(),
      status: projectStatus().notNull().default("draft"),
      projectType: projectType("project_type"),
      draftRevision: integer("draft_revision"),
      createdAt: createdAt(),
    },
    (table): PgTableExtraConfigValue[] => [
      unique().on(table.tenantId, table.id),
      unique("projects_tenant_id_id_type_unique").on(
        table.tenantId,
        table.id,
        table.projectType,
      ),
      foreignKey({
        name: "projects_forge_draft_head_fk",
        columns: [
          table.tenantId,
          table.id,
          table.projectType,
          table.draftRevision,
        ],
        foreignColumns: [
          forgeDraftRevisions.tenantId,
          forgeDraftRevisions.projectId,
          forgeDraftRevisions.projectType,
          forgeDraftRevisions.revision,
        ],
      }),
      check(
        "projects_draft_type_pair",
        sql`(${table.projectType} IS NULL AND ${table.draftRevision} IS NULL)
          OR (${table.projectType} IS NOT NULL AND ${table.draftRevision} IS NOT NULL AND ${table.draftRevision} > 0)`,
      ),
      check(
        "project_name_length",
        sql`char_length(btrim(${table.name})) BETWEEN 1 AND 120`,
      ),
    ],
  )
  .enableRLS();

export const forgeDraftRevisions = schema
  .table(
    "forge_draft_revisions",
    {
      tenantId: uuid("tenant_id").notNull(),
      projectId: uuid("project_id").notNull(),
      projectType: projectType("project_type").notNull(),
      revision: integer().notNull(),
      configuration: jsonb().$type<ResolvedConfiguration>().notNull(),
      createdAt: createdAt(),
    },
    (table) => [
      primaryKey({
        columns: [table.tenantId, table.projectId, table.revision],
      }),
      unique("forge_draft_revisions_typed_revision_unique").on(
        table.tenantId,
        table.projectId,
        table.projectType,
        table.revision,
      ),
      foreignKey({
        name: "forge_draft_revisions_project_type_fk",
        columns: [table.tenantId, table.projectId, table.projectType],
        foreignColumns: [projects.tenantId, projects.id, projects.projectType],
      }),
      check("forge_draft_revision_positive", sql`${table.revision} > 0`),
      check(
        "forge_draft_configuration_contract",
        sql`
        (jsonb_typeof(${table.configuration}) = 'object'
          AND ${table.configuration} ->> 'projectType' = ${table.projectType}::text
          AND jsonb_typeof(${table.configuration} -> 'configSchemaVersion') = 'number'
          AND jsonb_typeof(${table.configuration} -> 'settingsSchemaVersions') = 'object'
          AND jsonb_typeof(${table.configuration} -> 'settings') = 'object') IS TRUE`,
      ),
    ],
  )
  .enableRLS();

export const consoleSessions = schema.table(
  "console_sessions",
  {
    digest: text().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => [
    index().on(table.userId),
    index().on(table.expiresAt),
    check("console_session_digest", sql`${table.digest} ~ '^[0-9a-f]{64}$'`),
    check(
      "console_session_times",
      sql`${table.lastSeenAt} >= ${table.createdAt}
    AND ${table.expiresAt} > ${table.lastSeenAt}
    AND (${table.revokedAt} IS NULL OR ${table.revokedAt} >= ${table.createdAt})`,
    ),
  ],
);

// The receipt also records the actor and outcome of the successful bootstrap.
export const tenantBootstraps = schema.table(
  "tenant_bootstraps",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id),
    requestId: uuid("request_id").notNull(),
    tenantName: text("tenant_name").notNull(),
    projectName: text("project_name").notNull(),
    tenantId: uuid("tenant_id").notNull(),
    projectId: uuid("project_id").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    foreignKey({
      columns: [table.tenantId, table.userId],
      foreignColumns: [memberships.tenantId, memberships.userId],
    }),
    foreignKey({
      columns: [table.tenantId, table.projectId],
      foreignColumns: [projects.tenantId, projects.id],
    }),
    index().on(table.tenantId, table.projectId),
  ],
);

export const consoleLoginChallenges = schema.table(
  "console_login_challenges",
  {
    stateDigest: text("state_digest").primaryKey(),
    browserDigest: text("browser_digest").notNull(),
    verifier: text().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index().on(table.expiresAt)],
);

export const consoleSecurityEvent = schema.enum("console_security_event", [
  "session_issued",
  "session_revoked",
  "account_disabled",
]);

export const consoleSecurityEvents = schema.table(
  "console_security_events",
  {
    id: uuid().primaryKey().defaultRandom(),
    event: consoleSecurityEvent().notNull(),
    userId: uuid("user_id").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    index().on(table.userId, table.createdAt),
    index().on(table.createdAt),
  ],
);

export const projectStaffAssignments = schema
  .table(
    "project_staff_assignments",
    {
      tenantId: uuid("tenant_id").notNull(),
      projectId: uuid("project_id").notNull(),
      userId: uuid("user_id").notNull(),
      createdAt: createdAt(),
    },
    (table) => [
      primaryKey({ columns: [table.tenantId, table.projectId, table.userId] }),
      foreignKey({
        columns: [table.tenantId, table.projectId],
        foreignColumns: [projects.tenantId, projects.id],
      }),
      foreignKey({
        columns: [table.tenantId, table.userId],
        foreignColumns: [memberships.tenantId, memberships.userId],
      }).onDelete("cascade"),
      index().on(table.tenantId, table.userId),
    ],
  )
  .enableRLS();

export const platformRoleGrants = schema
  .table(
    "platform_role_grants",
    {
      userId: uuid("user_id")
        .notNull()
        .references(() => users.id),
      role: text().notNull(),
      status: accountStatus().notNull().default("active"),
      reference: uuid().notNull(),
      createdAt: createdAt(),
    },
    (table) => [
      primaryKey({ columns: [table.userId, table.role] }),
      check("platform_role_known", sql`${table.role} = 'platform_admin'`),
    ],
  )
  .enableRLS();

export const rbacAuditEvents = schema
  .table(
    "rbac_audit_events",
    {
      id: uuid().primaryKey().defaultRandom(),
      actorId: uuid("actor_id").notNull(),
      targetUserId: uuid("target_user_id").notNull(),
      tenantId: uuid("tenant_id"),
      projectId: uuid("project_id"),
      action: text().notNull(),
      correlationId: uuid("correlation_id").notNull(),
      createdAt: createdAt(),
    },
    (table) => [index().on(table.tenantId, table.createdAt)],
  )
  .enableRLS();

export const staffInvitations = schema
  .table(
    "staff_invitations",
    {
      id: uuid().primaryKey().defaultRandom(),
      tenantId: uuid("tenant_id")
        .notNull()
        .references(() => tenants.id),
      targetUserId: uuid("target_user_id")
        .notNull()
        .references(() => users.id),
      invitedBy: uuid("invited_by")
        .notNull()
        .references(() => users.id),
      digest: text().notNull().unique(),
      createdAt: createdAt(),
      expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
      acceptedAt: timestamp("accepted_at", { withTimezone: true }),
      revokedAt: timestamp("revoked_at", { withTimezone: true }),
    },
    (table) => [
      unique("staff_invitations_grant_scope_unique").on(
        table.tenantId,
        table.targetUserId,
        table.id,
      ),
      index().on(table.tenantId, table.targetUserId),
      check("staff_invitation_digest", sql`${table.digest} ~ '^[0-9a-f]{64}$'`),
      check(
        "staff_invitation_target",
        sql`${table.targetUserId} <> ${table.invitedBy}`,
      ),
      check(
        "staff_invitation_state",
        sql`${table.expiresAt} > ${table.createdAt}
        AND num_nonnulls(${table.acceptedAt}, ${table.revokedAt}) <= 1`,
      ),
    ],
  )
  .enableRLS();
