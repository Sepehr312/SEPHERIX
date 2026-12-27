import type { AnySchemaObject } from "ajv";

export const projectTypes = Object.freeze([
  "physical",
  "digital",
  "services",
] as const);
export type ProjectType = (typeof projectTypes)[number];
export const commerceCapabilities = Object.freeze({
  physical: "physical-products",
  digital: "digital-products",
  services: "service-requests",
} as const);

export interface ReleaseRef {
  readonly id: string;
  readonly version: string;
}

interface Release extends ReleaseRef {
  manifestSchemaVersion: 1;
  settingsSchemaVersion: number;
  settingsSchema: AnySchemaObject;
  defaults: Record<string, unknown>;
  rendererRange: string;
}

interface Template extends Release {
  kind: "template";
  previewRoutes?: readonly ("catalog" | "categories" | "cart")[];
  projectType: ProjectType;
  channel: "telegram";
  coreRef: ReleaseRef;
  module: { id: ProjectType; range: string };
  theme: { id: string; range: string };
}

interface DomainModule extends Release {
  kind: "module";
  projectType: ProjectType;
  commerceCapability: (typeof commerceCapabilities)[ProjectType];
  templateRange: string;
  coreRange: string;
}

interface Theme extends Release {
  kind: "theme";
  templateRange: string;
}

export type Manifest = Template | DomainModule | Theme;
export type Availability = "active" | "retired" | "blocked";
export interface CatalogEntry {
  manifest: Manifest;
  availability?: Availability;
}

export const coreRef = Object.freeze({ id: "commerce-core", version: "1.0.0" });
export const rendererRef = Object.freeze({
  id: "telegram-storefront",
  version: "1.0.0",
});

export function templateId(type: ProjectType) {
  return `telegram-${type}-store`;
}

export function closedObject(
  properties: Record<string, AnySchemaObject>,
  required = Object.keys(properties),
) {
  return { type: "object", properties, required, additionalProperties: false };
}

const text = (minLength: number, maxLength: number) => ({
  type: "string",
  minLength,
  maxLength,
  pattern: "^[^<>]*$",
});

const templateSchema = closedObject(
  {
    displayName: { ...text(1, 80), pattern: "^(?=[^<>]*\\S)[^<>]+$" },
    description: text(0, 500),
    logoAssetId: {
      type: "string",
      pattern: "^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$",
      maxLength: 36,
    },
  },
  ["displayName", "description"],
);

const domainSettings = {
  physical: {
    settingsSchema: closedObject({
      shippingFields: {
        type: "array",
        maxItems: 3,
        uniqueItems: true,
        items: { enum: ["address", "postalCode", "phone"] },
      },
    }),
    defaults: { shippingFields: ["address", "postalCode"] },
  },
  digital: {
    settingsSchema: closedObject({ deliveryHelpText: text(0, 500) }),
    defaults: { deliveryHelpText: "" },
  },
  services: {
    settingsSchema: closedObject({
      requestFields: {
        type: "array",
        maxItems: 12,
        items: closedObject({
          key: { type: "string", pattern: "^[a-z][a-z0-9_]{0,31}$" },
          label: text(1, 80),
          required: { type: "boolean" },
        }),
      },
    }),
    defaults: { requestFields: [] },
  },
} satisfies Record<ProjectType, Pick<Release, "settingsSchema" | "defaults">>;

const color = {
  type: "string",
  pattern: "^#[0-9a-fA-F]{6}$",
  minLength: 7,
  maxLength: 7,
};
const palette = closedObject({
  surface: color,
  text: color,
  accent: color,
  onAccent: color,
});
const themeSchema = closedObject({
  appearanceMode: { enum: ["light", "dark", "auto"] },
  light: palette,
  dark: palette,
});

export const templateDisplayNames = Object.freeze({
  physical: "فروشگاه محصولات فیزیکی",
  digital: "فروشگاه محصولات دیجیتال",
  services: "فروشگاه خدمات",
});
const initialRange = ">=1.0.0 <2.0.0";
const initialRelease = {
  version: "1.0.0",
  manifestSchemaVersion: 1,
  settingsSchemaVersion: 1,
  rendererRange: initialRange,
} as const;

export function initialCatalog(): CatalogEntry[] {
  const entries: CatalogEntry[] = projectTypes.flatMap(
    (projectType): CatalogEntry[] => [
      {
        manifest: {
          ...initialRelease,
          id: templateId(projectType),
          kind: "template",
          projectType,
          channel: "telegram",
          coreRef,
          module: { id: projectType, range: initialRange },
          theme: { id: "store-default", range: initialRange },
          settingsSchema: templateSchema,
          defaults: {
            displayName: templateDisplayNames[projectType],
            description: "",
          },
        },
      },
      {
        manifest: {
          ...initialRelease,
          id: projectType,
          kind: "module",
          projectType,
          commerceCapability: commerceCapabilities[projectType],
          coreRange: initialRange,
          templateRange: initialRange,
          ...domainSettings[projectType],
        },
      },
    ],
  );
  entries.push({
    manifest: {
      ...initialRelease,
      kind: "theme",
      id: "store-default",
      templateRange: initialRange,
      settingsSchema: themeSchema,
      defaults: {
        appearanceMode: "auto",
        light: {
          surface: "#FFFFFF",
          text: "#181818",
          accent: "#15356F",
          onAccent: "#FFFFFF",
        },
        dark: {
          surface: "#181818",
          text: "#FFFFFF",
          accent: "#B8CEFF",
          onAccent: "#181818",
        },
      },
    },
  });
  return structuredClone(entries);
}

/** Staged releases for backend integration before a compatible renderer ships. */
export const rendererV2Ref = Object.freeze({
  id: rendererRef.id,
  version: "1.1.0",
});

export function themeV2Catalog(): CatalogEntry[] {
  const entries = initialCatalog();
  const staged = entries.flatMap(({ manifest }): CatalogEntry[] => {
    switch (manifest.kind) {
      case "module":
        return [];
      case "template":
        return [
          {
            manifest: {
              ...manifest,
              version: "1.1.0",
              rendererRange: "=1.1.0",
              theme: { id: "store-default", range: "=2.0.0" },
            },
          },
        ];
      case "theme":
        return [
          {
            manifest: {
              ...manifest,
              version: "2.0.0",
              settingsSchemaVersion: 2,
              templateRange: "=1.1.0",
              rendererRange: "=1.1.0",
              settingsSchema: closedObject({
                appearanceMode: { enum: ["light", "dark", "auto"] },
                light: palette,
                dark: palette,
                glass: closedObject({
                  enabled: { type: "boolean" },
                  intensity: { type: "integer", minimum: 0, maximum: 100 },
                }),
              }),
              defaults: {
                ...manifest.defaults,
                glass: { enabled: false, intensity: 0 },
              },
            },
          },
        ];
    }
  });
  return [...entries, ...staged];
}
