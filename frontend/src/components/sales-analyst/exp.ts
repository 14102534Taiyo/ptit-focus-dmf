// Generated from the approved mockup reports/Sales_crude_export_mockup.html (built by build4.py).
// The drawing code is kept as written in the mockup so the page matches it; see SalesAnalystView.tsx.
/* eslint-disable */
// @ts-nocheck
export const css = ".sa-root *{box-sizing:border-box;min-width:0}\n.sa-root{margin:0;background:#F4F5F7;color:#111827;font:15px/1.55 var(--ff-plex),system-ui,sans-serif}\n.sa-root .w{max-width:1280px;margin:0 auto;padding:28px 24px 56px;display:flex;flex-direction:column;gap:22px}\n.sa-root .card{background:#fff;border:1px solid #E5E7EB;border-radius:16px;padding:24px}\n.sa-root h1{font-size:26px;line-height:1.35;margin:6px 0 8px}\n.sa-root h2{font-size:18px;margin:0}\n.sa-root .sub{font-size:14px;color:#4B5563;margin:4px 0 14px}\n.sa-root .num{font-variant-numeric:tabular-nums}\n.sa-root .mute{color:#4B5563}\n.sa-root .up{color:#166534}\n.sa-root .down{color:#B91C1C}\n.sa-root .seg{display:inline-flex;background:#fff;border:1px solid #D1D5DB;border-radius:10px;padding:3px;gap:2px}\n.sa-root .seg button{min-height:40px;border:0;border-radius:8px;background:none;font:inherit;font-weight:600;color:#374151;padding:0 14px;cursor:pointer}\n.sa-root .seg button[aria-pressed=true]{background:#111827;color:#fff}\n.sa-root select{min-height:44px;border:1px solid #D1D5DB;border-radius:10px;padding:0 12px;font:inherit;background:#fff}\n.sa-root button:focus-visible,.sa-root select:focus-visible,.sa-root summary:focus-visible,.sa-root [tabindex]:focus-visible{outline:3px solid #2BA3B4;outline-offset:2px}\n.sa-root .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:16px}\n.sa-root .kpi{border:1px solid #E5E7EB;border-radius:12px;padding:14px 16px}\n.sa-root .kt{font-size:13px;color:#4B5563;font-weight:600}\n.sa-root .kv{font-size:26px;font-weight:700;line-height:1.25;margin-top:2px}\n.sa-root .ku{font-size:13px;color:#4B5563}\n.sa-root .legend{display:flex;flex-wrap:wrap;gap:16px;font-size:13px;color:#374151;margin-top:10px}\n.sa-root .legend span{display:inline-flex;align-items:center;gap:6px}\n.sa-root .sw{width:14px;height:14px;border-radius:3px;display:inline-block}\n.sa-root .cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:22px}\n@media(max-width:960px){.sa-root .cols{grid-template-columns:1fr}}\n.sa-root table{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}\n.sa-root th{font-size:13px;font-weight:600;color:#4B5563;text-align:left;padding:8px 10px;border-bottom:2px solid #111827;vertical-align:bottom}\n.sa-root td{padding:8px 10px;border-bottom:1px solid #E5E7EB}\n.sa-root .r{text-align:right}\n.sa-root tfoot td{font-weight:700;border-top:2px solid #111827;border-bottom:0}\n.sa-root .scroll{overflow-x:auto}\n.sa-root .fc{display:grid;grid-template-columns:150px minmax(0,1fr) 92px 92px 92px;gap:10px;align-items:center;font-size:13px;padding:5px 0;border-bottom:1px solid #F1F2F4}\n.sa-root .fc.h{font-weight:600;color:#4B5563;border-bottom:2px solid #111827}\n.sa-root .fc .tr{height:16px;position:relative}\n.sa-root .fc .tr:before{content:'';position:absolute;left:50%;top:-5px;bottom:-5px;width:1px;background:#9CA3AF}\n.sa-root .fc .tr b{position:absolute;top:0;bottom:0;background:#334155}\n.sa-root .fc .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.sa-root .dots i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:3px}\n@media(max-width:640px){.sa-root .kpis{grid-template-columns:1fr 1fr}\n.sa-root .kv{font-size:21px}}\n@media(max-width:700px){.sa-root .fc{grid-template-columns:110px minmax(0,1fr) 80px}\n.sa-root .fc .opt{display:none}\n.sa-root h1{font-size:21px}}\n.sa-root .sm{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}\n@media(max-width:960px){.sa-root .sm{grid-template-columns:1fr}}\n.sa-root .sm h3{font-size:14px;margin:0 0 2px;display:flex;align-items:center;gap:6px}\n.sa-root .tip{position:fixed;pointer-events:none;background:#111827;color:#fff;font-size:13px;line-height:1.45;padding:8px 10px;border-radius:8px;max-width:280px;z-index:10;display:none;box-shadow:0 4px 14px rgba(0,0,0,.18)}\n.sa-root .flag{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:10px;background:#FEF3C7;border:1px solid #FCD34D;font-size:14px;margin-top:8px}\n.sa-root .flag.ok{background:#F0FDF4;border-color:#BBF7D0}\n.sa-root .flag b.ic{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:#92400E;color:#fff;font-size:13px}\n.sa-root .flag.ok b.ic{background:#166534}\n.sa-root details summary{cursor:pointer;font-weight:600;font-size:14px;color:#1F5FBF;min-height:36px;display:flex;align-items:center}\n.sa-root .note{font-size:13px;color:#4B5563;margin-top:10px}\n.sa-root .mock{font-size:12px;font-weight:700;letter-spacing:.08em;color:#92400E;background:#FEF3C7;border-radius:6px;padding:2px 8px;display:inline-block}\n.sa-root .cal{border-collapse:separate;border-spacing:2px;font-size:12px}\n.sa-root .cal th,.sa-root .cal td{padding:4px 6px;border:0;text-align:center;white-space:nowrap}\n.sa-root .cal th{border-bottom:0;font-weight:600}\n.sa-root .cal td.nm,.sa-root .cal th.nm{text-align:left;position:sticky;left:0;background:#fff;z-index:1}\n.sa-root .cal td.c{min-width:34px;padding:4px 2px;border-radius:4px}\n.sa-root .cal td.t{font-weight:700;text-align:right}\n.sa-root h1,.sa-root h2,.sa-root h3{font-weight:700}\n@media print{body *{visibility:hidden}.sa-root,.sa-root *{visibility:visible}.sa-root{position:absolute;left:0;top:0;width:100%}}";
export const html = "\n<div class=\"w\">\n  <div style=\"display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:12px\">\n    <div>\n      <div style=\"font-size:12px;font-weight:700;letter-spacing:.12em;color:#1F5FBF;margin-top:8px\">PTIT FOCUS STATISTICS · น้ำมันดิบ ขายในประเทศเทียบส่งออก</div>\n      <div class=\"mute\" style=\"font-size:14px\">ยอดขายจากกรมเชื้อเพลิงธรรมชาติ (DMF) · ส่งออกจากตารางส่งออกท้ายไฟล์ DMF · ในประเทศ = ยอดขายรวม − ส่งออก</div>\n    </div>\n  </div>\n\n  <section class=\"card\" aria-labelledby=\"hd\">\n    <div class=\"mute\" style=\"font-size:14px\" id=\"period\"></div>\n    <h1 id=\"hd\"></h1>\n    <p id=\"say\" style=\"margin:0\"></p>\n    <div class=\"kpis\" id=\"kpis\"></div>\n  </section>\n\n  <section class=\"card\" aria-labelledby=\"s2h\">\n    <h2 id=\"s2h\">ขายในประเทศและส่งออก รายเดือน 24 เดือน</h2>\n    <p class=\"sub\">พันบาร์เรลต่อเดือน · การส่งออกเกิดเป็นบางเดือน ทีละหลายแสนบาร์เรล จึงดูรายเดือนแทนค่าต่อวัน</p>\n    <div id=\"s2\"></div>\n    <div id=\"s2l\"></div>\n    <details style=\"margin-top:8px\"><summary>ดูเป็นตาราง</summary><div id=\"s2t\"></div></details>\n  </section>\n\n  <div class=\"cols\">\n    <section class=\"card\" aria-labelledby=\"s3h\">\n      <h2 id=\"s3h\">ราคาเฉลี่ย ส่งออกเทียบขายในประเทศ</h2>\n      <p class=\"sub\">บาท/บาร์เรล = มูลค่า ÷ ปริมาณ · จุดเข้ม = เดือนที่มีส่งออก</p>\n      <div id=\"s3\"></div>\n      <div id=\"s3l\"></div>\n      <p class=\"note\" id=\"s3n\"></p>\n    </section>\n    <section class=\"card\" aria-labelledby=\"s4h\">\n      <h2 id=\"s4h\">ส่งออกเป็นสัดส่วนเท่าไรของน้ำมันดิบ รายปี</h2>\n      <p class=\"sub\" id=\"s4s\"></p>\n      <div id=\"s4\"></div>\n      <details style=\"margin-top:8px\"><summary>ดูเป็นตาราง</summary><div id=\"s4t\"></div></details>\n    </section>\n  </div>\n\n  <section class=\"card\" aria-labelledby=\"s5h\">\n    <h2 id=\"s5h\">ใครส่งออกเดือนไหน</h2>\n    <p class=\"sub\">พันบาร์เรลที่ส่งออก รายแหล่ง 24 เดือน · สีเข้ม = ส่งออกมาก · คอลัมน์ขวาสุด = ส่วนของน้ำมันดิบแหล่งนั้นที่ส่งออก</p>\n    <div class=\"scroll\" id=\"s5\" role=\"region\" tabindex=\"0\" aria-label=\"ตารางส่งออกรายแหล่งรายเดือน\"></div>\n  </section>\n\n  <p class=\"note\">น้ำมันดิบเท่านั้น (ไฟล์ DMF ไม่มีการส่งออกก๊าซหรือคอนเดนเสท) · ไม่รวม LPG · มูลค่าและค่าภาคหลวงเป็นบาท</p>\n</div>\n<div class=\"tip\" id=\"tip\" role=\"tooltip\"></div>\n";
export function run(DATA: any) {

const D=DATA;
const TH=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const THF=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
const lab=t=>`${TH[t%100-1]} ${Math.floor(t/100)}`, labF=t=>`${THF[t%100-1]} ${Math.floor(t/100)}`;
const prev=(t,n=1)=>{let y=Math.floor(t/100),m=t%100-n;while(m<1){m+=12;y--}return y*100+m};
const span=(end,n)=>{const o=[];for(let i=n-1;i>=0;i--)o.push(prev(end,i));return o};
const daysIn=t=>new Date(Math.floor(t/100)-543,t%100,0).getDate();
const nf=d=>new Intl.NumberFormat('th-TH',{minimumFractionDigits:d,maximumFractionDigits:d});
const f0=v=>nf(0).format(v), f1=v=>nf(1).format(v), f2=v=>nf(2).format(v);
const pct=v=>v==null||!isFinite(v)?'–':(v>0?'+':v<0?'−':'')+f1(Math.abs(v*100))+'%';
const cls=v=>v>0?'up':v<0?'down':'';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const median=xs=>{const s=xs.filter(Number.isFinite).sort((a,b)=>a-b),n=s.length;return n?(n%2?s[n>>1]:(s[n/2-1]+s[n/2])/2):null};
// Robust z: 0.6745 (x - median) / MAD; |z| > 3.5 is unusual
const robust=xs=>{const m=median(xs),mad=median(xs.map(x=>Math.abs(x-m)));return{m,mad,z:x=>mad?0.6745*(x-m)/mad:0,lo:mad?m-3.5*mad/0.6745:m,hi:mad?m+3.5*mad/0.6745:m}};

// Tooltip
const tip=document.getElementById('tip');
function showTip(e,h){tip.innerHTML=h;tip.style.display='block';const x=Math.min(e.clientX+14,innerWidth-tip.offsetWidth-8),y=e.clientY+14+tip.offsetHeight>innerHeight?e.clientY-tip.offsetHeight-10:e.clientY+14;tip.style.left=x+'px';tip.style.top=y+'px'}
const hideTip=()=>tip.style.display='none';
// The host aborts DATA.signal when it replaces the page
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTip()},{signal:DATA.signal});

