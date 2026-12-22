#!/bin/sh
# 404 fallback: /s/<slug>/... -> /s/?t=<slug>  (static export can't prerender every tenant)
set -e
# مسار docs نسبة للسكريبت (يشتغل محليًا وعلى GitHub Actions)
f="${1:-$(dirname "$0")/docs/404.html}"
python3 - "$f" <<'PY'
import sys
p=sys.argv[1]
s=open(p,encoding='utf-8').read()
snip='<script>(function(){var m=location.pathname.match(/\\/manhaj-web\\/s\\/([^\\/?#]+)/);if(m){location.replace("/manhaj-web/s/?t="+encodeURIComponent(m[1])+location.search+location.hash);}})();</script>'
if 's\\/([^' not in s:
    s=s.replace('</head>', snip+'</head>',1)
open(p,'w',encoding='utf-8').write(s)
print('404 fallback ok')
PY

# روابط من غير سلاش أخير (زي /admin/login) تتحول للنسخة الصح بدل 404
python3 - "$f" <<'PY2'
import sys
p=sys.argv[1]
s=open(p,encoding='utf-8').read()
snip = "<script>(function(){var m=location.pathname.match(/^\\/manhaj-web\\/(.+[^\\/])$/);if(m&&!m[1].includes('.')){location.replace(location.pathname+'/'+location.search+location.hash);}})();</script>"
if 'من غير سلاش' not in s:
    s=s.replace('</head>', snip+'<!-- من غير سلاش --></head>',1)
open(p,'w',encoding='utf-8').write(s)
print('trailing-slash fallback ok')
PY2

# بصمة النسخة: اللي شغال على الرابط لازم يبقى نفس الكوميت
ROOT="$(cd "$(dirname "$0")" && pwd)"
SHA=$(git -C "$ROOT" rev-parse --short HEAD 2>/dev/null || echo unknown)
TS=$(date -u +%Y-%m-%dT%H:%M:%SZ)
HASH=$(cd "$ROOT/docs" && find . -type f ! -name version.json -print0 | sort -z | xargs -0 sha256sum | sha256sum | cut -c1-16)
printf '{"sha":"%s","docsHash":"%s","built":"%s"}\n' "$SHA" "$HASH" "$TS" > "$ROOT/docs/version.json"
echo "version.json -> $SHA"
