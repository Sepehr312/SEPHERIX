import {
  rendererRef,
  rendererV2Ref,
  themeV2Catalog,
  type CatalogEntry,
} from "./catalog.ts";
import { createRegistry } from "./registry.ts";
import { previewRoutes, themeV3Schema } from "./theme-v3.ts";

export const rendererV3Ref = Object.freeze({
  id: rendererRef.id,
  version: "1.2.0",
});

/** Injectable backend catalog for synthetic previews while the renderer is pending. */
export function createVisualBuilderRegistry() {
  const releases = themeV2Catalog();
  const staged = releases.flatMap(({ manifest }): CatalogEntry[] => {
    if (manifest.kind === "template" && manifest.version === "1.1.0") {
      return [
        {
          manifest: {
            ...manifest,
            version: "1.2.0",
            rendererRange: "=1.2.0",
            theme: { id: "store-default", range: "=3.0.0" },
            previewRoutes,
          },
        },
      ];
    }
    if (manifest.kind === "theme" && manifest.version === "2.0.0") {
      return [
        {
          manifest: {
            ...manifest,
            version: "3.0.0",
            settingsSchemaVersion: 3,
            rendererRange: "=1.2.0",
            templateRange: "=1.2.0",
            settingsSchema: themeV3Schema,
            defaults: {},
          },
        },
      ];
    }
    return [];
  });
  return createRegistry(
    [...releases, ...staged],
    [rendererRef, rendererV2Ref, rendererV3Ref],
  );
}
