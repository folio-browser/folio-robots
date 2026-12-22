"""One Folio robot. robot.py settings PANE[,PANE] | tabs SEED SECONDS | restart SEED.   env FOLIO = path of the program.
Runs on GitHub's computers (Windows and Linux). Everything is a new empty profile and nothing goes to the internet."""
import base64, glob, json, os, platform, shutil, socket, subprocess, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.abspath("out"); os.makedirs(OUT, exist_ok=True)
WIN = platform.system() == "Windows"; EXE = os.environ["FOLIO"]; PROF = os.path.abspath("profile"); PORT = 2828
PREFS = {"folio.welcome.completed": True, "app.update.enabled": False, "app.update.auto": False, "folio.updates.check": False, "folio.mods.url": "http://127.0.0.1:9/", "alerts.useSystemBackend": False,
         "browser.shell.checkDefaultBrowser": False, "browser.warnOnQuit": False, "browser.tabs.warnOnClose": False, "browser.startup.page": 3, "folio.newtab.cards": '{"phone":"done","discord":"done","kofi":"done"}',
         # nothing may leave the computer: every address except this one goes to a closed door
         "browser.sessionstore.interval.idle": 30000, "network.proxy.type": 1, "network.proxy.http": "127.0.0.1", "network.proxy.http_port": 9, "network.proxy.ssl": "127.0.0.1", "network.proxy.ssl_port": 9, "network.proxy.no_proxies_on": "127.0.0.1", "network.proxy.allow_hijacking_localhost": False}
class Page(BaseHTTPRequestHandler):
    def do_GET(s):
        b = f"<!doctype html><title>Page {s.path[3:]}</title><h1>{s.path}</h1>".encode(); s.send_response(200); s.send_header("Content-Type", "text/html"); s.send_header("Content-Length", str(len(b))); s.end_headers(); s.wfile.write(b)
    def log_message(s, *a): pass
class Marionette:
    def __init__(s, wait=90):
        t = time.time()
        while True:
            try: s.s = socket.create_connection(("127.0.0.1", PORT), timeout=420); s.recv(); break
            except (OSError, EOFError):
                if time.time() - t > wait: raise RuntimeError("Folio did not start")
                time.sleep(1)
        s.i = 1; s.call("WebDriver:NewSession", {"capabilities": {}}); s.call("WebDriver:SetTimeouts", {"script": 400000}); s.call("Marionette:SetContext", {"value": "chrome"})
    def recv(s):
        b = b""
        while b":" not in b:
            c = s.s.recv(1)
            if not c: raise EOFError("Folio closed the connection")
            b += c
        n, d = b.split(b":", 1); n = int(n)
        while len(d) < n:
            c = s.s.recv(n - len(d))
            if not c: raise EOFError("Folio closed the connection")
            d += c
        return json.loads(d)
    def call(s, name, p=None):
        b = json.dumps([0, s.i, name, p or {}]).encode(); s.s.sendall(str(len(b)).encode() + b":" + b); s.i += 1
        while True:
            r = s.recv()
            if r[0] == 1:
                if r[2]: raise RuntimeError(json.dumps(r[2])[:600])
                return r[3]
    def js(s, code): return s.call("WebDriver:ExecuteAsyncScript", {"script": "const done=arguments[arguments.length-1];(async()=>{" + code + "\n})().then(v=>done(v===undefined?null:v),e=>done('ERR '+e+' '+e.stack))", "args": []})["value"]
    def shot(s, n):
        try: open(f"{OUT}/{n}.png", "wb").write(base64.b64decode(s.call("WebDriver:TakeScreenshot", {"full": False})["value"]))
        except Exception as e: print("no picture:", e)
