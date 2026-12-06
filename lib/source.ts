import { loader } from "fumadocs-core/source";
import { applyMdxPreset } from "fumadocs-mdx/config";
import { defineDocs } from "fumadocs-mdx/macro";
import { openapi } from "./openapi";
import { remarkSpoiler } from "./remark-spoiler";

// applyMdxPreset keeps Fumadocs' own plugins: a collection's mdxOptions replace them otherwise
const docs = defineDocs({ dir: "content/docs", docs: { mdxOptions: applyMdxPreset({ remarkPlugins: [remarkSpoiler] }) } });

export const source = loader({
  // Root, not /docs: Core's docs_url points at docs.shuoshuotw.xyz/errors#CODE
  baseUrl: "/",
  source: docs.toFumadocsSource(),
  plugins: [openapi.loaderPlugin()],
});
