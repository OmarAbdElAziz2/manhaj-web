// عدّاد النصوص العربية الثابتة في الكود (هدفنا يبقى صفر)
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const ROOTS = ["app", "components", "lib"];
const SKIP = [/node_modules/, /\.next/, /out\//, /lib\/i18n\//, /globals\.css/];
const AR = /[\u0600-\u06FF]/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (SKIP.some((re) => re.test(p))) continue;
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if ([".tsx", ".ts"].includes(extname(p))) out.push(p);
  }
  return out;
}

let total = 0;
const perFile = [];
for (const file of ROOTS.flatMap((r) => walk(r))) {
  const src = readFileSync(file, "utf8").split("\n");
  let n = 0;
  for (const line of src) {
    const trimmed = line.trim();
    if (trimmed.startsWith("//") || trimmed.startsWith("*")) continue;
    // نصوص عربية بين علامات تنصيص أو داخل JSX
    const matches = line.match(/(["'`])[^"'`]*[\u0600-\u06FF][^"'`]*\1/g) || [];
    const jsxText = line.match(/>\s*[^<>{]*[\u0600-\u06FF][^<>{]*</g) || [];
    n += matches.length + jsxText.length;
  }
  if (n) { perFile.push([file, n]); total += n; }
}

perFile.sort((a, b) => b[1] - a[1]);
console.log(`إجمالي النصوص العربية الثابتة: ${total}`);
console.log(`عدد الملفات: ${perFile.length}`);
for (const [f, n] of perFile.slice(0, 15)) console.log(`${String(n).padStart(4)}  ${f}`);
