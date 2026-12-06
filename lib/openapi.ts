import type { Document } from "fumadocs-openapi";
import { createOpenAPI } from "fumadocs-openapi/server";
import { loadSpec } from "./spec";

type Contract = {
  paths: Record<string, Record<string, { security?: Record<string, string[]>[] } | null>>;
  components: { securitySchemes: Record<string, unknown> };
};

// internalHmac signs only the main site's own server render, which no reader of these pages can do, so the pages'
// 驗證 picker leaves it out. The snapshot itself stays Core's whole contract (scripts/sync-openapi.mjs)
const contract = loadSpec() as unknown as Contract;
delete contract.components.securitySchemes.internalHmac;
for (const methods of Object.values(contract.paths)) {
  for (const operation of Object.values(methods)) {
    if (operation?.security) operation.security = operation.security.filter((need) => !("internalHmac" in need));
  }
}

export const openapi = createOpenAPI({
  // Under the snapshot's own name, which the generated pages load it by
  input: { "./openapi/openapi.yaml": contract as unknown as Document },
});

// Who may call each endpoint, for the row at the head of its page (components/access.tsx)
export const spec = loadSpec();
