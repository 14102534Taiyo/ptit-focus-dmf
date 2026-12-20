// Generated from the approved mockup reports/Sales_vs_production_mockup.html (built by build4.py).
// The drawing code is kept as written in the mockup so the page matches it; see SalesAnalystView.tsx.
/* eslint-disable */
// @ts-nocheck
export const css = ".sa-root *{box-sizing:border-box;min-width:0}\n.sa-root{margin:0;background:#F4F5F7;color:#111827;font:15px/1.55 var(--ff-plex),system-ui,sans-serif}\n.sa-root .w{max-width:1280px;margin:0 auto;padding:28px 24px 56px;display:flex;flex-direction:column;gap:22px}\n.sa-root .card{background:#fff;border:1px solid #E5E7EB;border-radius:16px;padding:24px}\n.sa-root h1{font-size:26px;line-height:1.35;margin:6px 0 8px}\n.sa-root h2{font-size:18px;margin:0}\n.sa-root .sub{font-size:14px;color:#4B5563;margin:4px 0 14px}\n.sa-root .num{font-variant-numeric:tabular-nums}\n.sa-root .mute{color:#4B5563}\n.sa-root .up{color:#166534}\n.sa-root .down{color:#B91C1C}\n.sa-root .seg{display:inline-flex;background:#fff;border:1px solid #D1D5DB;border-radius:10px;padding:3px;gap:2px}\n.sa-root .seg button{min-height:40px;border:0;border-radius:8px;background:none;font:inherit;font-weight:600;color:#374151;padding:0 14px;cursor:pointer}\n.sa-root .seg button[aria-pressed=true]{background:#111827;color:#fff}\n.sa-root select{min-height:44px;border:1px solid #D1D5DB;border-radius:10px;padding:0 12px;font:inherit;background:#fff}\n.sa-root button:focus-visible,.sa-root select:focus-visible,.sa-root summary:focus-visible,.sa-root [tabindex]:focus-visible{outline:3px solid #2BA3B4;outline-offset:2px}\n.sa-root .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:16px}\n.sa-root .kpi{border:1px solid #E5E7EB;border-radius:12px;padding:14px 16px}\n.sa-root .kt{font-size:13px;color:#4B5563;font-weight:600}\n.sa-root .kv{font-size:26px;font-weight:700;line-height:1.25;margin-top:2px}\n.sa-root .ku{font-size:13px;color:#4B5563}\n.sa-root .legend{display:flex;flex-wrap:wrap;gap:16px;font-size:13px;color:#374151;margin-top:10px}\n.sa-root .legend span{display:inline-flex;align-items:center;gap:6px}\n.sa-root .sw{width:14px;height:14px;border-radius:3px;display:inline-block}\n.sa-root .cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:22px}\n@media(max-width:960px){.sa-root .cols{grid-template-columns:1fr}}\n.sa-root table{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}\n.sa-root th{font-size:13px;font-weight:600;color:#4B5563;text-align:left;padding:8px 10px;border-bottom:2px solid #111827;vertical-align:bottom}\n.sa-root td{padding:8px 10px;border-bottom:1px solid #E5E7EB}\n.sa-root .r{text-align:right}\n.sa-root tfoot td{font-weight:700;border-top:2px solid #111827;border-bottom:0}\n.sa-root .scroll{overflow-x:auto}\n.sa-root .fc{display:grid;grid-template-columns:150px minmax(0,1fr) 92px 92px 92px;gap:10px;align-items:center;font-size:13px;padding:5px 0;border-bottom:1px solid #F1F2F4}\n.sa-root .fc.h{font-weight:600;color:#4B5563;border-bottom:2px solid #111827}\n.sa-root .fc .tr{height:16px;position:relative}\n.sa-root .fc .tr:before{content:'';position:absolute;left:50%;top:-5px;bottom:-5px;width:1px;background:#9CA3AF}\n.sa-root .fc .tr b{position:absolute;top:0;bottom:0;background:#334155}\n.sa-root .fc .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.sa-root .dots i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:3px}\n@media(max-width:640px){.sa-root .kpis{grid-template-columns:1fr 1fr}\n.sa-root .kv{font-size:21px}}\n@media(max-width:700px){.sa-root .fc{grid-template-columns:110px minmax(0,1fr) 80px}\n.sa-root .fc .opt{display:none}\n.sa-root h1{font-size:21px}}\n.sa-root .sm{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}\n@media(max-width:960px){.sa-root .sm{grid-template-columns:1fr}}\n.sa-root .sm h3{font-size:14px;margin:0 0 2px;display:flex;align-items:center;gap:6px}\n.sa-root .tip{position:fixed;pointer-events:none;background:#111827;color:#fff;font-size:13px;line-height:1.45;padding:8px 10px;border-radius:8px;max-width:280px;z-index:10;display:none;box-shadow:0 4px 14px rgba(0,0,0,.18)}\n.sa-root .flag{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:10px;background:#FEF3C7;border:1px solid #FCD34D;font-size:14px;margin-top:8px}\n.sa-root .flag.ok{background:#F0FDF4;border-color:#BBF7D0}\n.sa-root .flag b.ic{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:#92400E;color:#fff;font-size:13px}\n.sa-root .flag.ok b.ic{background:#166534}\n.sa-root details summary{cursor:pointer;font-weight:600;font-size:14px;color:#1F5FBF;min-height:36px;display:flex;align-items:center}\n.sa-root .note{font-size:13px;color:#4B5563;margin-top:10px}\n.sa-root .mock{font-size:12px;font-weight:700;letter-spacing:.08em;color:#92400E;background:#FEF3C7;border-radius:6px;padding:2px 8px;display:inline-block}\n.sa-root .pc{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}\n@media(max-width:960px){.sa-root .pc{grid-template-columns:1fr}}\n.sa-root .pc h3{font-size:14px;margin:0 0 2px;display:flex;align-items:center;gap:6px}\n.sa-root .ratio{font-size:13px;margin-top:6px}\n.sa-root h1,.sa-root h2,.sa-root h3{font-weight:700}\n@media print{body *{visibility:hidden}.sa-root,.sa-root *{visibility:visible}.sa-root{position:absolute;left:0;top:0;width:100%}}";
export const html = "\n<div class=\"w\">\n  <div style=\"display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:12px\">\n    <div>\n      <div style=\"font-size:12px;font-weight:700;letter-spacing:.12em;color:#1F5FBF;margin-top:8px\">PTIT FOCUS STATISTICS · ขายเทียบผลิต</div>\n      <div class=\"mute\" style=\"font-size:14px\">ข้อมูลการผลิตและยอดขายจากกรมเชื้อเพลิงธรรมชาติ (DMF) · ไม่รวม LPG · ทั้งสองไฟล์ใช้ชื่อแหล่งไม่ตรงกัน หน้านี้จึงเทียบระดับประเทศและพื้นที่</div>\n    </div>\n  </div>\n\n  <section class=\"card\" aria-labelledby=\"hd\">\n    <div class=\"mute\" style=\"font-size:14px\" id=\"period\"></div>\n    <h1 id=\"hd\"></h1>\n    <p id=\"say\" style=\"margin:0\"></p>\n    <div class=\"kpis\" id=\"kpis\"></div>\n  </section>\n\n  <section class=\"card\" aria-labelledby=\"s2h\">\n    <h2 id=\"s2h\">ผลิตและขายต่อวัน 24 เดือน</h2>\n    <p class=\"sub\">แท่งเทา = ผลิต (ไฟล์การผลิต DMF) · แท่งสี = ขาย (ไฟล์ยอดขาย DMF) · ค่าต่อวันตามจำนวนวันในเดือน</p>\n    <div class=\"pc\" id=\"s2\"></div>\n    <details style=\"margin-top:12px\"><summary>ดูเป็นตาราง</summary><div id=\"s2t\"></div></details>\n  </section>\n\n  <div class=\"cols\">\n    <section class=\"card\" aria-labelledby=\"s3h\">\n      <h2 id=\"s3h\">ก๊าซขายได้กี่ % ของที่ผลิต</h2>\n      <p class=\"sub\">แถบเทา = ช่วงปกติจาก 23 เดือนก่อนหน้า (มัธยฐาน ± 3.5 robust z) · วงแดง = เดือนที่หลุดช่วงปกติ</p>\n      <div id=\"s3\"></div>\n      <div id=\"s3f\"></div>\n      <p class=\"note\">ก๊าซที่ขายน้อยกว่าที่ผลิตเป็นเรื่องปกติ ส่วนต่างโดยทั่วไปคือก๊าซที่ใช้เป็นเชื้อเพลิงในแท่นผลิต เผาทิ้ง และส่วนที่แยกเป็นของเหลว</p>\n    </section>\n    <section class=\"card\" aria-labelledby=\"s4h\">\n      <h2 id=\"s4h\">ของเหลว: ผลิตสะสม − ขายสะสม</h2>\n      <p class=\"sub\" id=\"s4s\"></p>\n      <div id=\"s4\"></div>\n      <div id=\"s4l\"></div>\n      <p class=\"note\">ของเหลวในทะเลขายเป็นรอบตามเรือขนส่ง แต่ละเดือนจึงขายมากหรือน้อยกว่าที่ผลิต · เส้นนี้ไม่ใช่สต็อกจริง (DMF ไม่รายงานสต็อก) แต่บอกว่าเดือนที่ขายมาก/น้อยผิดปกติชดเชยกันหรือไม่</p>\n    </section>\n  </div>\n\n  <section class=\"card\" aria-labelledby=\"s5h\">\n    <h2 id=\"s5h\">สัดส่วนขายต่อผลิต รายปี</h2>\n    <p class=\"sub\" id=\"s5s\"></p>\n    <div id=\"s5\"></div>\n    <div id=\"s5l\"></div>\n    <p class=\"note\" id=\"s5n\"></p>\n    <details style=\"margin-top:8px\"><summary>ดูเป็นตาราง</summary><div id=\"s5t\"></div></details>\n  </section>\n\n  <section class=\"card\" aria-labelledby=\"s6h\">\n    <h2 id=\"s6h\"></h2>\n    <p class=\"sub\">ต่อวัน · ผลิต / ขาย / ขายเป็น % ของผลิต · ไฟล์ยอดขายระบุพื้นที่ครบตั้งแต่ปี 2567 เมื่อกรองพื้นที่ กราฟจึงเริ่มที่ 2567</p>\n    <div id=\"s6\"></div>\n  </section>\n\n  <p class=\"note\">วิธีคิด: ปริมาณผลิตต่อเดือน = ค่าต่อวันของ DMF × จำนวนวันที่ผลิต (แหล่งที่เปลี่ยนผู้ดำเนินการกลางเดือนจึงไม่ถูกนับซ้ำ) · ไม่รวมฝาง (DEDP) เพราะไม่อยู่ในไฟล์ยอดขาย DMF · ก๊าซเทียบเป็น MMSCF ทั้งสองฝั่ง · คอนเดนเสทและน้ำมันดิบเป็นบาร์เรล · การเทียบรายแหล่งต้องจับคู่ชื่อแหล่งระหว่างไฟล์ผลิตกับไฟล์ขายก่อน (งานระยะถัดไป)</p>\n</div>\n<div class=\"tip\" id=\"tip\" role=\"tooltip\"></div>\n";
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

