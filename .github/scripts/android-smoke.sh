#!/usr/bin/env bash
# Runs inside the Android emulator job: install, launch, deep links, App Links.
set -uo pipefail
pkg=bg.kazanlak365.guide
place=kazanlak-thracian-tomb
mkdir -p shots
fail=0
check() { if eval "$2"; then echo "PASS $1"; else echo "FAIL $1"; fail=1; fi; }
# Normalised RMSE between two screenshots, status bar (clock) cropped off.
rmse() { compare -metric RMSE <(convert "$1" -crop +0+80 +repage png:-) <(convert "$2" -crop +0+80 +repage png:-) null: 2>&1 | sed -E 's/.*\(([0-9.e+-]+)\).*/\1/'; }
differs() { awk -v d="$(rmse "$1" "$2")" 'BEGIN { exit !(d > 0.05) }'; }
same() { awk -v d="$(rmse "$1" "$2")" 'BEGIN { exit !(d < 0.03) }'; }

adb install -r app.apk
check "apk installed" "adb shell pm list packages | grep -q $pkg"

app_foreground() {
  adb shell pidof "$pkg" >/dev/null &&
    adb shell dumpsys window | grep -q "mCurrentFocus.*$pkg"
}
fonts_provider_killed_app() {
  ! adb shell pidof "$pkg" >/dev/null &&
    adb logcat -d | grep -qE "Killing [0-9]+:$pkg.*depends on provider com\\.google\\.android\\.gms/\\.fonts\\.provider\\.FontsProvider"
}
navigation_check() {
  adb shell monkey -p "$pkg" -c android.intent.category.LAUNCHER 1 >/dev/null
  sleep 25
  app_foreground || return 1
  adb exec-out screencap -p > shots/1-launch.png
  adb shell input tap 115 345
  sleep 5
  adb exec-out screencap -p > shots/1-map-tap.png
  app_foreground && differs shots/1-launch.png shots/1-map-tap.png || return 1
  adb shell input tap 45 75
  sleep 5
  adb exec-out screencap -p > shots/1-return-home.png
  app_foreground && same shots/1-launch.png shots/1-return-home.png
}

adb logcat -c
if ! navigation_check; then
  if fonts_provider_killed_app; then
    echo "Android killed the app with its FontsProvider; retrying navigation once"
    adb logcat -d > shots/navigation-retry-logcat.txt
    adb logcat -c
    check "tapping Map and Discover navigates" "navigation_check"
  else
    check "tapping Map and Discover navigates" "false"
  fi
else
  echo "PASS tapping Map and Discover navigates"
fi

adb logcat -d > shots/navigation-logcat.txt
adb logcat -c

adb shell am start -W -a android.intent.action.VIEW -d "kazanlak365://places/$place" $pkg | tee /tmp/deeplink.txt
check "custom scheme link opens app" "grep -q 'Status: ok' /tmp/deeplink.txt"
sleep 8
adb exec-out screencap -p > shots/2-custom-scheme.png
check "custom scheme link shows the place page" "differs shots/1-launch.png shots/2-custom-scheme.png"
# Close the app so the https link below also covers a cold start.
adb shell am force-stop $pkg; sleep 2

adb shell pm verify-app-links --re-verify $pkg
verified=0
for _ in $(seq 1 12); do
  adb shell pm get-app-links $pkg | tee /tmp/applinks.txt
  grep -q 'kazanlak-365.onrender.com: verified' /tmp/applinks.txt && { verified=1; break; }
  sleep 10
done
check "https App Link verified (assetlinks.json)" "[ $verified = 1 ]"

adb shell am start -W -a android.intent.action.VIEW -d "https://kazanlak-365.onrender.com/places/$place" | tee /tmp/applink.txt
check "https link handled by app" "grep -q 'Activity: $pkg' /tmp/applink.txt"
# Cold start: poll until the place page has rendered.
wait_for_app_link_page() {
  for _ in $(seq 1 10); do
    sleep 3
    adb exec-out screencap -p > shots/3-app-link.png
    if same shots/2-custom-scheme.png shots/3-app-link.png && app_foreground; then
      sleep 3
      app_foreground && return 0
    fi
    adb shell pidof "$pkg" >/dev/null || return 1
  done
  return 1
}
if wait_for_app_link_page; then
  echo "PASS https link (cold start) stays on the place page"
elif fonts_provider_killed_app; then
  echo "Android killed the app with its FontsProvider; retrying the cold App Link once"
  adb logcat -d > shots/applink-retry-logcat.txt
  adb logcat -c
  adb shell am start -W -a android.intent.action.VIEW -d "https://kazanlak-365.onrender.com/places/$place" | tee /tmp/applink-retry.txt
  check "https link (cold start) stays on the place page" "wait_for_app_link_page"
else
  check "https link (cold start) stays on the place page" "false"
fi

check "still running after links" "adb shell pidof $pkg >/dev/null"
adb logcat -d > shots/logcat.txt
check "no app crash in logcat" "! grep -A1 'FATAL EXCEPTION' shots/logcat.txt | grep -q 'Process: $pkg' && ! grep -qE 'ANR in $pkg|Fatal signal.*zanlak365' shots/logcat.txt"

adb uninstall $pkg
exit $fail
