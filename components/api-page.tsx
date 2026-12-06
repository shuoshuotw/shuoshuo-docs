"use client";

import { createMarkdownRenderer } from "fumadocs-core/content/md";
import { createShikiHighlighter } from "fumadocs-core/highlight/shiki";
import { defaultShikiFactory } from "fumadocs-core/highlight/shiki/full";
import { remarkGfm } from "fumadocs-core/mdx-plugins/remark-gfm";
import { type OpenAPIRenderOptions, useOpenAPI } from "fumadocs-openapi";
import { useOperation } from "fumadocs-openapi/operation";
import type { AuthProvider } from "fumadocs-openapi/playground";
import { createOpenAPIPage } from "fumadocs-openapi/ui";
import { createDynamicCodeBlock } from "fumadocs-ui/components/dynamic-codeblock.core";
import { Heading } from "fumadocs-ui/components/heading";
import defaultMdxComponents from "fumadocs-ui/mdx";
import { type ComponentProps, type ReactElement, useDeferredValue } from "react";
import { Spoiler } from "@/components/spoiler";
import { remarkSpoiler } from "@/lib/remark-spoiler";

// fumadocs-openapi's own code block (its defaults: Shiki's GitHub themes, coloured by CSS variables)
const Highlighted = createDynamicCodeBlock({
  highlighter: createShikiHighlighter(() => defaultShikiFactory.getOrInit(), { defaultColor: false, themes: { light: "github-light", dark: "github-dark" } }),
});

/**
 * An example switched to another language keeps the code it shows until the new one is coloured. Rendered at once, the
 * language still loading put up its plain text first (Suspense's stand-in) and flashed into colour a moment later.
 */
function CodeBlock(props: ComponentProps<typeof Highlighted>) {
  const lang = useDeferredValue(props.lang);
  const code = useDeferredValue(props.code);
  return <Highlighted {...props} lang={lang} code={code} />;
}

// Fumadocs' own Markdown for the spec's descriptions, plus the MDX pages' `||spoiler||` (lib/remark-spoiler.ts)
const markdown = createMarkdownRenderer({ remarkPlugins: [remarkGfm, remarkSpoiler] });

// A fenced block goes to the code block above, as Fumadocs' default Markdown does
function Pre({ children }: ComponentProps<"pre">) {
  const code = (children as ReactElement<{ className?: string; children?: unknown }>).props;
  if (typeof code.children !== "string") return null;
  const lang = code.className?.split(" ").find((name) => name.startsWith("language-"))?.slice(9) ?? "text";
  return <CodeBlock lang={lang} code={code.children.trimEnd()} />;
}

const markdownComponents = { ...defaultMdxComponents, img: "img" as const, pre: Pre, spoiler: Spoiler };

function Markdown({ md }: { md: string }) {
  return <markdown.Markdown components={markdownComponents}>{md}</markdown.Markdown>;
}

/**
 * The key is optional on public endpoints, but the Playground drops the spec's `{}` (no auth) option and sends its
 * Bearer field even when blank, and Core answers a bare `Bearer` with 401 TOKEN_INVALID (§4.2). Blank, no
 * Authorization goes out: an endpoint that needs a key still says so itself. A key pasted without `Bearer ` gets it.
 */
const optionalBearer: AuthProvider = {
  on: "bearerAuth",
  onRequest(data, value) {
    const token = String(value ?? "").trim().replace(/^Bearer\s*/i, "");
    if (token) data.header.Authorization = `Bearer ${token}`;
  },
};

type Header = { description?: string; schema?: { type?: string; format?: string } };

// `code` in a header's description, the one Markdown it uses
const inline = (text: string) => text.split(/`([^`]+)`/).map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part));

/**
 * The success response's headers, under its body: Fumadocs shows a response's body only, and the request ID, the quota
 * left and the quote's ID (format=text) are in the headers. Error responses carry X-Request-Id alone (§8.1).
 */
function ResponseHeaders() {
  const { responses } = useOperation();
  // Headers are mostly references (#/components/headers)
  const { resolve } = useOpenAPI().doc;
  const ok = responses.find(({ status }) => status.startsWith("2"));
  const headers = Object.entries(ok?.response.headers ?? {});
  if (!ok || headers.length === 0) return null;
  return (
    <>
      <div className="mt-10 mb-3 flex flex-wrap items-center gap-2">
        <Heading id="response-headers" as="h2" className="my-0! me-auto">
          回應標頭
        </Heading>
        <span className="not-prose rounded-lg bg-fd-secondary px-2 py-1 font-mono text-xs font-medium text-fd-secondary-foreground">{ok.status}</span>
      </div>
      <div className="rounded-xl border bg-fd-card px-3">
        {headers.map(([name, raw]) => {
          const header = resolve(raw) as Header;
          const schema = header.schema && (resolve(header.schema) as Header["schema"] & object);
          return (
            <div key={name} className="border-t py-2.5 first:border-t-0">
              <div className="not-prose flex flex-wrap items-center gap-x-2 gap-y-1">
                <code className="text-[0.8125rem] font-medium text-fd-primary">{name}</code>
                {schema && <span className="font-mono text-xs text-fd-muted-foreground">{schema.format ?? schema.type}</span>}
              </div>
              {header.description && <p className="mt-1 mb-0 text-fd-muted-foreground">{inline(header.description)}</p>}
            </div>
          );
        })}
      </div>
    </>
  );
}

// Fumadocs' own operation layout, with the response headers after the responses
const content: OpenAPIRenderOptions["content"] = {
  renderOperationLayout: (slots) => (
    <div className="flex flex-col gap-x-6 gap-y-4 @4xl:flex-row @4xl:items-start">
      <div className="min-w-0 flex-1">
        {slots.header}
        {slots.apiPlayground}
        {slots.description}
        {slots.authSchemes}
        {slots.parameters}
        {slots.body}
        {slots.responses}
        <ResponseHeaders />
        {slots.callbacks}
      </div>
      <div className="@4xl:sticky @4xl:top-[calc(var(--fd-docs-row-3,0px)+1rem)] @4xl:flex @4xl:max-h-[calc(var(--fd-docs-height,100dvh)-var(--fd-docs-row-3,0px)-2rem)] @4xl:w-[400px] @4xl:flex-col">
        {slots.apiExample}
      </div>
    </div>
  ),
};

export const OpenAPIPage = createOpenAPIPage({ playground: { authProviders: [optionalBearer] }, components: { CodeBlock, Markdown }, content });

// §14.1: /v1/me only accepts the main site's origin, so a Send button here could only ever fail
export const OpenAPIPageNoPlayground = createOpenAPIPage({ playground: { enabled: false }, components: { CodeBlock, Markdown }, content });