const PN=['ก๊าซ','คอนเดนเสท','น้ำมันดิบ'],PC=['#1F5FBF','#2BA3B4','#C96A12'],UD=['MMSCFD','บาร์เรล/วัน','บาร์เรล/วัน'];
const AN=['ในทะเล','บนบก','ไม่ระบุ'];
const KNOWN=[{ym:256905,text:'ก๊าซแหล่งบูรพา DMF บันทึก 764.9 MMSCF (ปกติ 0.4–4) ขณะที่ MMBTU ปกติ ตัวเลขต้นทางน่าจะผิด ทำให้สัดส่วนขายเดือนนี้สูงเกินจริงราว 1 จุด'}];
const GAS_FROM=2549; // gas sales before this are incomplete in the DMF sales files
const ALL=Object.keys(D.months).map(Number).sort((a,b)=>a-b);
const SOLD=ALL.filter(t=>t<=D.lastSale&&D.months[t].some(a=>a[3]+a[4]+a[5]>0));
// Month and area come from the tab's slicer. Sales files give the area for every field only from 2567,
// so with an area filter earlier months are left out.
const AREA_FROM=256701;
let S=DATA.month&&DATA.month<=D.lastSale?DATA.month:D.lastSale,A=DATA.area==='ในทะเล'?'0':DATA.area==='บนบก'?'1':'all';

