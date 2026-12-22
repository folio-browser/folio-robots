"""How many trackers get an answer from the browser? trackers.py NAME, env FOLIO = path of the program. Opens the same real sites with a new empty
profile and default settings, and counts every request that reached the network. What is a tracker comes from Disconnect's public list."""
import json, os, shutil, socket, subprocess, sys, time, urllib.request
NAME = sys.argv[1]; EXE = os.environ["FOLIO"]; PROF = os.path.abspath("profile"); OUT = os.path.abspath("out"); os.makedirs(OUT, exist_ok=True); PORT = 2828
SITES = ["www.cnn.com", "www.theguardian.com", "www.dailymail.co.uk", "www.forbes.com", "weather.com", "www.imdb.com", "www.independent.co.uk", "www.usatoday.com", "www.bbc.com", "www.espn.com", "www.ebay.com", "www.speedtest.net"]
class M:
    def __init__(s):
        t = time.time()
        while True:
            try: s.s = socket.create_connection(("127.0.0.1", PORT), timeout=200); s.recv(); break
            except (OSError, EOFError):
                if time.time() - t > 90: raise
                time.sleep(1)
        s.i = 1; s.call("WebDriver:NewSession", {"capabilities": {}}); s.call("WebDriver:SetTimeouts", {"script": 180000}); s.call("Marionette:SetContext", {"value": "chrome"})
    def recv(s):
        b = b""
        while b":" not in b:
            c = s.s.recv(1)
            if not c: raise EOFError
            b += c
        n, d = b.split(b":", 1); n = int(n)
        while len(d) < n:
            c = s.s.recv(n - len(d))
            if not c: raise EOFError
            d += c
        return json.loads(d)
    def call(s, name, p=None):
        b = json.dumps([0, s.i, name, p or {}]).encode(); s.s.sendall(str(len(b)).encode() + b":" + b); s.i += 1
        while True:
            r = s.recv()
            if r[0] == 1:
                if r[2]: raise RuntimeError(json.dumps(r[2])[:400])
                return r[3]
    def js(s, c): return s.call("WebDriver:ExecuteAsyncScript", {"script": "const done=arguments[arguments.length-1];(async()=>{const w=Services.wm.getMostRecentWindow('navigator:browser'),g=w.gBrowser,Z=t=>new Promise(r=>w.setTimeout(r,t));" + c + "\n})().then(v=>done(v===undefined?null:v),e=>done('ERR '+e))", "args": []})["value"]
raw = json.load(urllib.request.urlopen("https://raw.githubusercontent.com/disconnectme/disconnect-tracking-protection/master/services.json"))
BAD = {}
for cat, L in raw["categories"].items():
    if cat in ("Content",): continue
    for e in L:
        for who, x in e.items():
            for v in x.values():
                if isinstance(v, list):
                    for d in v: BAD[d] = who
def tracker(h):
    p = h.split(".")
    return next((BAD[".".join(p[i:])] for i in range(len(p) - 1) if ".".join(p[i:]) in BAD), None)
shutil.rmtree(PROF, ignore_errors=True); os.makedirs(PROF)
U = {"marionette.port": PORT, "remote.prefs.recommended": False, "folio.welcome.completed": True, "app.update.enabled": False, "folio.updates.check": False, "browser.shell.checkDefaultBrowser": False, "browser.aboutwelcome.enabled": False, "datareporting.policy.dataSubmissionEnabled": False, "folio.seethrough": False, "media.volume_scale": "0.0"}
open(PROF + "/user.js", "w").write("".join(f"user_pref({json.dumps(k)}, {json.dumps(v)});\n" for k, v in U.items()))
p = subprocess.Popen([EXE, "-no-remote", "-profile", PROF, "--marionette", "--remote-allow-system-access"], env=dict(os.environ, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS="1", GDK_BACKEND="x11"), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
m = M(); time.sleep(40)   # block lists get ready
print("prepared", m.js("w.__h=[]; const o={observe(c){try{c.QueryInterface(Ci.nsIHttpChannel); const l=c.loadInfo; w.__h.push([c.URI.host, l.browsingContext?.top?.currentWindowGlobal?.documentURI?.host||'']);}catch(e){}}}; w.__o=o; for(const t of ['http-on-examine-response','http-on-examine-merged-response']) Services.obs.addObserver(o,t); return Services.appinfo.name+' '+Services.appinfo.version+' '+Services.appinfo.appBuildID+' tp='+Services.prefs.getStringPref('browser.contentblocking.category','')"))
R = {"browser": NAME, "sites": {}}
for s in SITES:
    title = m.js("w.__h.length=0; const t=g.addTrustedTab('https://%s/'); g.selectedTab=t; await Z(14000); return t.label" % s)
    hits = json.loads(m.js("return JSON.stringify(w.__h)")); m.js("while(g.tabs.length>1) g.removeTab(g.tabs[0],{animate:false}); return 1")
    # the site's own company is not a third-party tracker on its own page
    own = tracker(s); bad = [tracker(h) for h, top in hits if tracker(h) and tracker(h) != own and not h.endswith(".".join(s.split(".")[-2:]))]
    R["sites"][s] = {"title": title, "requests": len(hits), "tracker_requests": len(bad), "companies": sorted(set(bad))}
    print(f"{s:28} all {len(hits):4}  tracker {len(bad):4}  companies {len(set(bad)):3}  {str(title)[:40]}", flush=True)
C = json.loads(m.js("return JSON.stringify(Services.cookies.cookies.map(c=>[c.host.replace(/^\\./,''),!!c.originAttributes.partitionKey]))"))
bad = [(h, part) for h, part in C if tracker(h)]
R["cookies"] = {"all": len(C), "from_trackers": len(bad), "from_trackers_shared_between_sites": sum(1 for _, x in bad if not x)}
R["total"] = {k: sum(x[k] for x in R["sites"].values()) for k in ("requests", "tracker_requests")}; R["companies"] = sorted({c for x in R["sites"].values() for c in x["companies"]})
print(json.dumps({k: R[k] for k in ("browser", "total", "cookies", "companies")})); json.dump(R, open(OUT + "/trackers.json", "w"), indent=1); p.kill()
