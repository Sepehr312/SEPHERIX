import { Ajv } from "ajv";
import type { ValidateFunction } from "ajv";
import semver from "semver";
import { contrast } from "./contrast.ts";
import { resolveThemeV3, type ThemeV3Snapshot } from "./theme-v3.ts";

import {
  closedObject,
  commerceCapabilities,
  coreRef,
  initialCatalog,
  projectTypes,
  rendererRef,
  templateId,
} from "./catalog.ts";
import type {
  Availability,
  CatalogEntry,
  Manifest,
  ProjectType,
  ReleaseRef,
} from "./catalog.ts";

type Settings = Record<string, unknown>;
type ErrorCode =
  | "INVALID_SELECTION"
  | "PROJECT_TYPE_REQUIRED"
  | "PROJECT_TYPE_CONFLICT"
  | "PROJECT_TYPE_MISMATCH"
  | "VERSION_BLOCKED"
  | "VERSION_UNAVAILABLE"
  | "INCOMPATIBLE_VERSION"
  | "INVALID_SETTING";

export class RegistryError extends Error {
  readonly code: ErrorCode;
  readonly path: string;

  constructor(code: ErrorCode, path: string) {
    super(`${code} at ${path}`);
    this.name = "RegistryError";
    this.code = code;
    this.path = path;
  }
}

interface Selection {
  templateRef: ReleaseRef;
  moduleRefs: ReleaseRef[];
  themeRef: ReleaseRef;
  rendererRef: ReleaseRef;
  settings?: {
    template?: Settings;
    theme?: Settings;
    modules?: Record<string, Settings>;
  };
}

interface ResolveContext {
  storedProjectType?: ProjectType;
  storedThemeV3?: Settings;
  purpose?: "new" | "existing" | "preview";
}

interface RegisteredRelease {
  manifest: Manifest;
  availability: Availability;
  validate: ValidateFunction<Settings>;
}

const identifier = {
  type: "string",
  maxLength: 64,
  pattern: "^[a-z][a-z0-9-]*$",
};
const version = {
  type: "string",
  maxLength: 48,
  pattern: "^(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)$",
};
const reference = closedObject({ id: identifier, version });
const settingsObject = { type: "object" };
const validateSelection = new Ajv({ ownProperties: true }).compile<Selection>(
  closedObject(
    {
      templateRef: reference,
      moduleRefs: {
        type: "array",
        minItems: 0,
        maxItems: 16,
        items: reference,
      },
      themeRef: reference,
      rendererRef: reference,
      settings: closedObject(
        {
          template: settingsObject,
          theme: settingsObject,
          modules: closedObject(
            Object.fromEntries(
              projectTypes.map((type) => [type, settingsObject]),
            ),
            [],
          ),
        },
        [],
      ),
    },
    ["templateRef", "moduleRefs", "themeRef", "rendererRef"],
  ),
);

function isStableVersion(value: string) {
  return (
    semver.valid(value) === value &&
    semver.prerelease(value) === null &&
    !value.includes("+")
  );
}

function releaseKey(kind: Manifest["kind"], ref: ReleaseRef) {
  return `${kind}/${ref.id}/${ref.version}`;
}

function copyRef(ref: ReleaseRef): ReleaseRef {
  return { id: ref.id, version: ref.version };
}

function sameRef(left: ReleaseRef, right: ReleaseRef) {
  return left.id === right.id && left.version === right.version;
}

