#!/bin/bash
# Opens Folio on this distro with a window, asks it who it is, loads a page. Exit 1 if anything fails.
set -e; . /etc/os-release; echo "== $PRETTY_NAME, $(ldd --version 2>/dev/null | head -1)"
if command -v apt-get >/dev/null; then export DEBIAN_FRONTEND=noninteractive; apt-get update -qq; apt-get install -y -qq xvfb xauth xz-utils python3 libgtk-3-0 libasound2 libdbus-1-3 >/dev/null 2>&1 || apt-get install -y -qq xvfb xauth xz-utils python3 libgtk-3-0t64 libasound2t64 libdbus-1-3 >/dev/null
elif command -v dnf >/dev/null; then dnf -y -q install xorg-x11-server-Xvfb xz tar python3 gtk3 alsa-lib dbus-libs >/dev/null
else zypper -q -n install xorg-x11-server-Xvfb xz tar gzip python3 libgtk-3-0 libasound2 libdbus-1-3 >/dev/null; fi
mkdir -p /t/p /t/x; tar -xJf Folio-linux-x86_64.tar.xz -C /t; export HOME=/t/x MOZ_ENABLE_WAYLAND=0 GDK_BACKEND=x11 DISPLAY=:9 MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1
echo 'user_pref("folio.ai.marionette", true); user_pref("marionette.port", 2828); user_pref("folio.welcome.completed", true); user_pref("remote.prefs.recommended", false); user_pref("app.update.enabled", false); user_pref("alerts.useSystemBackend", false);' > /t/p/user.js
Xvfb :9 -screen 0 1280x800x24 >/dev/null 2>&1 & sleep 2
/t/folio/firefox --marionette --remote-allow-system-access --no-remote --profile /t/p about:blank > /t/log 2>&1 & P=$!
python3 - <<'P' || { tail -5 /t/log; exit 1; }
import socket, json, time
for _ in range(80):
    try: s = socket.create_connection(("127.0.0.1", 2828), 5); break
    except OSError: time.sleep(.5)
else: raise SystemExit("FOLIO DID NOT START")
s.settimeout(60)
def rd():
    n = b""
    while (c := s.recv(1)) != b":":
        if not c: raise SystemExit("closed")
        n += c
    b = b""
    while len(b) < int(n): b += s.recv(int(n) - len(b))
    return json.loads(b)
rd(); i = 0
def c(m, p):
    global i; i += 1; d = json.dumps([0, i, m, p]).encode(); s.sendall(str(len(d)).encode() + b":" + d); r = rd()
    if r[2]: raise SystemExit(str(r[2])[:400])
    return r[3]
c("WebDriver:NewSession", {}); time.sleep(4)
c("Marionette:SetContext", {"value": "chrome"})
r = c("WebDriver:ExecuteAsyncScript", {"scriptTimeout": 40000, "args": [], "script": """const cb=arguments[arguments.length-1], w=Services.wm.getMostRecentWindow("navigator:browser"); const t=w.gBrowser.addTrustedTab("https://example.com/"); w.gBrowser.selectedTab=t; w.setTimeout(()=>cb(Services.appinfo.appBuildID+" | sidebar rows "+w.document.querySelectorAll(".folio-side-tab").length+" | page: "+t.linkedBrowser.contentTitle),9000);"""})
print("OPENS:", r["value"]); assert "Example Domain" in r["value"], "page did not load"
P
kill $P; echo "PASS $PRETTY_NAME"
