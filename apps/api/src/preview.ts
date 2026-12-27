import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AuthConfig } from "./auth-config.ts";
import { maxDraftRevision, type createForgeStorage } from "./db/forge.ts";
import type { createPreviewStorage } from "./db/preview.ts";
import { TenantAccessError, type createTenancy } from "./db/tenancy.ts";
import {
  registry,
  RegistryError,
  type ResolvedConfiguration,
} from "./registry/registry.ts";

import {
  effectiveNavigation,
  finalHomePresetVersion,
  physicalHomePreset,
  previewRoutes,
  routesForPhysicalHome,
  type ThemeV3Snapshot,
} from "./registry/theme-v3.ts";

function compatibleModels(schemaVersion: number): readonly (1 | 2 | 3)[] {
  switch (schemaVersion) {
    case 1:
      return [2, 1];
    case 2:
      return [2];
    case 3:
      return [3];
    default:
      return [];
  }
}

const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");

const fixtures = {
  physical: {
    name: "دفتر نمونه",
    domain: { stock: 8, shippingMethod: "sample-shipping" },
  },
  digital: {
    name: "راهنمای نمونه",
    domain: { format: "PDF", deliveryAsset: "sample-delivery" },
  },
  services: {
    name: "مشاوره نمونه",
    domain: { durationMinutes: 30, capacity: 2, slots: ["09:00", "11:00"] },
  },
};

function validateSnapshot(
  configuration: ResolvedConfiguration,
  projectType: ResolvedConfiguration["projectType"],
  releaseRegistry: Pick<typeof registry, "resolve">,
) {
  const { templateRef, moduleRefs, themeRef, rendererRef, settings } =
    configuration;
  const storedThemeV3 =
    configuration.settingsSchemaVersions.theme === 3
      ? (settings.theme as ThemeV3Snapshot)
      : undefined;
  const editableSettings = storedThemeV3
    ? {
        ...settings,
        theme: {
          sourcePreset: storedThemeV3.sourcePreset,
          globalOverrides: storedThemeV3.globalOverrides,
          components: storedThemeV3.components,
          navigation: storedThemeV3.navigation,
        },
      }
    : settings;
  const resolved = releaseRegistry.resolve(
    {
      templateRef,
      moduleRefs,
      themeRef,
      rendererRef,
      settings: editableSettings,
    },
    { purpose: "preview", storedProjectType: projectType, storedThemeV3 },
  );
  if (!isDeepStrictEqual(configuration, resolved))
    throw new RegistryError("INCOMPATIBLE_VERSION", "/");
}

function model(configuration: ResolvedConfiguration, modelVersion: 1 | 2 | 3) {
  const { projectType, rendererRef, settings } = configuration;
  const { displayName, description } = settings.template;
  const themeV3 =
    modelVersion === 3 ? (settings.theme as ThemeV3Snapshot) : undefined;
  const { appearanceMode, light, dark } = themeV3?.resolved ?? settings.theme;
  const fixture = fixtures[projectType];
  const catalog = {
    categories: [{ id: "sample-category", name: "نمونه‌ها" }],
    items: [
      {
        id: "sample-item",
        categoryId: "sample-category",
        name: fixture.name,
        asset: "sample-item",
      },
    ],
  };
  const homePreset = themeV3 && physicalHomePreset(themeV3.sourcePreset);
  const finalHome =
    homePreset && themeV3?.sourcePreset.version === finalHomePresetVersion;
  const navigation =
    themeV3 &&
    effectiveNavigation(
      themeV3.navigation,
      finalHome ? routesForPhysicalHome(previewRoutes) : previewRoutes,
    );
  const common = {
    rendererRef,
    storefront: {
      displayName,
      description,
      appearanceMode,
      light,
      dark,
      logoAsset: "sample-logo",
      ...(themeV3 && navigation
        ? {
            themeSchemaVersion: 3,
            glassIntensity: themeV3.resolved.glassIntensity,
            components: themeV3.resolved.components,
            navigation: navigation.items,
            navigationStatus: navigation.status,
            ...(homePreset ? { homePreset } : {}),
            ...(finalHome ? { homePresetEdition: finalHomePresetVersion } : {}),
          }
        : {}),
      ...(modelVersion === 2
        ? {
            themeSchemaVersion: configuration.settingsSchemaVersions.theme,
            glass:
              configuration.settingsSchemaVersions.theme === 2
                ? settings.theme.glass
                : { enabled: false, intensity: 0 },
          }
        : {}),
    },
    catalog,
  };
  switch (projectType) {
    case "physical":
      return {
        ...common,
        projectType,
        domain: {
          ...fixtures.physical.domain,
          shippingFields:
            settings.modules[moduleId(configuration)]?.shippingFields,
        },
      };
    case "digital":
      return {
        ...common,
        projectType,
        domain: {
          ...fixtures.digital.domain,
          deliveryHelpText:
            settings.modules[moduleId(configuration)]?.deliveryHelpText,
        },
      };
    case "services":
      return {
        ...common,
        projectType,
        domain: {
          ...fixtures.services.domain,
          requestFields:
            settings.modules[moduleId(configuration)]?.requestFields,
        },
      };
  }
}

