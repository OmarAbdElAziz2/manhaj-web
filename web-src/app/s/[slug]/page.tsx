import StorefrontClient from "./StorefrontClient";
import { DEMO_TENANTS } from "@/lib/demo";

export function generateStaticParams() {
  return DEMO_TENANTS.map((slug) => ({ slug }));
}

export default function StorefrontPage() {
  return <StorefrontClient />;
}
