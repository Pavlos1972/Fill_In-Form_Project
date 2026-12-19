#!/bin/bash
# Runs the browser checks against the app folder: every page, voice, the PDF, the checks, the layout at three widths.
# They open the real page in Chrome and print PASS or FAIL lines; this script says which scripts failed and exits non-zero if any did.
# Needs Node, Playwright (npm install -g playwright, then npx playwright install chromium) and, for the PDF check, poppler's pdftotext.
# Set CHROMIUM to the path of a Chrome/Chromium to use instead of the one Playwright installs; APP to test another copy of the app folder.
# Usage: bash tests/browser/run.sh [output folder]
HERE="$(cd "$(dirname "$0")" && pwd)"; APP="${APP:-$HERE/../../app}"; OUT="${1:-$(mktemp -d)}"; PW="$(npm root -g)"
mkdir -p "$OUT/shots"; cd "$HERE"
run() { name=$1; shift; timeout 240 node "$HERE/$name.js" "$PW" "$APP" "$@" > "$OUT/$name.txt" 2>&1; echo "exit $?" >> "$OUT/$name.txt"; }
SIMPLE="t-studio361 t-studio36 t-cc t-debts t-release56 t-release57 t-release58 t-release59 t-release60 t-r31 t-priorities t-lastround t-pa t-appt t-settings t-sched t-notes t-lastthree t-draft t-agree t-bar t-consent t-correct t-delete t-email2 t-email3 t-engine t-ip t-kids t-link t-order t-pick t-rules t-batcha t-batchbc t-sr t-cs t-autoprio t-release36 t-release37 t-release38 t-release39 t-release40 t-release41 t-release44 t-release45 t-release46 t-release47 t-release48 t-release49 t-release50 t-release51 t-release53 t-folders t-folders-ff t-cs11 demo-confirm demo-dobconfirm demo-dobfollow demo-fix2 demo-frag demo-ladder demo-leavenotes demo-long demo-moveon demo-notes2 demo-quick demo-sections demo-stopnotes demo-tax t-release54 t-overview-folders t-overview-pdf t-overview-docs t-overview-present t-overview-review t-overview-studio t-overview-seemore t-overview-load t-overview-round09 t-overview-round09b t-overview-round092 t-overview-round093 t-overview-round094 t-overview-view t-overview-round096 t-overview-round097 t-overview-round098 t-overview-round099 t-overview-round100 t-overview-round110 t-overview-round110b t-overview-round120 t-overview-round130 t-overview-round131 t-overview-round150 t-overview-round160 t-overview-round200 t-overview-round210 t-overview-round220 t-overview-round230 t-overview-golden t-overview-golden-std t-overview-round240 t-overview-round250 t-overview-round260 t-overview-round270 t-overview-round280 t-overview-round290 t-overview-studio30 t-overview-studio31 t-overview-studio32 t-overview-studio33 t-overview-studio34 t-overview-studio35 t-overview-studio351 t-overview-studio352 t-overview-studio353 t-overview-studio354 t-overview-studio355 t-overview-studio356 t-overview-studio37 t-overview-studio38 t-overview-studio39 t-overview-studio391 t-overview-uniform t-overview-studio392 t-overview-reread t-overview-studio393 t-overview-studio394 t-overview-studio310-app t-overview-studio310 t-overview-studio3101 t-overview-studio3101-legacy t-overview-studio3102 t-overview-studio3103 t-overview-studio3104 t-overview-studio3105 t-overview-studio3106 t-overview-studio3107 t-overview-ownfolder t-overview-studio3108 t-overview-studio3109 t-overview-rules3109 t-overview-studio3109b t-overview-studio31010 t-overview-studio31011 t-overview-studio31012 t-overview-studio31012b t-overview-studio31012c t-overview-studio31012d t-overview-studio31013 t-overview-studio31014 t-overview-studio31015 t-overview-studio31016 t-overview-studio31017 t-overview-studio31018 t-overview-studio31019 t-overview-studio31020 t-overview-studio31020b t-overview-studio31021 t-overview-studio31022 t-overview-studio31023 t-overview-studio31024 t-overview-studio31026 t-overview-studio31027 t-overview-studio31028 t-overview-studio31029 t-overview-studio31030 t-overview-studio31031 t-overview-studio31040 t-overview-studio31041 t-overview-studio31041b t-overview-studio31042 t-overview-studio31049 t-overview-studio31049col t-overview-studio31053 t-overview-studio31054 t-overview-studio31055 t-overview-studio31056 t-overview-studio31057 t-overview-studio31058 t-overview-studio31059 t-overview-studio31060 t-overview-studio31061 t-overview-studio31062 t-overview-studio31063 t-overview-studio31064 t-overview-studio31065 t-release64 t-release65 t-release66 t-release672 t-release68 t-release68b t-release55"
for n in $SIMPLE; do
  run "$n" "$OUT/shots" "$OUT/shots" &
  while [ "$(jobs -r | wc -l)" -ge 6 ]; do sleep 0.5; done
done
run audit-fuzz 120 &
run audit-narrow-all &
run audit-pdf "$OUT/shots" &
wait
bad=0
for f in "$OUT"/*.txt; do
  n=$(basename "$f" .txt)
  if ! grep -q '^exit 0' "$f" || grep -q '^FAIL' "$f"; then echo "FAILED: $n ($f)"; bad=$((bad+1)); fi
done
echo "$(grep -h '^PASS' "$OUT"/*.txt | wc -l) checks passed, $bad script(s) failed. Output: $OUT"
exit $bad
