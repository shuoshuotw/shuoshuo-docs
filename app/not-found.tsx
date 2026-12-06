import { House, Rocket } from "lucide-react";
import Link from "next/link";
import { MissingPoem } from "@/components/missing-poem";

export default function NotFound() {
  return (
    <main className="missing">
      <img className="missing-art" src="/not-found.webp" alt="404 Not Found：找不到您要的頁面" width={1920} height={1080} />
      <div className="missing-text">
        <h1>
          這一格缺字
          <span className="caret" aria-hidden="true" />
        </h1>
        <p>
          <MissingPoem />
          <br />
          您所尋找的頁面不存在。
        </p>
        {/* role="link": the press spring finds them by it (components/motion.tsx) */}
        <div className="missing-actions">
          <Link href="/" role="link">
            <House aria-hidden="true" size={18} />
            回首頁
          </Link>
          <Link href="/quickstart" role="link">
            <Rocket aria-hidden="true" size={18} />
            快速開始
          </Link>
        </div>
      </div>
    </main>
  );
}
