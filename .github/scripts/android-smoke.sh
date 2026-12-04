#!/usr/bin/env bash
# Runs inside the Android emulator job: install, launch, deep links, App Links.
set -uo pipefail
pkg=bg.kazanlak365.guide
place=kazanlak-thracian-tomb
mkdir -p shots
fail=0
check() { if eval "$2"; then echo "PASS $1"; else echo "FAIL $1"; fail=1; fi; }
on_screen() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb shell cat /sdcard/ui.xml | grep -q "$1"; }

adb install -r app.apk
check "apk installed" "adb shell pm list packages | grep -q $pkg"

adb logcat -c
adb shell monkey -p $pkg -c android.intent.category.LAUNCHER 1 >/dev/null
sleep 25
check "app running after launch" "adb shell pidof $pkg >/dev/null"
adb exec-out screencap -p > shots/1-launch.png

adb shell am start -W -a android.intent.action.VIEW -d "kazanlak365://places/$place" $pkg | tee /tmp/deeplink.txt
check "custom scheme link opens app" "grep -q 'Status: ok' /tmp/deeplink.txt"
sleep 8
adb exec-out screencap -p > shots/2-custom-scheme.png
check "custom scheme link shows the place page" "on_screen 'Казанлъшка тракийска гробница'"
adb shell input keyevent KEYCODE_BACK; sleep 3

adb shell pm verify-app-links --re-verify $pkg
verified=0
for _ in $(seq 1 12); do
  adb shell pm get-app-links $pkg | tee /tmp/applinks.txt
  grep -q 'kazanlak-365.onrender.com: verified' /tmp/applinks.txt && { verified=1; break; }
  sleep 10
done
check "https App Link verified (assetlinks.json)" "[ $verified = 1 ]"

adb shell am start -W -a android.intent.action.VIEW -d "https://kazanlak-365.onrender.com/places/$place" | tee /tmp/applink.txt
sleep 8
check "https link handled by app" "adb shell dumpsys activity activities | grep -E 'mResumedActivity|topResumedActivity' | grep -q $pkg"
adb exec-out screencap -p > shots/3-app-link.png
check "https link shows the place page" "on_screen 'Казанлъшка тракийска гробница'"

check "still running after links" "adb shell pidof $pkg >/dev/null"
adb logcat -d > shots/logcat.txt
check "no crash in logcat" "! grep -E 'FATAL EXCEPTION|ANR in $pkg' shots/logcat.txt"

adb uninstall $pkg
exit $fail