proc = None
def start(fresh=False):
    global proc
    if fresh: shutil.rmtree(PROF, ignore_errors=True)
    os.makedirs(PROF, exist_ok=True)
    p = dict(PREFS); p["marionette.port"] = PORT; p["remote.prefs.recommended"] = False
    if not WIN: p["folio.seethrough"] = False
    open(PROF + "/user.js", "w").write("".join(f"user_pref({json.dumps(k)}, {json.dumps(v)});\n" for k, v in p.items()))
    env = dict(os.environ, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS="1")
    if not WIN: env.update(GDK_BACKEND="x11", MOZ_ENABLE_WAYLAND="0", **{f"XDG_{k}_HOME": os.path.abspath("xdg/" + k.lower()) for k in ("CONFIG", "DATA", "CACHE", "STATE")})
    proc = subprocess.Popen([EXE, "-no-remote", "-profile", PROF, "--marionette", "--remote-allow-system-access"], env=env, stdout=open(OUT + "/folio.log", "a"), stderr=subprocess.STDOUT)
    m = Marionette(); time.sleep(4); return m
def kill():
    if WIN: subprocess.run(["taskkill", "/F", "/T", "/IM", "folio.exe"], capture_output=True)
    else: proc.kill()
    time.sleep(3)
def load(f, **k):
    t = open(f"{HERE}/{f}", encoding="utf-8").read()
    for a, b in k.items(): t = t.replace("@" + a + "@", str(b))
    return t
def main():
    kind, *a = sys.argv[1:]; R = {"robot": " ".join(sys.argv[1:]), "system": platform.system(), "crash": None, "results": []}
    threading.Thread(target=ThreadingHTTPServer(("127.0.0.1", 8099), Page).serve_forever, daemon=True).start()
    try:
        if kind == "settings":
            for pane in a[0].split(","):
                m = start(fresh=True); R["build"] = m.js("return Services.appinfo.appBuildID"); r = m.js(load("settings.js", PANE=pane)); m.shot("settings-" + pane)
                R["results"].append(json.loads(r) if r.startswith("{") else {"pane": pane, "robot_error": r}); kill()
        elif kind == "tabs":
            m = start(fresh=True); R["build"] = m.js("return Services.appinfo.appBuildID"); left = int(a[1]); seed = int(a[0]); round_ = 0
            while left > 0:
                r = m.js(load("tabs.js", SEED=seed * 1000 + round_, SECONDS=min(left, 100))); left -= 100; round_ += 1
                r = json.loads(r) if r.startswith("{") else {"robot_error": r}; m.shot(f"tabs-{round_}")
                if "tabs" in r and round_ % 2 == 0:   # every second round: pull the plug, open again, count the tabs
                    r['save_every_ms'] = m.js("return Services.prefs.getIntPref('browser.sessionstore.interval')"); time.sleep(40)  # Folio saves every 30 s: a person's tabs have settled by then
                    r["saved_seconds_before_plug"] = [round(time.time() - os.path.getmtime(f)) for f in glob.glob(PROF + "/sessionstore-backups/recovery.jsonlz4")]
                    before = sorted(map(tuple, r["tabs"])); kill(); m = start(); time.sleep(6)
                    after = json.loads(m.js("const w=Services.wm.getMostRecentWindow('navigator:browser'),S=w.FolioSidebar;const T=S.liveTabs().filter(t=>/8099/.test(w.SessionStore.getTabState(t)));const st=w.__tabs={n:%d,want:new Map(),closed:0};for(const t of T){const n=+w.SessionStore.getTabState(t).match(/8099\\/p\\/(\\d+)/)[1];t._robot=n;st.want.set(n,S.tabSpace(t));}return JSON.stringify(T.map(t=>['http://127.0.0.1:8099/p/'+t._robot,S.tabSpace(t),S.tabFolder(t)]))" % (r["opened"] + 1)))
                    after = sorted(map(tuple, after)); num = lambda L: {x[0]: x[1:] for x in L if "8099" in x[0]}; b, c = num(before), num(after)
                    r["restart"] = {"before": len(b), "after": len(c), "lost": sorted(set(b) - set(c))[:20], "extra": sorted(set(c) - set(b))[:20], "moved": [[u, b[u], c[u]] for u in b if u in c and b[u] != c[u]][:20]}; m.shot(f"after-restart-{round_}")
                r.pop("tabs", None); R["results"].append(r)
            kill()
    except Exception as e:
        R["crash"] = f"{type(e).__name__}: {e}"[:600]; R["exit"] = proc.poll() if proc else None
        try: kill()
        except Exception: pass
    json.dump(R, open(OUT + "/report.json", "w"), indent=1); print(json.dumps(R, indent=1)[:6000])
main()
