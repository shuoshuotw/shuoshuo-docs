import { readFileSync } from "node:fs";
import { parse } from "yaml";

export type Operation = {
  operationId: string;
  tags: string[];
  "x-auth": string;
  "x-required-scope"?: string;
};
export type Spec = { tags: { name: string }[]; paths: Record<string, Record<string, Operation>> };

// What an API Key can call: open to anyone, signed with a key or a user's JWT, or a public list
export const BY_KEY = new Set(["public", "jwt_or_key", "listing"]);

/** The contract snapshot (openapi/openapi.yaml): what the API pages are generated from, and who may call each. */
export const loadSpec = () => parse(readFileSync("openapi/openapi.yaml", "utf8")) as Spec;
