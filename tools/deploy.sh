#!/bin/bash
# Package + install opentube-tv on the Frame (verified pipeline from
# ~/Projects/tizen-ma/DEPLOY.md: homelab_tv cert profile, vd_appinstall).
set -euo pipefail
PKG=otvtv00001
TV=${TV:-192.168.31.112:26101}
SDB=~/Projects/tizen-ma/studio/tools/sdb
TIZEN=~/Projects/tizen-ma/studio/tools/ide/bin/tizen.sh
OUT=/tmp/opencode/otx-tv-pkg

rm -rf "$OUT" && mkdir -p "$OUT"
# wgt root = the app files (config.xml + index.html + css/ + js/ + icon.png)
cd "$(dirname "$0")/.."
cp config.xml index.html icon.png "$OUT/"
cp -r css js "$OUT/"

"$TIZEN" package -t wgt -s homelab_tv -- "$OUT"

$SDB connect "$TV" || true
WGT=$(ls "$OUT"/*.wgt | head -1)
$SDB push "$WGT" /home/owner/share/tmp/sdk_tools/tmp/opentubetv.wgt
$SDB shell "0 vd_appinstall $PKG /home/owner/share/tmp/sdk_tools/tmp/opentubetv.wgt"
$SDB shell "0 execute $PKG.OpenTubeTV"