function isSettings(value: unknown): value is Settings {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateSemantics(
  manifest: Manifest,
  settings: Settings,
  path: string,
) {
  if (manifest.kind === "theme" && manifest.settingsSchemaVersion !== 3) {
    for (const mode of ["light", "dark"]) {
      const palette = settings[mode];
      if (
        !isSettings(palette) ||
        !contrast(palette.surface, palette.text) ||
        !contrast(palette.accent, palette.onAccent)
      ) {
        throw new RegistryError("INVALID_SETTING", `${path}/${mode}`);
      }
    }
  }
  if (manifest.kind === "module" && manifest.projectType === "services") {
    const fields = settings.requestFields;
    if (!Array.isArray(fields))
      throw new RegistryError("INVALID_SETTING", `${path}/requestFields`);
    const keys = new Set<unknown>();
    for (const field of fields) {
      if (!isSettings(field) || keys.has(field.key)) {
        throw new RegistryError("INVALID_SETTING", `${path}/requestFields`);
      }
      keys.add(field.key);
    }
  }
}

function normalize(
  release: RegisteredRelease,
  overrides: Settings | undefined,
  path: string,
) {
  const settings = { ...release.manifest.defaults, ...overrides };
  const candidate =
    release.manifest.kind === "theme" &&
    release.manifest.settingsSchemaVersion === 2 &&
    overrides !== undefined
      ? overrides
      : settings;
  if (!release.validate(candidate)) {
    throw new RegistryError(
      "INVALID_SETTING",
      path + (release.validate.errors?.[0]?.instancePath ?? ""),
    );
  }
  validateSemantics(release.manifest, settings, path);
  if (
    release.manifest.kind === "theme" &&
    release.manifest.settingsSchemaVersion === 2
  ) {
    for (const mode of ["light", "dark"]) {
      const palette = settings[mode];
      if (!isSettings(palette)) throw new Error("Validated palette missing");
      settings[mode] = Object.fromEntries(
        Object.entries(palette).map(([key, value]) => [
          key,
          String(value).toUpperCase(),
        ]),
      );
    }
  }
  return structuredClone(settings);
}

function register(entry: CatalogEntry, validator: Ajv): RegisteredRelease {
  const { manifest, availability = "active" } = structuredClone(entry);
  const ranges = [manifest.rendererRange];
  if (manifest.kind === "template") {
    if (
      !projectTypes.includes(manifest.projectType) ||
      manifest.id !== templateId(manifest.projectType) ||
      manifest.channel !== "telegram" ||
      manifest.module.id !== manifest.projectType ||
      manifest.coreRef.id !== coreRef.id ||
      !isStableVersion(manifest.coreRef.version)
    ) {
      throw new Error("Invalid template manifest");
    }
    ranges.push(manifest.module.range, manifest.theme.range);
  } else {
    ranges.push(manifest.templateRange);
    if (manifest.kind === "module") {
      if (
        !projectTypes.includes(manifest.projectType) ||
        manifest.id !== manifest.projectType ||
        manifest.commerceCapability !==
          commerceCapabilities[manifest.projectType]
      ) {
        throw new Error("Invalid domain module manifest");
      }
      ranges.push(manifest.coreRange);
    }
  }
  if (
    manifest.manifestSchemaVersion !== 1 ||
    !Number.isSafeInteger(manifest.settingsSchemaVersion) ||
    manifest.settingsSchemaVersion < 1 ||
    !/^[a-z][a-z0-9-]{0,63}$/.test(manifest.id) ||
    !isStableVersion(manifest.version) ||
    !ranges.every((range) => range.trim() && semver.validRange(range)) ||
    !["active", "retired", "blocked"].includes(availability)
  ) {
    throw new Error("Invalid Registry release metadata");
  }
  const release = {
    manifest,
    availability,
    validate: validator.compile<Settings>(manifest.settingsSchema),
  };
  normalize(release, undefined, "/defaults");
  return release;
}

/** Creates an append-only release index from trusted application manifests. */
export function createRegistry(
  entries: readonly CatalogEntry[] = initialCatalog(),
  renderers: readonly ReleaseRef[] = [rendererRef],
) {
  const validator = new Ajv({ ownProperties: true });
  const releases = new Map<string, RegisteredRelease>();
  for (const entry of entries) {
    const release = register(entry, validator);
    const key = releaseKey(release.manifest.kind, release.manifest);
    if (releases.has(key))
      throw new Error(`Duplicate Registry release: ${key}`);
    releases.set(key, release);
  }
  const manifests = [...releases.values()].map(({ manifest }) => manifest);
  for (const manifest of manifests) {
    if (manifest.kind !== "template") continue;
    const hasModule = manifests.some(
      (candidate) =>
        candidate.kind === "module" &&
        candidate.id === manifest.module.id &&
        semver.satisfies(candidate.version, manifest.module.range),
    );
    const hasTheme = manifests.some(
      (candidate) =>
        candidate.kind === "theme" &&
        candidate.id === manifest.theme.id &&
        semver.satisfies(candidate.version, manifest.theme.range),
    );
    if (!hasModule || !hasTheme)
      throw new Error("Missing Registry release reference");
  }

  function lookup(
    kind: Manifest["kind"],
    ref: ReleaseRef,
    path: string,
    purpose: ResolveContext["purpose"],
  ) {
    const release = releases.get(releaseKey(kind, ref));
    if (release?.availability === "blocked" && purpose === "preview") {
      throw new RegistryError("VERSION_BLOCKED", path);
    }
    if (
      !release ||
      release.availability === "blocked" ||
      ((purpose === undefined || purpose === "new") &&
        release.availability === "retired")
    ) {
      throw new RegistryError("VERSION_UNAVAILABLE", path);
    }
    return release;
  }

  return {
    list() {
      return [...releases.values()]
        .filter(({ availability }) => availability === "active")
        .map(({ manifest }) => structuredClone(manifest));
    },

    resolve(input: unknown, context: ResolveContext = {}) {
      if (!validateSelection(input)) {
        throw new RegistryError(
          "INVALID_SELECTION",
          validateSelection.errors?.[0]?.instancePath || "/",
        );
      }

      const templateRelease = lookup(
        "template",
        input.templateRef,
        "/templateRef",
        context.purpose,
      );
      const template = templateRelease.manifest;
      if (template.kind !== "template")
        throw new Error("Registry index invariant");
      if (
        context.storedProjectType !== undefined &&
        template.projectType !== context.storedProjectType
      ) {
        throw new RegistryError("PROJECT_TYPE_MISMATCH", "/templateRef");
      }
      if (input.moduleRefs.length === 0)
        throw new RegistryError("PROJECT_TYPE_REQUIRED", "/moduleRefs");
      if (input.moduleRefs.length !== 1)
        throw new RegistryError("PROJECT_TYPE_CONFLICT", "/moduleRefs");

      const selectedModule = input.moduleRefs[0];
      if (!selectedModule)
        throw new RegistryError("PROJECT_TYPE_REQUIRED", "/moduleRefs");
      const moduleRelease = lookup(
        "module",
        selectedModule,
        "/moduleRefs/0",
        context.purpose,
      );
      const domain = moduleRelease.manifest;
      if (domain.kind !== "module") throw new Error("Registry index invariant");
      if (
        domain.projectType !== template.projectType ||
        domain.id !== template.module.id
      ) {
        throw new RegistryError("PROJECT_TYPE_MISMATCH", "/moduleRefs/0");
      }

      const themeRelease = lookup(
        "theme",
        input.themeRef,
        "/themeRef",
        context.purpose,
      );
      const theme = themeRelease.manifest;
      if (theme.kind !== "theme") throw new Error("Registry index invariant");
      if (!sameRef(template.coreRef, coreRef))
        throw new RegistryError("INCOMPATIBLE_VERSION", "/coreRef");
      if (
        !renderers.some((ref) => sameRef(input.rendererRef, ref)) ||
        ![template, domain, theme].every((manifest) =>
          semver.satisfies(input.rendererRef.version, manifest.rendererRange),
        )
      ) {
        throw new RegistryError("INCOMPATIBLE_VERSION", "/rendererRef");
      }
      if (
        !semver.satisfies(domain.version, template.module.range) ||
        !semver.satisfies(template.version, domain.templateRange) ||
        !semver.satisfies(coreRef.version, domain.coreRange)
      ) {
        throw new RegistryError("INCOMPATIBLE_VERSION", "/moduleRefs/0");
      }
      if (
        theme.id !== template.theme.id ||
        !semver.satisfies(theme.version, template.theme.range) ||
        !semver.satisfies(template.version, theme.templateRange)
      ) {
        throw new RegistryError("INCOMPATIBLE_VERSION", "/themeRef");
      }

      const moduleSettings = input.settings?.modules ?? {};
      if (Object.keys(moduleSettings).some((id) => id !== domain.id)) {
        throw new RegistryError("INVALID_SETTING", "/settings/modules");
      }

      let themeSettings: Settings;
      if (theme.settingsSchemaVersion === 3) {
        const edits = normalize(
          themeRelease,
          input.settings?.theme,
          "/settings/theme",
        );
        const previous = context.storedThemeV3 as ThemeV3Snapshot | undefined;
        const result = resolveThemeV3(
          edits,
          template.projectType,
          template.previewRoutes ?? [],
          previous,
        );
        if (!result.snapshot)
          throw new RegistryError(
            "INVALID_SETTING",
            "/settings/theme" + result.error,
          );
        themeSettings = result.snapshot;
      } else {
        themeSettings = normalize(
          themeRelease,
          input.settings?.theme,
          "/settings/theme",
        );
      }
      return {
        configSchemaVersion: 1,
        projectType: template.projectType,
        templateRef: copyRef(template),
        coreRef: copyRef(template.coreRef),
        rendererRef: copyRef(input.rendererRef),
        moduleRefs: [copyRef(domain)],
        themeRef: copyRef(theme),
        settingsSchemaVersions: {
          template: template.settingsSchemaVersion,
          theme: theme.settingsSchemaVersion,
          modules: { [domain.id]: domain.settingsSchemaVersion },
        },
        settings: {
          template: normalize(
            templateRelease,
            input.settings?.template,
            "/settings/template",
          ),
          theme: themeSettings,
          modules: {
            [domain.id]: normalize(
              moduleRelease,
              moduleSettings[domain.id],
              `/settings/modules/${domain.id}`,
            ),
          },
        },
      };
    },
  };
}

export const registry = createRegistry();
export type ResolvedConfiguration = ReturnType<typeof registry.resolve>;
