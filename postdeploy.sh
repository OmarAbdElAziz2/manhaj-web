#!/bin/sh
# 404 fallback: /s/<slug>/... -> /s/?t=<slug>  (static export can't prerender every tenant)
set -e
f=/tmp/manhaj-web/docs/404.html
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