// One chart, one y-axis: grouped or stacked bars, lines, an optional shaded band and marked points.
// Every x has a hover target that lists all series for that x.
// W is the drawing width: 640 for half-width cards, 1180 for full-width ones, so text stays the same size
function chart(el,{xs,xl,series,stack=false,fmt,unit,zero=true,band=null,marks=[],H=240,W=640,label,tipExtra}){
  const L=58,R=14,TP=14,BT=26,n=xs.length,iw=(W-L-R)/n;
  const bars=series.filter(s=>s.type!=='line'),lines=series.filter(s=>s.type==='line');
  const vals=[];
  if(stack)for(let i=0;i<n;i++)vals.push(bars.reduce((s,x)=>s+(x.vals[i]||0),0));else bars.forEach(s=>s.vals.forEach(v=>vals.push(v)));
  lines.forEach(s=>s.vals.forEach(v=>vals.push(v)));
  if(band&&![...band.lo,...band.hi].every(Number.isFinite))band=null;
  if(band)vals.push(...band.lo,...band.hi);
  const ok=vals.filter(Number.isFinite);
  if(!ok.length){el.innerHTML='<p class="mute">ไม่มีข้อมูลในช่วงนี้</p>';return}
  let lo=Math.min(...ok),hi=Math.max(...ok);
  if(zero){lo=Math.min(0,lo);hi=hi+(hi-lo)*.06||1}else{const p=(hi-lo)*.15||Math.abs(hi)*.02||1;lo-=p;hi+=p}
  const sp=hi-lo,s0=Math.pow(10,Math.floor(Math.log10(sp/4))),st=[1,2,2.5,5,10].map(m=>m*s0).find(s=>sp/s<=5);
  const X=i=>L+iw*(i+.5),Y=v=>TP+(hi-v)/(hi-lo)*(H-TP-BT);
  let g='';
  for(let v=Math.ceil(lo/st)*st;v<=hi+1e-9;v+=st)g+=`<line x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${Math.abs(v)<1e-9?'#6B7280':'#E5E7EB'}"/><text x="${L-6}" y="${Y(v)+4}" text-anchor="end" font-size="11" fill="#4B5563">${fmt(v)}</text>`;
  const step=Math.ceil(n/(W>900?24:12));
  xl.forEach((t,i)=>{if(i%step===0)g+=`<text x="${X(i)}" y="${H-8}" text-anchor="middle" font-size="11" fill="#4B5563">${t}</text>`});
  if(band){let d='';band.hi.forEach((v,i)=>{d+=(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)});for(let i=n-1;i>=0;i--)d+='L'+X(i).toFixed(1)+' '+Y(band.lo[i]).toFixed(1);g+=`<path d="${d}Z" fill="${band.color||'#E5E7EB'}" opacity=".7"/>`}
  if(stack){const bw=iw*.62;for(let i=0;i<n;i++){let acc=0;bars.forEach(s=>{const v=s.vals[i]||0;if(v<=0)return;g+=`<rect x="${X(i)-bw/2}" y="${Y(acc+v)}" width="${bw}" height="${Math.max(Y(acc)-Y(acc+v)-1,1)}" fill="${s.color}" rx="2"/>`;acc+=v})}}
  else if(bars.length){const gw=iw*.8,bw=gw/bars.length;bars.forEach((s,k)=>s.vals.forEach((v,i)=>{if(!Number.isFinite(v))return;const y=Math.min(Y(v),Y(0)),h=Math.max(Math.abs(Y(v)-Y(0)),1);g+=`<rect x="${X(i)-gw/2+k*bw+.5}" y="${y}" width="${Math.max(bw-1,1)}" height="${h}" fill="${s.color}" rx="2"/>`}))}
  for(const s of lines){if(s.w===0){s.vals.forEach((v,i)=>{if(Number.isFinite(v))g+=`<circle cx="${X(i)}" cy="${Y(v)}" r="${s.dots}" fill="${s.color}" stroke="#fff" stroke-width="1.5"/>`});continue}let d='',on=false;s.vals.forEach((v,i)=>{if(!Number.isFinite(v)){on=false;return}d+=(on?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1);on=true});
    g+=`<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.w||2}" ${s.dash?'stroke-dasharray="5 4"':''} stroke-linejoin="round"/>`;
    if(s.dots)s.vals.forEach((v,i)=>{if(Number.isFinite(v))g+=`<circle cx="${X(i)}" cy="${Y(v)}" r="${s.dots}" fill="${s.color}" stroke="#fff" stroke-width="1.5"/>`})}
  for(const m of marks)if(Number.isFinite(m.v))g+=`<circle cx="${X(m.i)}" cy="${Y(m.v)}" r="6" fill="none" stroke="${m.color||'#B91C1C'}" stroke-width="2.5"/>`;
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;overflow:visible" role="img" aria-label="${esc(label)}">${g}<line class="xh" y1="${TP}" y2="${H-BT}" stroke="#6B7280" stroke-dasharray="2 2" visibility="hidden"/><rect class="hit" x="${L}" y="0" width="${W-L-R}" height="${H}" fill="transparent"/></svg>`;
  const svg=el.querySelector('svg'),hit=svg.querySelector('.hit'),xh=svg.querySelector('.xh');
  hit.onmousemove=e=>{const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,i=Math.max(0,Math.min(n-1,Math.floor((x-L)/iw)));
    xh.setAttribute('x1',X(i));xh.setAttribute('x2',X(i));xh.setAttribute('visibility','visible');
    showTip(e,`<b>${xs[i]}</b>`+series.map(s=>`<br><span style="color:${s.tipColor||s.color}">■</span> ${s.name}: ${Number.isFinite(s.vals[i])?fmt(s.vals[i]):'–'} ${unit}`).join('')+(tipExtra?tipExtra(i):''))};
  hit.onmouseleave=()=>{xh.setAttribute('visibility','hidden');hideTip()};
}
const legend=items=>`<div class="legend">${items.map(([c,n,line])=>`<span><i class="sw" style="${line?`height:3px;background:${c}`:`background:${c}`}"></i>${n}</span>`).join('')}</div>`;
const tableHtml=(head,rows,foot,name='ตาราง')=>`<div class="scroll" role="region" tabindex="0" aria-label="${esc(name)}"><table><thead><tr>${head.map((h,i)=>`<th class="${i?'r':''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((c,i)=>`<td class="${i?'r':''}">${c}</td>`).join('')}</tr>`).join('')}</tbody>${foot?`<tfoot><tr>${foot.map((c,i)=>`<td class="${i?'r':''}">${c}</td>`).join('')}</tr></tfoot>`:''}</table></div>`;

