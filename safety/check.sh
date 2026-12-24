#!/usr/bin/env bash
# 앱에 들어갈 웹 파일(www/) 자동 점검. 문제가 있으면 실패(1)로 끝나 빌드가 멈춘다.
#   1) 코드(js · html, data/ 제외)에 나오는 외부 주소가 safety/known-hosts.txt 에 없는 것이면 멈춤
#      → 새 서버로 접속하는 코드가 생겼을 수 있다. 확인한 뒤 괜찮으면 그 주소를 known-hosts.txt 에 한 줄 추가
#   2) 앱 오프라인 장치(app-src/lm27app.js)가 끄는 게임 코드가 사라지거나 이름이 바뀌었으면 멈춤
#      → 로그인 · 클라우드 세이브 · 온라인이 다시 켜질 수 있다. app-src/lm27app.js 를 새 코드에 맞춰야 한다
#   라이브 서버 주소(lm27.party · workers.dev · supabase)는 앱 안의 lm27app-guard.js 가 따로 막는다
set -euo pipefail
W="${1:-www}"; D="$(cd "$(dirname "$0")" && pwd)"; bad=0

new=$(find "$W" -type f \( -name '*.js' -o -name '*.html' \) -not -path "$W/data/*" -print0 \
  | xargs -0 grep -ohE "(https?|wss?)://[A-Za-z0-9.-]+\.[A-Za-z]{2,}" \
  | sed -E 's#^[a-z]+://##' | tr 'A-Z' 'a-z' | sort -u | comm -23 - <(sort -u "$D/known-hosts.txt"))
if [ -n "$new" ]; then
  echo "::error::처음 보는 외부 주소가 게임 코드에 생겼습니다 (확인 필요):"; echo "$new" | sed 's/^/  - /'
  for h in $new; do grep -rnoE ".{0,60}$h.{0,40}" --include=*.js --include=*.html "$W" | grep -v "^$W/data/" | head -3 | sed 's/^/      /'; done
  bad=1
fi

# 이름|파일|그 파일 안에 있어야 하는 정의 (정규식)
need=(
  'Cloud.on|cloud.js|^\s*on\s*\('                  'Cloud.login|cloud.js|^\s*(async\s+)?login\s*\('
  'Cloud.loginBtns|cloud.js|^\s*loginBtns\s*\('    'CloudSave.ok|cloudsave.js|^\s*ok\s*\('
  'Online.server|online.js|^\s*server\s*\('        'LMOnline|presence.js|window\.LMOnline\s*='
  'Updates.NOTICE|updates.js|^\s*NOTICE\s*:'       'Updates.notice|updates.js|^\s*notice\s*\('
  'Updates.noticeLater|updates.js|^\s*noticeLater\s*\('
  'SetUI.bind|setui.js|^\s*bind\s*\('              'SetUI.row|setui.js|^\s*row\s*\('
  'Backup.collect|backup.js|^\s*collect\s*\('      'Backup.encode|backup.js|^\s*encode\s*\('
  'Backup.decode|backup.js|^\s*decode\s*\('        'Backup.confirm|backup.js|^\s*confirm\s*\('
  'Backup.download|backup.js|^\s*download\s*\('
)
for n in "${need[@]}"; do
  IFS='|' read -r k f re <<< "$n"
  grep -qE -- "$re" "$W/js/$f" 2>/dev/null || { echo "::error::앱이 끄는 게임 코드 '$k' 를 js/$f 에서 찾지 못했습니다 (app-src/lm27app.js 확인 필요)"; bad=1; }
done

[ -f "$W/js/lm27app-guard.js" ] && grep -q 'lm27app-guard.js' "$W/index.html" || { echo "::error::오프라인 차단 스크립트가 index.html 에 들어가지 않았습니다"; bad=1; }

[ "$bad" = 0 ] && echo "자동 점검 통과: 새 외부 주소 없음 · 오프라인 장치가 기대는 코드 그대로"
exit "$bad"
