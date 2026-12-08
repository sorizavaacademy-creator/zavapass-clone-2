#!/bin/bash
# 2026-12-08 서버를 막은 크롬(또는 엣지)을 띄움 — 모든 *.supabase.co 주소를 못 찾게 해 DB에 아무것도 보내지 않음 (시험 계정이 필요 없음)
# 사용: scripts/e2e/launch.sh <chrome|edge> <포트> [앱 주소, 기본 http://127.0.0.1:5500/] [추가 옵션...]
#   - 그 포트로 떠 있던 브라우저는 닫고 새로 엶. 프로필은 임시 폴더(zv-e2e-<포트>)라 평소 쓰는 브라우저와 섞이지 않음
#   - 가짜 카메라·마이크를 씀. 들려줄 소리 파일이 있으면 E2E_WAV=파일.wav 로 줌 (없으면 삐 소리)
#   - 2026-12-08 E2E_ONLINE=1 이면 서버를 막지 않음 — 클론2 시험 계정으로 실제 로그인·저장까지 볼 때만 (login.js). 앱의 운영 연결 막는 장치는 그대로
B=${1:-chrome}; P=${2:-9333}; URL=${3:-http://127.0.0.1:5500/}; shift $(( $# < 3 ? $# : 3 ))   # 인자가 2개뿐이어도 남은 것을 주소로 열지 않게
if [ "$B" = edge ]; then EXE="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"; IM=msedge.exe; else EXE="/c/Program Files/Google/Chrome/Application/chrome.exe"; IM=chrome.exe; fi
PR="${TEMP:-/tmp}/zv-e2e-$P"; WAV=(); [ -n "$E2E_WAV" ] && WAV=(--use-file-for-fake-audio-capture="$E2E_WAV")
BLOCK=(--host-resolver-rules="MAP *.supabase.co ~NOTFOUND"); [ "$E2E_ONLINE" = 1 ] && BLOCK=()
powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='$IM'\" | Where-Object { \$_.CommandLine -like '*remote-debugging-port=$P*' } | ForEach-Object { Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" >/dev/null 2>&1
sleep 2
("$EXE" --remote-debugging-port=$P --user-data-dir="$PR" "${BLOCK[@]}" --no-first-run --no-default-browser-check --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling --disable-features=CalculateNativeWinOcclusion --use-fake-ui-for-media-stream --use-fake-device-for-media-stream "${WAV[@]}" --autoplay-policy=no-user-gesture-required "$@" "$URL" >/dev/null 2>&1 &)
sleep 8; echo "열림: 포트 $P · 프로필 $PR · $URL · $([ "$E2E_ONLINE" = 1 ] && echo "서버 연결(시험 계정용)" || echo "서버 막음")"