const CD='#E3A66C',CE='#7C2D12'; // domestic, export
const FN=i=>D.fields[i][0],FA=i=>D.fields[i][1],FO=i=>D.fields[i][2];
// month -> totals {b,v,r,eb,ev,er,db}; month -> field -> same
const M={},F={};
for(const [f,t,b,v,r,eb,ev,er,db] of D.rows){const o=(M[t]??={b:0,v:0,r:0,eb:0,ev:0,er:0});o.b+=b;o.v+=v;o.r+=r;o.eb+=eb;o.ev+=ev;o.er+=er;((F[t]??={})[f]={b,v,eb,ev})}
const MS=Object.keys(M).map(Number).sort((a,b)=>a-b);
const dom=o=>({b:o.b-o.eb,v:o.v-o.ev});
const sum=ts=>{const s={b:0,v:0,r:0,eb:0,ev:0,er:0};for(const t of ts)if(M[t])for(const k in s)s[k]+=M[t][k];return s};
const SCOPE=DATA.scope||'';
let S=DATA.month??MS.at(-1);
const kb=v=>f0(v/1e3),mb=v=>f0(v/1e6);

function render(){
  const o=M[S]||sum([]),d=dom(o),Y=Math.floor(S/100),m=S%100;
  const exp=Object.entries(F[S]||{}).filter(([,x])=>x.eb>0).sort((a,b)=>b[1].eb-a[1].eb);
  const lastExp=MS.filter(t=>t<=S&&M[t].eb>0).at(-1);
  const pe=o.eb>0?o.ev/o.eb:null,pd=d.b>0?d.v/d.b:null;
  document.getElementById('period').textContent=`${labF(S)} · ${SCOPE||'ทั้งประเทศ'}`;
  document.getElementById('hd').innerHTML=o.eb>0
    ?`${labF(S)} ส่งออกน้ำมันดิบ <span class="num">${f0(o.eb)}</span> บาร์เรล หรือ <span class="num">${f0(o.eb/o.b*100)}%</span> ของที่ขาย`
    :`${labF(S)} ไม่มีการส่งออกน้ำมันดิบ ขายในประเทศทั้งหมด`;
  const ytd=sum(span(S,m)),ytd0=sum(span(prev(S,12),m));
  document.getElementById('say').innerHTML=(o.eb>0
    ?`จาก ${exp.length} แหล่ง: ${exp.map(([f,x])=>`<b>${esc(FN(+f))}</b> ${kb(x.eb)} พันบาร์เรล`).join(', ')} · ราคาส่งออกเฉลี่ย <b class="num">${f0(pe)}</b> บาท/บาร์เรล`+(pd?` ${pe>pd?'สูงกว่า':'ต่ำกว่า'}ขายในประเทศ ${f1(Math.abs(pe/pd-1)*100)}%`:'')
    :`ส่งออกครั้งล่าสุด ${lastExp?lab(lastExp):'–'}`)+
    (ytd.b>0?` · ตั้งแต่ ม.ค. ${Y} ส่งออก ${f0(ytd.eb/ytd.b*100)}% ของน้ำมันดิบที่ขาย (ช่วงเดียวกันปีก่อน ${ytd0.b?f0(ytd0.eb/ytd0.b*100)+'%':'–'})`:'');
  const kpi=(t,v,u,s)=>`<div class="kpi"><div class="kt">${t}</div><div class="kv num">${v}</div><div class="ku">${u}</div>${s?`<div class="ratio mute" style="font-size:13px;margin-top:4px">${s}</div>`:''}</div>`;
  document.getElementById('kpis').innerHTML=
    kpi('ส่งออก',f0(o.eb),'บาร์เรล',`${o.b?f1(o.eb/o.b*100):0}% ของปริมาณขาย · ขายในประเทศ ${f0(d.b)} บาร์เรล`)+
    kpi('มูลค่าส่งออก',mb(o.ev),'ล้านบาท',`${o.v?f1(o.ev/o.v*100):0}% ของมูลค่า · ค่าภาคหลวง ${mb(o.er)} ล้านบาท`)+
    kpi('ราคาเฉลี่ย ส่งออก / ในประเทศ',`${pe?f0(pe):'–'} / ${pd?f0(pd):'–'}`,'บาท/บาร์เรล',pe&&pd?`ส่งออก${pe>pd?'สูงกว่า':'ต่ำกว่า'} ${f1(Math.abs(pe/pd-1)*100)}%`:pe?'เดือนนี้ส่งออกทั้งหมด':'เดือนนี้ไม่มีส่งออก')+
    kpi(`ส่งออก ม.ค.–${TH[m-1]} ${Y}`,f0(ytd.eb/1e3),'พันบาร์เรล',`${ytd.b>0?f1(ytd.eb/ytd.b*100):'–'}% ของปริมาณ · ค่าภาคหลวง ${mb(ytd.er)} ล้านบาท`);

  // 24-month stacked bars
  const ms=span(S,24).filter(t=>M[t]),xl=ms.map(t=>t%100===1?String(Math.floor(t/100)):TH[t%100-1]);
  chart(document.getElementById('s2'),{xs:ms.map(lab),xl,stack:true,unit:'พันบาร์เรล',fmt:f0,H:260,W:1180,label:`น้ำมันดิบ ขายในประเทศและส่งออก ${lab(ms[0])}–${lab(S)}`,
    series:[{name:'ขายในประเทศ',vals:ms.map(t=>dom(M[t]).b/1e3),color:CD},{name:'ส่งออก',vals:ms.map(t=>M[t].eb/1e3),color:CE}],
    tipExtra:i=>{const x=M[ms[i]];return x.eb?`<br>ส่งออก ${f1(x.eb/x.b*100)}%`:''}});
  document.getElementById('s2l').innerHTML=legend([[CD,'ขายในประเทศ'],[CE,'ส่งออก']]);
  document.getElementById('s2t').innerHTML=tableHtml(['เดือน','ขายรวม (บาร์เรล)','ในประเทศ','ส่งออก','ส่งออก %','มูลค่าส่งออก (ล้านบาท)'],
    ms.toReversed().map(t=>{const x=M[t];return [lab(t),f0(x.b),f0(x.b-x.eb),f0(x.eb),x.eb?f1(x.eb/x.b*100)+'%':'–',x.eb?mb(x.ev):'–']}));

  // Prices
  const pdv=ms.map(t=>{const x=dom(M[t]);return x.b?x.v/x.b:null}),pev=ms.map(t=>M[t].eb?M[t].ev/M[t].eb:null);
  chart(document.getElementById('s3'),{xs:ms.map(lab),xl,unit:'บาท/บาร์เรล',fmt:f0,zero:false,H:220,label:`ราคาเฉลี่ยน้ำมันดิบ ส่งออกและขายในประเทศ ${lab(ms[0])}–${lab(S)}`,
    series:[{type:'line',name:'ขายในประเทศ',vals:pdv,color:CD,w:2.5},{type:'line',name:'ส่งออก',vals:pev.map(v=>v),color:CE,w:0,dots:5}]});
  document.getElementById('s3l').innerHTML=legend([[CD,'ขายในประเทศ',1],[CE,'ส่งออก (เฉพาะเดือนที่มี)']]);
  const em=ms.filter(t=>M[t].eb>0&&M[t].b>M[t].eb),es=sum(em),ed={b:es.b-es.eb,v:es.v-es.ev};
  document.getElementById('s3n').textContent=em.length?`ใน ${em.length} เดือนที่มีส่งออก ราคาส่งออกเฉลี่ย ${f0(es.ev/es.eb)} บาท/บาร์เรล เทียบขายในประเทศ ${f0(ed.v/ed.b)} (${pct(es.ev/es.eb/(ed.v/ed.b)-1)}) · ราคารายเดือนต่างกันไม่เกิน ${f0(Math.max(...em.map(t=>Math.abs(M[t].ev/M[t].eb/(dom(M[t]).v/dom(M[t]).b)-1)))*100)}%`:'ไม่มีส่งออกใน 24 เดือนนี้';

  // Annual share (DMF export summary)
  const an=D.annual.filter(a=>a[0]<=Y);
  if(an.length){
  document.getElementById('s4s').textContent=`ส่งออก ÷ ปริมาณน้ำมันดิบที่ขาย · ปี ${Y}${an.at(-1)[1]<12?` นับถึง ${TH[an.at(-1)[1]-1]}`:''}${SCOPE?' · ทั้งประเทศ (ส่วนนี้ไม่ใช้ตัวกรอง)':''}`;
  chart(document.getElementById('s4'),{xs:an.map(a=>String(a[0])),xl:an.map(a=>String(a[0]).slice(2)),unit:'%',fmt:f0,H:220,label:`สัดส่วนส่งออกน้ำมันดิบรายปี ${an[0][0]}–${Y}`,
    series:[{name:'ส่งออก',vals:an.map(a=>a[4]/a[2]*100),color:CE}],tipExtra:i=>`<br>${f0(an[i][4]/1e6*10)/10} ล้านบาร์เรล จาก ${an[i][7]} แหล่ง`});
  document.getElementById('s4t').innerHTML=tableHtml(['ปี','ขายรวม (ล้านบาร์เรล)','ส่งออก (ล้านบาร์เรล)','ส่งออก %','มูลค่าส่งออก (ล้านบาท)','ค่าภาคหลวงส่งออก (ล้านบาท)','แหล่งที่ส่งออก'],
    an.toReversed().map(a=>[a[1]<12?`${a[0]} (${a[1]} เดือน)`:String(a[0]),f2(a[2]/1e6),f2(a[4]/1e6),f1(a[4]/a[2]*100)+'%',mb(a[5]),mb(a[6]),String(a[7])]));

  }else{document.getElementById('s4s').textContent='ไม่มีข้อมูลรายปี';document.getElementById('s4').innerHTML='';document.getElementById('s4t').innerHTML=''}
  // Cargo calendar
  const fs=[...new Set(ms.flatMap(t=>Object.entries(F[t]||{}).filter(([,x])=>x.eb>0).map(([f])=>+f)))];
  const tot=f=>ms.reduce((s,t)=>s+(F[t]?.[f]?.eb||0),0),all=f=>ms.reduce((s,t)=>s+(F[t]?.[f]?.b||0),0);
  fs.sort((a,b)=>tot(b)-tot(a));
  const mx=Math.max(...fs.flatMap(f=>ms.map(t=>F[t]?.[f]?.eb||0)),1);
  // Shades from 0.66 to 0.73 fail 4.5:1 with both text colours, so they are skipped
  const shade=v=>{if(!v)return'background:#F3F4F6';let a=.25+.75*v/mx;if(a>.66&&a<.73)a=a<.695?.66:.73;return `background:rgba(124,45,18,${a.toFixed(2)});color:${a>=.73?'#fff':'#111827'}`};
  document.getElementById('s5').innerHTML=fs.length?`<table class="cal"><thead><tr><th class="nm">แหล่ง</th>${ms.map(t=>`<th>${t%100===1?`${TH[0]}<br>${Math.floor(t/100)}`:TH[t%100-1]}</th>`).join('')}<th class="r">รวม</th><th class="r">ส่งออก %</th></tr></thead><tbody>${fs.map(f=>`<tr><td class="nm"><b>${esc(FN(f))}</b><br><span class="mute">${esc(FA(f))} · ${esc(FO(f))}</span></td>${ms.map(t=>{const v=F[t]?.[f]?.eb||0;return `<td class="c" style="${shade(v)}" title="${esc(FN(f))} ${lab(t)}: ${f0(v)} บาร์เรล">${v?kb(v):''}</td>`}).join('')}<td class="t">${kb(tot(f))}</td><td class="t">${f0(tot(f)/all(f)*100)}%</td></tr>`).join('')}</tbody></table>`:'<p class="mute">ไม่มีส่งออกใน 24 เดือนนี้</p>';
}
render();

}
