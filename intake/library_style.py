"""Shared look for the English and Hebrew recipe libraries.

Both generate_recipe_card.py and generate_library_he.py import CSS and JS from
here so the two pages stay one design: light/dark aware, compact cards with the
numbers up front and ingredients/steps/notes folded into <details>.
"""

FONT_LINK = ("<link rel='preconnect' href='https://fonts.googleapis.com'>"
             "<link rel='preconnect' href='https://fonts.gstatic.com' crossorigin>"
             "<link href='https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;700;800&display=swap' rel='stylesheet'>")

CSS = """
:root{color-scheme:light dark;
 --bg:light-dark(#ffffff,#121416);--card:light-dark(#ffffff,#1a1d20);--ink:light-dark(#1b1d1f,#eceae6);
 --mute:light-dark(#62676d,#9ca2a8);--line:light-dark(#e6e3de,#2b2f33);--soft:light-dark(#f5f3ef,#202428);
 --acc:light-dark(#d8432a,#ff6b4f);--sup:light-dark(#2f6b45,#6fcf8f);--warn:light-dark(#a86a00,#f0b64a);--bad:light-dark(#b3261e,#ff7a70)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Rubik,system-ui,-apple-system,"Segoe UI",Arial,sans-serif;overflow-x:clip}
a{color:var(--acc)}
.top{background:var(--acc);color:#fff;padding:28px 16px 22px}
.top h1{margin:0 auto;max-width:1040px;font-size:clamp(32px,6vw,48px);line-height:1.05;font-weight:800}
.top p{margin:8px auto 0;max-width:1040px;font-size:16px;opacity:.92}
.bar{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:1px solid var(--line)}
.bar .in{max-width:1040px;margin:0 auto;padding:10px 16px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
#q{flex:1 1 220px;font:inherit;font-size:16px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--ink);min-height:44px}
.chips{display:flex;gap:6px;overflow-x:auto;flex:1 1 100%;padding-bottom:2px}
.chip{flex:none;font:inherit;font-size:14px;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:999px;padding:8px 14px;min-height:40px;cursor:pointer}
.chip[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.chip.rot[aria-pressed=true]{background:var(--sup);border-color:var(--sup);color:#fff}
.chip small{opacity:.7;margin-inline-start:4px}
:focus-visible{outline:3px solid var(--acc);outline-offset:2px}
main{max-width:1040px;margin:0 auto;padding:8px 16px 48px}
h2.sec{font-size:22px;margin:30px 0 10px;display:flex;gap:8px;align-items:baseline}
h2.sec small{font-size:14px;color:var(--mute);font-weight:400}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:12px}
.rc{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px;display:flex;flex-direction:column;gap:10px}
.rc.on{border-inline-start:5px solid var(--sup)}
.rc h3{margin:0;font-size:18px;line-height:1.25}
.rc h3 a{color:inherit;text-decoration:none}
.meta{font-size:13px;color:var(--mute);display:flex;flex-wrap:wrap;gap:4px 10px}
.meta .rot{color:var(--sup);font-weight:700}
.mac{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;text-align:center}
.mac div{background:var(--soft);border-radius:8px;padding:6px 2px}
.mac b{display:block;font-size:17px;line-height:1.2}
.mac b.k{color:var(--acc)}
.mac span{font-size:12px;color:var(--mute)}
.per{font-size:13px;color:var(--mute)}
.sc{font-size:13px;display:flex;gap:12px}
.sc b{font-weight:700}.s-good{color:var(--sup)}.s-mid{color:var(--warn)}.s-low{color:var(--bad)}
details{border-top:1px solid var(--line);padding-top:8px}
summary{cursor:pointer;font-weight:500;font-size:15px;min-height:32px;list-style-position:inside}
summary::marker{color:var(--acc)}
.cook{display:grid;gap:12px;margin-top:8px}
@media(min-width:700px){.wide .cook{grid-template-columns:minmax(0,2fr) minmax(0,3fr)}}
h4{margin:6px 0;font-size:13px;color:var(--mute);font-weight:500}
ul.ing{list-style:none;margin:0;padding:0;font-size:14px}
ul.ing li{display:flex;justify-content:space-between;gap:10px;padding:4px 0;border-bottom:1px dashed var(--line)}
ul.ing .q{color:var(--mute);text-align:end;flex:none;max-width:45%}
ul.ing em{display:block;font-style:normal;font-size:12px;color:var(--mute)}
ol.st{margin:0;padding-inline-start:20px;font-size:14px}
ol.st li{margin:4px 0}
.notes{display:grid;gap:12px;margin-top:8px;font-size:14px}
.notes h5{margin:0 0 4px;font-size:14px}
.notes ul{margin:4px 0;padding-inline-start:18px}
.notes .v{margin:0 0 4px}
.notes .fl{color:var(--warn)}
.copy{font:inherit;font-size:13px;border:1px solid var(--line);background:var(--soft);color:var(--ink);border-radius:8px;padding:8px 12px;min-height:40px;cursor:pointer}
.tm{font-size:13px;background:var(--soft);border-radius:8px;padding:8px 10px}
.idx{margin-top:14px}
.idx ul{columns:2 260px;padding-inline-start:18px;font-size:14px}
.empty{display:none;color:var(--mute);padding:30px 0;text-align:center}
.foot{max-width:1040px;margin:0 auto;padding:0 16px 30px;font-size:13px;color:var(--mute)}
@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}
"""

# Filtering: search text, meal-type chip, in-rotation toggle. Copy buttons copy
# the nearest [data-copy] block (used for the her_preconception handoff).
JS = """
<script>
{
const cards=[...document.querySelectorAll('.rc')],secs=[...document.querySelectorAll('section[data-type]')];
let type='all',rot=false,q='';
const apply=()=>{let shown=0;
 cards.forEach(c=>{const ok=(type==='all'||c.dataset.type===type)&&(!rot||c.dataset.rot==='1')&&(!q||c.dataset.name.includes(q));c.hidden=!ok;if(ok)shown++;});
 secs.forEach(s=>{s.hidden=!s.querySelector('.rc:not([hidden])');});
 document.querySelector('.empty').style.display=shown?'none':'block';};
document.querySelectorAll('.chip[data-type]').forEach(b=>b.addEventListener('click',()=>{type=b.dataset.type;
 document.querySelectorAll('.chip[data-type]').forEach(x=>x.setAttribute('aria-pressed',x===b));apply();}));
const r=document.querySelector('.chip.rot');r.addEventListener('click',()=>{rot=!rot;r.setAttribute('aria-pressed',rot);apply();});
document.getElementById('q').addEventListener('input',e=>{q=e.target.value.trim().toLowerCase();apply();});
document.querySelectorAll('.copy').forEach(b=>b.addEventListener('click',async()=>{
 const t=b.closest('[data-copy]').innerText.replace(b.innerText,'').trim();const old=b.innerText;
 try{await navigator.clipboard.writeText(t);b.innerText=b.dataset.ok;}catch(e){b.innerText=b.dataset.fail;}
 setTimeout(()=>b.innerText=old,1600);}));
if(location.hash){const d=document.querySelector(location.hash+' details');if(d)d.open=true;}
}
</script>
"""


def score_cls(s):
    if s is None:
        return ""
    return "s-good" if s >= 7 else "s-mid" if s >= 4 else "s-low"


def fmt(v):
    if v is None:
        return "–"
    return f"{round(v):g}" if abs(v) >= 10 else f"{round(v, 1):g}"
