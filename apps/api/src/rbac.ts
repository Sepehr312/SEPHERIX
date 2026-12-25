export type ConsolePrincipal = { kind: "console"; userId: string };
export type PlatformPrincipal = { kind: "platform"; userId: string };
export type Principal =
  | ConsolePrincipal
  | PlatformPrincipal
  | { kind: "buyer"; buyerId: string };

export type Scope =
  | { kind: "project"; tenantId: string; projectId: string }
  | { kind: "tenant"; tenantId: string }
  | { kind: "platform" };

export type Role = "owner" | "staff" | "platform_admin" | "buyer";
export type Permission =
  | "project:read"
  | "project:owner-read"
  | "staff:assign"
  | "platform:status-read";

// The caller resolves the role and scope from PostgreSQL for the current
// transaction. These values must never be supplied by request data.
export function permits(
  principal: Principal,
  role: Role,
  permission: Permission,
  scope: Scope,
) {
  switch (permission) {
    case "project:read":
      return (
        principal.kind === "console" &&
        scope.kind === "project" &&
        (role === "owner" || role === "staff")
      );
    case "project:owner-read":
    case "staff:assign":
      return (
        principal.kind === "console" &&
        scope.kind === "project" &&
        role === "owner"
      );
    case "platform:status-read":
      return (
        principal.kind === "platform" &&
        scope.kind === "platform" &&
        role === "platform_admin"
      );
    default:
      return false;
  }
}
