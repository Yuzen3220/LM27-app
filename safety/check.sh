#!/usr/bin/env bash
# 앱에 들어갈 웹 파일(www/) 자동 점검. 문제가 있으면 실패(1)로 끝나 빌드가 멈춘다.
#   1) 코드(js · html, data/ 제외)에 나오는 외부 주소가 safety/known-hosts.txt 에 없는 것이면 멈춤
#      → 새 서버로 접속하는 코드가 생겼을 수 있다. 확인한 뒤 괜찮으면 그 주소를 known-hosts.txt 에 한 줄 추가
#   2) 오프라인 차단 스크립트가 index.html 에 들어갔는지
#   실제 동작(로그인 꺼짐 · 기기 저장 · 라이브 서버 요청 0)은 safety/smoke.js 가 본다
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

# 앱이 끄는 게임 코드(로그인 · 클라우드 · 온라인 · 백업 · 설정)는 3.0.0부터 한 파일(next-build/game.js)에 묶여 있어
# 글자로는 확인하지 않고, safety/smoke.js 가 크롬에서 실제로 띄워 확인한다

[ -f "$W/js/lm27app-guard.js" ] && grep -q 'lm27app-guard.js' "$W/index.html" || { echo "::error::오프라인 차단 스크립트가 index.html 에 들어가지 않았습니다"; bad=1; }

[ "$bad" = 0 ] && echo "자동 점검 통과: 새 외부 주소 없음 · 오프라인 차단 스크립트 들어감"
exit "$bad"