function moduleId(configuration: ResolvedConfiguration) {
  return configuration.moduleRefs[0]?.id ?? "";
}

function fail(
  request: FastifyRequest,
  reply: FastifyReply,
  status: number,
  code: string,
  fieldPath?: string,
) {
  return reply
    .code(status)
    .send({ code, correlationId: request.id, fieldPath });
}

function versions(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length >= 1 &&
    value.length <= 8 &&
    value.every(
      (version: unknown) =>
        typeof version === "number" &&
        Number.isSafeInteger(version) &&
        version > 0,
    ) &&
    new Set(value).size === value.length
  );
}

export function registerPreview(
  app: FastifyInstance,
  config: AuthConfig,
  store: ReturnType<typeof createPreviewStorage>,
  tenancy: ReturnType<typeof createTenancy>,
  forge: ReturnType<typeof createForgeStorage>,
  touch: (
    digest: string,
    idleSeconds: number,
  ) => Promise<string | null | undefined>,
  releaseRegistry: Pick<typeof registry, "resolve"> = registry,
) {
  const cookie = (config.secure ? "__Host-" : "") + "sepherix_console";
  const onRequest = async (_request: FastifyRequest, reply: FastifyReply) => {
    reply.header("Cache-Control", "private, no-store");
  };
  const errorHandler = (
    error: Error & { statusCode?: number },
    request: FastifyRequest,
    reply: FastifyReply,
  ) => {
    if (error instanceof TenantAccessError)
      return fail(request, reply, 404, "PREVIEW_NOT_FOUND");
    if (error instanceof RegistryError)
      return fail(request, reply, 422, error.code);
    if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500)
      return fail(request, reply, error.statusCode, "INVALID_REQUEST");
    request.log.error("Preview request failed");
    return fail(request, reply, 503, "PREVIEW_UNAVAILABLE");
  };

  function credential(
    request: FastifyRequest,
    reply: FastifyReply,
    write: boolean,
  ) {
    const {
      origin,
      "sec-fetch-site": site,
      "x-csrf-token": csrf,
    } = request.headers;
    if (
      (write
        ? origin !== config.origin
        : origin !== undefined && origin !== config.origin) ||
      (site !== undefined && site !== "same-origin" && site !== "none")
    ) {
      fail(request, reply, 403, "ORIGIN_OR_CSRF_REJECTED");
      return;
    }
    const secret = request.cookies[cookie];
    if (!secret || !tokenPattern.test(secret)) {
      fail(request, reply, 401, "SESSION_REQUIRED");
      return;
    }
    if (
      write &&
      (typeof csrf !== "string" ||
        !/^[0-9a-f]{64}$/.test(csrf) ||
        !timingSafeEqual(
          Buffer.from(csrf),
          Buffer.from(digest("console-csrf:" + secret)),
        ))
    ) {
      fail(request, reply, 403, "ORIGIN_OR_CSRF_REJECTED");
      return;
    }
    return digest(secret);
  }

  app.post<{ Params: { projectId: string }; Body: unknown }>(
    "/api/console/projects/:projectId/preview",
    { onRequest, errorHandler, bodyLimit: 1024 },
    async (request, reply) => {
      const sessionDigest = credential(request, reply, true);
      if (!sessionDigest) return;
      const userId = await touch(sessionDigest, config.idleSeconds);
      if (!userId) return fail(request, reply, 401, "SESSION_REQUIRED");
      if (
        request.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() !==
        "application/json"
      )
        return fail(request, reply, 415, "INVALID_REQUEST");
      const { projectId } = request.params;
      const body = request.body;
      if (!uuid.test(projectId))
        return fail(request, reply, 422, "INVALID_REQUEST", "/projectId");
      if (
        !body ||
        typeof body !== "object" ||
        Object.keys(body).length !== 2 ||
        !("revision" in body) ||
        !("supportedModelVersions" in body)
      )
        return fail(request, reply, 422, "INVALID_REQUEST", "/");
      const { revision, supportedModelVersions } = body;
      if (
        typeof revision !== "number" ||
        !Number.isInteger(revision) ||
        revision < 1 ||
        revision > maxDraftRevision
      )
        return fail(request, reply, 422, "INVALID_REQUEST", "/revision");
      if (!versions(supportedModelVersions))
        return fail(
          request,
          reply,
          422,
          "INVALID_REQUEST",
          "/supportedModelVersions",
        );
      const actor = { kind: "console" as const, userId };
      const scope = await tenancy.resolveOwnedProjectScope(userId, projectId);
      const snapshot = await forge.readDraft(actor, scope, revision);
      if (!snapshot) {
        if (!(await forge.readDraft(actor, scope)))
          return fail(request, reply, 409, "DRAFT_REQUIRED");
        return fail(request, reply, 404, "PREVIEW_NOT_FOUND");
      }
      validateSnapshot(
        snapshot.configuration,
        snapshot.projectType,
        releaseRegistry,
      );
      const modelVersion = compatibleModels(
        snapshot.configuration.settingsSchemaVersions.theme,
      ).find((version) => supportedModelVersions.includes(version));
      if (modelVersion === undefined)
        return fail(request, reply, 422, "MODEL_VERSION_UNSUPPORTED");
      const previewToken = randomBytes(32).toString("base64url");
      const result = await store.issue(
        { userId, sessionDigest },
        scope,
        revision,
        modelVersion,
        digest(previewToken),
        config.idleSeconds,
      );
      if (!result?.sessionValid)
        return fail(request, reply, 401, "SESSION_REQUIRED");
      if (!result.scopeValid)
        return fail(request, reply, 404, "PREVIEW_NOT_FOUND");
      if (!result.expiresAt) {
        reply.header("Retry-After", "60");
        return fail(request, reply, 429, "PREVIEW_LIMIT");
      }
      await tenancy.resolveOwnedProjectScope(userId, projectId);
      return reply.code(201).send({
        revision,
        modelVersion,
        expiresAt: result.expiresAt.toISOString(),
        previewToken,
      });
    },
  );

  app.get(
    "/api/preview/model",
    { onRequest, errorHandler, exposeHeadRoute: false },
    async (request, reply) => {
      const sessionDigest = credential(request, reply, false);
      if (!sessionDigest) return;
      if (request.url.includes("?"))
        return fail(request, reply, 422, "INVALID_REQUEST", "/");
      const session = await store.readSession(
        sessionDigest,
        config.idleSeconds,
      );
      if (!session) return fail(request, reply, 401, "SESSION_REQUIRED");
      const token = request.headers["x-preview-token"];
      if (typeof token !== "string" || !tokenPattern.test(token))
        return fail(request, reply, 404, "PREVIEW_NOT_FOUND");
      const tokenDigest = digest(token);
      const grant = await store.read(session, tokenDigest, config.idleSeconds);
      if (!grant) return fail(request, reply, 404, "PREVIEW_NOT_FOUND");
      const scope = await tenancy.resolveOwnedProjectScope(
        session.userId,
        grant.projectId,
      );
      if (scope.tenantId !== grant.tenantId)
        return fail(request, reply, 404, "PREVIEW_NOT_FOUND");
      if (grant.expired) return fail(request, reply, 410, "PREVIEW_EXPIRED");
      if (
        (grant.modelVersion !== 1 &&
          grant.modelVersion !== 2 &&
          grant.modelVersion !== 3) ||
        grant.fixtureVersion !== 1
      )
        return fail(request, reply, 422, "MODEL_VERSION_UNSUPPORTED");
      const snapshot = await forge.readDraft(
        { kind: "console", userId: session.userId },
        scope,
        grant.revision,
      );
      if (!snapshot) return fail(request, reply, 404, "PREVIEW_NOT_FOUND");
      validateSnapshot(
        snapshot.configuration,
        snapshot.projectType,
        releaseRegistry,
      );
      if (
        !compatibleModels(
          snapshot.configuration.settingsSchemaVersions.theme,
        ).includes(grant.modelVersion)
      )
        return fail(request, reply, 422, "MODEL_VERSION_UNSUPPORTED");
      const content = model(snapshot.configuration, grant.modelVersion);
      await tenancy.resolveOwnedProjectScope(session.userId, grant.projectId);
      if (!(await store.readSession(sessionDigest, config.idleSeconds)))
        return fail(request, reply, 401, "SESSION_REQUIRED");
      const current = await store.read(
        session,
        tokenDigest,
        config.idleSeconds,
      );
      if (!current) return fail(request, reply, 404, "PREVIEW_NOT_FOUND");
      if (current.expired) return fail(request, reply, 410, "PREVIEW_EXPIRED");
      return {
        ...content,
        modelVersion: grant.modelVersion,
        fixtureVersion: grant.fixtureVersion,
        revision: grant.revision,
        expiresAt: grant.expiresAt.toISOString(),
      };
    },
  );
}
