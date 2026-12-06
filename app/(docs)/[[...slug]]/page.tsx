import { findNeighbour } from "fumadocs-core/page-tree";
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "fumadocs-ui/layouts/docs/page";
import defaultMdxComponents from "fumadocs-ui/mdx";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ComponentProps } from "react";
import { Access } from "@/components/access";
import { OpenAPIPage, OpenAPIPageNoPlayground } from "@/components/api-page";
import { Callout } from "@/components/callout";
import { Pager } from "@/components/pager";
import { Spoiler } from "@/components/spoiler";
import { TocDone } from "@/components/toc-done";
import { openapi, spec } from "@/lib/openapi";
import { source } from "@/lib/source";

type Props = { params: Promise<{ slug?: string[] }> };

type Operation = { path: string; method: string };

// §14.1: a browser may call these only from the main site (CORS), so the Playground here cannot; an API Key from a
// server can, as every endpoint these pages list
const isPrivate = ({ path }: Operation) => path.startsWith("/v1/me");

function PlaygroundNote({ operations }: { operations: Operation[] }) {
  if (operations.some(isPrivate)) {
    return <Callout type="info">此端點無法在 Playground 中試用。您可以使用範例中的 curl 指令在您的電腦上實際呼叫它。</Callout>;
  }
  if (operations.some(({ method }) => method.toLowerCase() !== "get")) {
    return <Callout type="warn">提醒您，實際在 Playground 中執行此端點會操作到真實資料。</Callout>;
  }
  return null;
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const page = source.getPage(slug);
  if (!page) notFound();

  const MDX = page.data.body;
  return (
    // A page of its own on each path, so its entrance (styles: #nd-page) plays again on every change of page
    <DocsPage
      key={page.url}
      toc={page.data.toc}
      full={page.data.full}
      tableOfContent={{ footer: <TocDone /> }}
      footer={{ component: <Pager {...findNeighbour(source.getPageTree(), page.url)} /> }}
    >
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription>{page.data.description}</DocsDescription>
      <DocsBody>
        <MDX
          components={{
            ...defaultMdxComponents,
            Callout,
            Spoiler,
            OpenAPIPage: async (mdxProps: ComponentProps<typeof OpenAPIPage>) => {
              const operations = (mdxProps as { operations?: Operation[] }).operations ?? [];
              const Render = operations.some(isPrivate) ? OpenAPIPageNoPlayground : OpenAPIPage;
              return (
                <>
                  {operations.map(({ path, method }) => {
                    const operation = spec.paths[path]?.[method.toLowerCase()];
                    return operation && <Access key={`${method} ${path}`} operation={operation} />;
                  })}
                  <PlaygroundNote operations={operations} />
                  <Render {...(await openapi.preloadOpenAPIPage(page))} {...mdxProps} />
                </>
              );
            },
          }}
        />
      </DocsBody>
    </DocsPage>
  );
}

export function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = source.getPage((await params).slug);
  if (!page) notFound();
  return { title: page.data.title, description: page.data.description };
}
