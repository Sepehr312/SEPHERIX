import {
  closedObject,
  projectTypes,
  rendererRef,
  templateDisplayNames,
} from "./catalog.ts";
import { RegistryError, registry } from "./registry.ts";

const releaseRefSchema = closedObject({
  id: { type: "string" },
  version: { type: "string" },
});
const schemaVersion = { type: "integer", minimum: 1 };

export const consoleCatalogSchema = closedObject({
  templates: {
    type: "array",
    items: closedObject({
      templateRef: releaseRefSchema,
      projectType: { type: "string", enum: [...projectTypes] },
      channel: { type: "string", const: "telegram" },
      displayName: { type: "string" },
      options: {
        type: "array",
        minItems: 1,
        items: closedObject({
          coreRef: releaseRefSchema,
          rendererRef: releaseRefSchema,
          moduleRef: releaseRefSchema,
          themeRef: releaseRefSchema,
          settingsSchemaVersions: closedObject({
            template: schemaVersion,
            module: schemaVersion,
            theme: schemaVersion,
          }),
        }),
      },
    }),
  },
});

export function readConsoleCatalog(source = registry) {
  const active = source.list();
  const modules = active.filter((manifest) => manifest.kind === "module");
  const themes = active.filter((manifest) => manifest.kind === "theme");
  const templates = active.filter((manifest) => manifest.kind === "template");

  return {
    templates: templates.flatMap((template) => {
      const templateRef = { id: template.id, version: template.version };
      const options = [];
      for (const domain of modules) {
        if (domain.id !== template.module.id) continue;
        const moduleRef = { id: domain.id, version: domain.version };
        for (const theme of themes) {
          if (theme.id !== template.theme.id) continue;
          const themeRef = { id: theme.id, version: theme.version };
          try {
            const resolved = source.resolve(
              { templateRef, moduleRefs: [moduleRef], themeRef, rendererRef },
              { purpose: "new" },
            );
            options.push({
              coreRef: resolved.coreRef,
              rendererRef: resolved.rendererRef,
              moduleRef,
              themeRef,
              settingsSchemaVersions: {
                template: template.settingsSchemaVersion,
                module: domain.settingsSchemaVersion,
                theme: theme.settingsSchemaVersion,
              },
            });
          } catch (error) {
            if (
              !(
                error instanceof RegistryError &&
                error.code === "INCOMPATIBLE_VERSION"
              )
            ) {
              throw error;
            }
          }
        }
      }

      return options.length
        ? [
            {
              templateRef,
              projectType: template.projectType,
              channel: template.channel,
              displayName: templateDisplayNames[template.projectType],
              options,
            },
          ]
        : [];
    }),
  };
}