// [produced gas MMSCF, cond bbl, crude bbl, sold gas MMSCF, cond bbl, crude bbl] for the chosen area
const get=t=>{const m=D.months[t];if(!m||(A!=='all'&&t<AREA_FROM))return null;const o=[0,0,0,0,0,0];m.forEach((a,i)=>{if(A==='all'||+A===i)a.forEach((v,k)=>o[k]+=v)});return o};
const sumOf=ts=>{const o=[0,0,0,0,0,0];for(const t of ts){const x=get(t);if(x)x.forEach((v,k)=>o[k]+=v)}return o};
const ratio=(x,p)=>x&&x[p]>0?x[3+p]/x[p]:null;
const perDay=(x,k,t)=>x?x[k]/daysIn(t):null;
const fq=p=>v=>p?f0(v):f1(v);


function render(){
  const ms=span(S,24),x=get(S),aName=A==='all'?'ทั้งประเทศ':AN[+A];
  const hist=p=>ms.map(t=>ratio(get(t),p));
  const ltm=sumOf(span(S,12));
  const g=ratio(x,0),gm=median(hist(0).slice(0,-1));
  document.getElementById('period').textContent=`${labF(S)} · ${aName} · ข้อมูลการผลิตมีถึง ${labF(D.lastProd)} ยอดขายมีถึง ${labF(D.lastSale)}`;
  const gWord=g==null||gm==null?'':Math.abs(g-gm)<.005?'ใกล้เคียงปกติ':g>gm?'สูงกว่าปกติ':'ต่ำกว่าปกติ';
  document.getElementById('hd').innerHTML=g==null?`${labF(S)} ไม่มีการผลิตก๊าซใน${aName}`:`${labF(S)} ขายก๊าซได้ <span class="num">${f1(g*100)}%</span> ของที่ผลิต ${gWord}`;
  const liq=[1,2].filter(p=>x[p]>0).map(p=>`${PN[p]}ขาย <b class="num">${f0(ratio(x,p)*100)}%</b> ของที่ผลิตในเดือนนี้ (12 เดือนล่าสุด ${f0(ratio(ltm,p)*100)}%)`);
  document.getElementById('say').innerHTML=(g!=null&&gm!=null?`มัธยฐาน 23 เดือนก่อนหน้า ${f1(gm*100)}% · `:'')+liq.join(' · ')+(liq.length?' · ของเหลวขายเป็นรอบเรือ รายเดือนจึงขึ้นลงมาก ให้ดูยอด 12 เดือนประกอบ':'');
  document.getElementById('kpis').innerHTML=[0,1,2].filter(p=>x[p]>0||x[3+p]>0).map(p=>{const r=ratio(x,p),rl=ratio(ltm,p);
    return `<div class="kpi"><div class="kt" style="display:flex;align-items:center;gap:6px"><i class="sw" style="background:${PC[p]}"></i>${PN[p]} · ขายเป็น % ของผลิต</div><div class="kv num">${r==null?'–':f1(r*100)+'%'}</div>
    <div class="ku">ผลิต ${fq(p)(perDay(x,p,S))} · ขาย ${fq(p)(perDay(x,3+p,S))} ${UD[p]}</div><div class="ratio mute">12 เดือนล่าสุด ${rl==null?'–':f1(rl*100)+'%'}</div></div>`}).join('')+
    (x[0]>0?`<div class="kpi"><div class="kt">ก๊าซที่ผลิตแต่ไม่ได้ขาย</div><div class="kv num">${f0(perDay(x,0,S)-perDay(x,3,S))}</div><div class="ku">MMSCFD</div><div class="ratio mute">เชื้อเพลิงในแท่น เผาทิ้ง แยกเป็นของเหลว</div></div>`:'');

  // 24-month paired bars
  const xl=ms.map(t=>t%100===1?String(Math.floor(t/100)):TH[t%100-1]);
  document.getElementById('s2').innerHTML=[0,1,2].map(p=>`<div><h3><i class="sw" style="background:${PC[p]}"></i>${PN[p]} (${UD[p]})</h3><div id="c2_${p}"></div></div>`).join('');
  for(const p of [0,1,2]){const pr=ms.map(t=>perDay(get(t),p,t)),sd=ms.map(t=>t<=D.lastSale?perDay(get(t),3+p,t):null);
    chart(document.getElementById('c2_'+p),{xs:ms.map(lab),xl,unit:UD[p],fmt:fq(p),H:200,label:`${PN[p]} ผลิตและขายต่อวัน ${lab(ms[0])}–${lab(S)}`,
      series:[{name:'ผลิต',vals:pr,color:'#CBD5E1',tipColor:'#CBD5E1'},{name:'ขาย',vals:sd,color:PC[p]}],
      tipExtra:i=>{const r=pr[i]>0&&sd[i]!=null?sd[i]/pr[i]:null;return r==null?'':`<br>ขาย ${f1(r*100)}% ของผลิต`}})}
  document.getElementById('s2t').innerHTML=tableHtml(['เดือน',...[0,1,2].flatMap(p=>[`${PN[p]} ผลิต`,`${PN[p]} ขาย`])],
    ms.toReversed().map(t=>{const y=get(t);return [lab(t),...[0,1,2].flatMap(p=>[y?fq(p)(perDay(y,p,t)):'–',y&&t<=D.lastSale?fq(p)(perDay(y,3+p,t)):'–'])]}));

  // Gas sold / produced with a normal band
  const gr=hist(0).map(v=>v==null?null:v*100),R=robust(gr.slice(0,-1).filter(Number.isFinite));  // normal range from the 23 months before
  const flagged=gr.map((v,i)=>Number.isFinite(v)&&Math.abs(R.z(v))>3.5?i:-1).filter(i=>i>=0);
  chart(document.getElementById('s3'),{xs:ms.map(lab),xl,unit:'%',fmt:f1,zero:false,H:220,label:`ก๊าซขายเป็นร้อยละของผลิต ${lab(ms[0])}–${lab(S)}`,
    band:{lo:ms.map(()=>R.lo),hi:ms.map(()=>R.hi)},series:[{type:'line',name:'ขาย ÷ ผลิต',vals:gr,color:PC[0],dots:3}],
    marks:flagged.map(i=>({i,v:gr[i]}))});
  const kn=KNOWN.filter(k=>ms.includes(k.ym));
  document.getElementById('s3f').innerHTML=(flagged.length?flagged.map(i=>{const k=kn.find(k=>k.ym===ms[i]);return `<div class="flag"><b class="ic" aria-hidden="true">!</b><div><b>${lab(ms[i])}: ${f1(gr[i])}%</b> หลุดช่วงปกติ (${f1(R.lo)}–${f1(R.hi)}%)${k?`<br>${esc(k.text)}`:'<br><span class="mute">ควรตรวจ: ข้อมูลยังไม่ครบ / ปิดซ่อมบำรุง / ตัวเลขต้นทาง</span>'}</div></div>`}).join('')
    :Number.isFinite(R.lo)?`<div class="flag ok"><b class="ic" aria-hidden="true">✓</b><div>ทุกเดือนอยู่ในช่วงปกติ ${f1(R.lo)}–${f1(R.hi)}%</div></div>`:`<p class="note">ยังมีเดือนก่อนหน้าไม่พอสำหรับคำนวณช่วงปกติ</p>`);

  // Liquids: cumulative produced - sold over the window
  const cm=ms.filter(t=>t<=D.lastSale);
  const gap=p=>{let s=0;return cm.map(t=>{const y=get(t);s+=y?y[p]-y[3+p]:0;return s/1e3})};
  const g1=gap(1),g2=gap(2);
  document.getElementById('s4s').textContent=`พันบาร์เรล · เริ่มนับ 0 ที่ ${lab(cm[0])} · บวก = ผลิตมากกว่าขาย`;
  chart(document.getElementById('s4'),{xs:cm.map(lab),xl:cm.map(t=>t%100===1?String(Math.floor(t/100)):TH[t%100-1]),unit:'พันบาร์เรล',fmt:f0,H:220,label:`ผลิตสะสมลบขายสะสม คอนเดนเสทและน้ำมันดิบ ${lab(cm[0])}–${lab(cm.at(-1))}`,
    series:[{type:'line',name:'คอนเดนเสท',vals:g1,color:PC[1],dots:2.5},{type:'line',name:'น้ำมันดิบ',vals:g2,color:PC[2],dots:2.5}]});
  const tot=ts=>sumOf(ts);const w=tot(cm);
  document.getElementById('s4l').innerHTML=legend([[PC[1],'คอนเดนเสท',1],[PC[2],'น้ำมันดิบ',1]])+`<p class="note" style="margin-top:6px">ตลอด ${cm.length} เดือน: ${[1,2].map(p=>{const g=w[p]-w[3+p];if(!(w[p]>0))return '';return `${PN[p]}${g>=0?'ผลิตมากกว่าขาย':'ขายมากกว่าผลิต'} <b class="num">${f0(Math.abs(g)/1e3)}</b> พันบาร์เรล (${f1(Math.abs(g)/w[p]*100)}% ของที่ผลิต)`}).filter(Boolean).join(' · ')}</p>`;

  // Annual
  const Y=Math.floor(S/100),m=S%100,yrs=[...new Set(ALL.map(t=>Math.floor(t/100)))].filter(y=>y<=Y&&(typeof AREA_FROM==='undefined'||A==='all'||y>=Math.floor(AREA_FROM/100)));
  const yr=y=>sumOf(ALL.filter(t=>Math.floor(t/100)===y&&(y<Y||t%100<=m)));
  const ys=yrs.map(y=>({y,x:yr(y)}));
  const annR=p=>ys.map(({y,x})=>p===0&&y<GAS_FROM?null:ratio(x,p)==null?null:ratio(x,p)*100);
  document.getElementById('s5s').textContent=`ปริมาณขายทั้งปี ÷ ปริมาณผลิตทั้งปี · ${aName} · ปี ${Y} นับถึง ${TH[m-1]}`;
  chart(document.getElementById('s5'),{xs:ys.map(({y})=>y===Y&&m<12?`${y} (ม.ค.–${TH[m-1]})`:String(y)),xl:ys.map(({y})=>String(y).slice(2)),unit:'%',fmt:f0,zero:false,H:260,W:1180,label:`สัดส่วนขายต่อผลิตรายปี ${yrs[0]}–${Y}`,
    series:[0,1,2].map(p=>({type:'line',name:PN[p],vals:annR(p),color:PC[p],dots:2.5})),
    band:{lo:ys.map(()=>99.5),hi:ys.map(()=>100.5),color:'#9CA3AF'}});
  document.getElementById('s5l').innerHTML=legend([[PC[0],'ก๊าซ',1],[PC[1],'คอนเดนเสท',1],[PC[2],'น้ำมันดิบ',1],['#9CA3AF','100% = ขายเท่าที่ผลิต']]);
  const lowGas=ys.filter(({y,x})=>y>=GAS_FROM&&ratio(x,0)!=null&&ratio(x,0)<.87).map(({y})=>y);
  document.getElementById('s5n').innerHTML=`ก๊าซก่อนปี ${GAS_FROM} ไฟล์ยอดขายยังไม่ครบ จึงไม่แสดง`+(lowGas.length?` · ก๊าซปี ${lowGas.join(', ')} ขายได้ต่ำกว่าปีอื่นชัดเจน${lowGas.some(y=>y===2565||y===2566)?' (ปี 2565–2566 ตรงกับช่วงเปลี่ยนผู้ดำเนินการแหล่งเอราวัณ G1/61)':''} ยังไม่ได้ตรวจสาเหตุ`:'')+` · น้ำมันดิบหลายปีขายเกิน 100% ของที่ผลิต ควรตรวจว่าไฟล์ทั้งสองนับแหล่งหรือผลิตภัณฑ์ต่างกันหรือไม่`;
  document.getElementById('s5t').innerHTML=tableHtml(['ปี',...[0,1,2].map(p=>`${PN[p]} ขาย÷ผลิต`)],ys.toReversed().map(({y,x})=>[String(y),...[0,1,2].map(p=>{const r=ratio(x,p);return p===0&&y<GAS_FROM||r==null?'–':f1(r*100)+'%'})]));

  // By area
  document.getElementById('s6h').textContent=`แยกตามพื้นที่ · ${labF(S)} และตั้งแต่ ม.ค. ${Y}`;
  const raw=t=>D.months[t]||[[0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0]];
  const ytd=span(S,m),ya=[0,1].map(a=>{const o=[0,0,0,0,0,0];for(const t of ytd)raw(t)[a].forEach((v,k)=>o[k]+=v);return o});
  const rows=[];for(const a of [0,1])for(const p of [0,1,2]){const z=raw(S)[a];if(!z[p]&&!z[3+p])continue;const r=z[p]?z[3+p]/z[p]:null,ry=ya[a][p]?ya[a][3+p]/ya[a][p]:null;
    rows.push([`${AN[a]} · ${PN[p]}`,`${fq(p)(z[p]/daysIn(S))}`,`${fq(p)(z[3+p]/daysIn(S))}`,UD[p],r==null?'–':f1(r*100)+'%',ry==null?'–':f1(ry*100)+'%'])}
  document.getElementById('s6').innerHTML=tableHtml(['พื้นที่ · ผลิตภัณฑ์','ผลิต/วัน','ขาย/วัน','หน่วย',`ขาย÷ผลิต ${lab(S)}`,`ขาย÷ผลิต ม.ค.–${TH[m-1]} ${Y}`],rows);
}
render();

}
