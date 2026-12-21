import Link from "next/link";
import { PublicFooter } from "@/components/PublicHeader";

export default function NotFound() {
  return (
    <div className="pub-shell">
      <main className="pub-main" style={{ display: "grid", placeItems: "center", minHeight: "70vh" }}>
        <div className="card center stack" style={{ maxWidth: 440, width: "100%", padding: "2rem" }}>
          <div className="logo-mark" style={{ margin: "0 auto" }}>م</div>
          <h1 style={{ fontSize: "2.4rem" }}>404</h1>
          <p className="muted">الصفحة اللي بتدور عليها مش موجودة أو اتنقلت.</p>
          <div className="row" style={{ justifyContent: "center" }}>
            <Link href="/" className="btn btn-primary">الرئيسية</Link>
            <Link href="/dashboard/" className="btn btn-ghost">لوحة المدرس</Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
