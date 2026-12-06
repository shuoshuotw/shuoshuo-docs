import { Check, KeyRound, X } from "lucide-react";
import type { ReactNode } from "react";
import { BY_KEY, type Operation } from "@/lib/spec";

function Item({ on, children }: { on: boolean; children: ReactNode }) {
  const Icon = on ? Check : X;
  return (
    <li data-on={on}>
      <Icon aria-hidden="true" />
      {children}
      <span className="sr-only">：{on ? "可" : "不可"}</span>
    </li>
  );
}

/**
 * How an endpoint can be called, at the head of every endpoint's page in the same place: openly with nothing, and
 * with an API Key. An endpoint that needs a key names the scope the key must hold. A user's JWT is left out:
 * developers call with a key.
 */
export function Access({ operation }: { operation: Operation }) {
  const scope = operation["x-required-scope"];
  return (
    <ul className="access not-prose" aria-label="存取方式">
      <Item on={operation["x-auth"] === "public"}>公開</Item>
      <Item on={BY_KEY.has(operation["x-auth"])}>API Key</Item>
      {scope && (
        <li>
          <KeyRound aria-hidden="true" style={{width: "12px", height: "12px"}} />權限 <code>{scope}</code>
        </li>
      )}
    </ul>
  );
}
