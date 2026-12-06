import type { Metadata } from "next";

export const metadata: Metadata = { title: "錯誤碼", alternates: { canonical: "https://docs.shuoshuotw.xyz/concepts/errors" } };

/**
 * The error codes are at /concepts/errors, but every docs_url Core sends opens /errors#CODE: this page passes it on,
 * code and all. Next's redirect() would drop the #CODE from a static export.
 */
export default function MovedErrors() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: 'location.replace("/concepts/errors" + location.hash)' }} />
      <noscript>
        <a href="/concepts/errors">前往錯誤碼</a>
      </noscript>
    </>
  );
}
