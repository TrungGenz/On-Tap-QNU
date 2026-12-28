(function(){
'use strict';
/* ---------- tiện ích ---------- */
const {seal,head,peek,icon,scene,wave,confetti}=window.CUTE;
const $=(s,r=document)=>r.querySelector(s),app=$('#app'),dlg=$('#dlg'),top=$('#top');
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const db={get(k,d){try{const v=JSON.parse(localStorage.getItem('qnu.'+k));return v==null?d:v}catch(e){return d}},
  set(k,v){try{localStorage.setItem('qnu.'+k,JSON.stringify(v));return true}catch(e){toast('Trình duyệt đã hết chỗ lưu, tiến độ mới có thể bị mất.');return false}},
  del(k){try{localStorage.removeItem('qnu.'+k)}catch(e){}}};
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
const clock=s=>{s=Math.max(0,Math.round(s));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
const day=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const when=t=>new Date(t).toLocaleString('vi-VN',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const mark=n=>n.toLocaleString('vi-VN',{maximumFractionDigits:2});
const P={
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon:'<path d="M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z"/>',lock:'<rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  back:'<path d="M15 18l-6-6 6-6"/>',next:'<path d="M9 18l6-6-6-6"/>',
  clock:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
  cards:'<rect x="3" y="7" width="13" height="14" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v12"/>',
  redo:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>',
  flag:'<path d="M6 3h12v18l-6-4-6 4z"/>',
  grid:'<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  x:'<path d="M6 6l12 12M18 6L6 18"/>'};
const ic=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2800)}

/* ---------- dữ liệu ---------- */
let SUBS=[];
function load(){
  SUBS=(window.QNU_DATA||[]).concat(db.get('custom',[]).map(s=>({...s,custom:true})));
  for(const s of SUBS){s.by=new Map(s.questions.map(q=>[q.n,q]))}
}
const sub=id=>SUBS.find(s=>s.id===id);
let ST=db.get('st',{}),FL=db.get('flag',{}),NT=db.get('note',{}),HS=db.get('hist',[]),S=db.get('session',null);
const st=id=>ST[id]||(ST[id]={});
const flags=id=>FL[id]||(FL[id]=[]);
const wrong=s=>s.questions.filter(q=>st(s.id)[q.n]===0).map(q=>q.n);
const known=s=>s.questions.filter(q=>st(s.id)[q.n]===1).length;
const pct=s=>Math.floor(known(s)/s.questions.length*100);
function record(id,n,ok){
  st(id)[n]=ok?1:0;db.set('st',ST);
  const d=db.get('days',{});d[day()]=(d[day()]||0)+1;db.set('days',d);
}
function streak(){
  const d=db.get('days',{}),t=new Date();let n=0;
  if(!d[day(t)])t.setDate(t.getDate()-1);
  while(d[day(t)]){n++;t.setDate(t.getDate()-1)}
  return n;
}
const save=()=>S?db.set('session',S):db.del('session');

/* ---------- đầu trang ---------- */
const isDark=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme:dark)').matches};
/* nút ghi tên nền sẽ chuyển sang khi bấm */
const themeLabel=()=>`${ic(isDark()?'sun':'moon')}<span><span class="wide">Nền </span>${isDark()?'<span class="cap">sáng</span>':'<span class="cap">tối</span>'}</span>`;
const paintTheme=()=>{const b=$('#thm');if(b)b.innerHTML=themeLabel()};
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',paintTheme);
const me=()=>db.get('profile',null);
function header(html){
  if(html){top.innerHTML=html;return}
  const p=me();
  top.innerHTML=`<div class="bar"><a class="logo" href="#/">${head()}Đề cương QNU</a>
  <a class="btn wide" href="#/admin">${ic('lock')}Admin</a><button class="btn" data-a="theme" id="thm">${themeLabel()}</button>
  <button class="btn ghost" data-a="profile">${p?`<span class="ava">${esc(p.ava)}</span><span class="lb">${esc(p.name)}</span>`:'Nhập tên'}</button></div>`;
}

/* ---------- trang chủ ---------- */
function home(){
  header();document.title='Đề cương QNU';
  const p=me(),n=streak(),days=db.get('days',{}),r=S&&sub(S.sub);
  const mon=new Date();mon.setDate(mon.getDate()-(mon.getDay()+6)%7);
  const wk=['T2','T3','T4','T5','T6','T7','CN'].map((x,i)=>{const d=new Date(mon);d.setDate(d.getDate()+i);const c=days[day(d)]||0;return `<div title="${c} câu"><b class="${c?'on':''}">${c?head('joy'):''}</b>${x}</div>`}).join('');
  app.innerHTML=`<div class="wrap">
  <div class="hero">${scene()}${wave('w1')}${seal(n?'joy':'hi',{cap:1})}${wave('w2')}<div><h1>${p?`Chào ${esc(p.name.trim().split(/\s+/).pop())}, `:''}${p?'hôm':'Hôm'} nay <span class="hl">ôn môn nào?</span></h1><p>${days[day()]?`Giỏi quá, hôm nay bạn đã làm ${days[day()]} câu rồi!`:'Làm vài câu cùng bé hải cẩu nhé!'}</p></div></div>
  ${r?`<div class="resume"><div><strong>Đang làm dở: ${esc(S.title)}</strong><div class="sm">${esc(r.name)}, câu ${S.i+1}/${S.qs.length}${S.mode==='exam'?', còn '+clock(S.left):''}</div></div><div class="row"><button class="btn ghost" data-a="drop">Bỏ bài này</button><a class="btn" href="#/lam">Làm tiếp</a></div></div>`:''}
  <div class="home"><section class="subs" aria-label="Danh sách học phần">
  ${SUBS.map((s,i)=>`<a class="sheet sub c${i%5}" href="#/m/${esc(s.id)}"><div class="t"><span class="em">${icon(s.id)}</span><div><h3>${esc(s.name)}</h3><p class="mut sm">${s.questions.length} câu${s.custom?', môn bạn tự thêm':''}</p></div></div>
    <div class="meter"><i style="width:${pct(s)}%"></i></div><div class="b"><p class="sm mut num">${known(s)} câu đã thuộc${wrong(s).length?`, ${wrong(s).length} câu cần ôn lại`:''}</p><span class="pct num">${pct(s)}%</span></div></a>`).join('')}
  ${ADM.signed()?`<a class="sheet sub add" href="#/admin/moi"><div class="t"><span class="em">${icon()}</span><div><h3>Thêm môn từ file</h3><p class="mut sm">Word, Excel hoặc PDF</p></div></div></a>`:''}</section>
  <aside class="side"><div class="sheet pad"><h2>${n?n+' ngày liên tục':'Tuần này'}</h2><p class="sm mut">${days[day()]?`Hôm nay bạn đã làm ${days[day()]} câu.`:'Hôm nay bạn chưa làm câu nào.'}</p><div class="week">${wk}</div></div>
  <div class="sheet pad"><h2>Bài gần đây</h2>${HS.length?`<ul class="list">${HS.slice(0,5).map(h=>`<li><span>${esc(h.title)}<br><span class="sm mut">${when(h.t)}</span></span><strong class="num">${mark(h.score)}</strong></li>`).join('')}</ul>`:'<p class="sm mut" style="margin-top:8px">Điểm các bài bạn nộp sẽ hiện ở đây.</p>'}</div>
  <div class="row"><button class="btn ghost sm" data-a="backup">Sao lưu tiến độ</button><button class="btn ghost sm" data-a="restore">Khôi phục</button><a class="btn nar" href="#/admin">${ic('lock')}Admin</a></div></aside></div></div>`;
}

/* ---------- học phần ---------- */
function subject(id,tab){
  const s=sub(id);if(!s){location.replace('#/');return}
  header();document.title=s.name+' | Đề cương QNU';
  const T=[['','Ôn luyện'],['tra-cuu','Tra cứu đáp án'],['ket-qua','Kết quả']];
  app.innerHTML=`<div class="wrap"><div class="head"><div><a class="sm" href="#/">Tất cả học phần</a><h1>${esc(s.name)}</h1></div>
  <div style="min-width:min(260px,100%)"><strong class="num">${known(s)}/${s.questions.length} câu đã thuộc</strong><div class="meter" style="margin:8px 0 0"><i style="width:${pct(s)}%"></i></div></div></div>
  <nav class="tabs" aria-label="Mục trong học phần">${T.map(t=>`<a href="#/m/${esc(id)}${t[0]?'/'+t[0]:''}" ${tab===t[0]?'aria-current="page"':''}>${t[1]}</a>`).join('')}</nav><div id="tab"></div></div>`;
  tab==='tra-cuu'?lookup(s):tab==='ket-qua'?results(s):lessons(s);
}
function lessons(s){
  const w=wrong(s).length,f=flags(s.id).filter(n=>s.by.has(n)).length,m=s.mock,mc=m?m.matrix.reduce((a,x)=>a+x[2],0):0;
  $('#tab').innerHTML=`<div class="quick">
  ${m?`<button class="main" data-a="mock">${seal('hi',{cap:1})}${ic('clock')}<strong>Thi thử kết thúc học phần</strong><span class="sm mut">${mc} câu, ${m.min} phút, mỗi lần một đề khác</span></button>`:''}
  <button data-a="setup" data-k="flash">${ic('cards')}<strong>Flashcard</strong><span class="sm mut">Lật thẻ để nhớ nhanh</span></button>
  <button data-a="setup" data-k="wrong" ${w?'':'disabled'}>${ic('redo')}<strong>Ôn câu sai</strong><span class="sm mut">${w?w+' câu cần làm lại':'Chưa có câu sai'}</span></button>
  <button data-a="setup" data-k="flag" ${f?'':'disabled'}>${ic('flag')}<strong>Câu đánh dấu</strong><span class="sm mut">${f?f+' câu':'Chưa đánh dấu câu nào'}</span></button></div>
  <section class="sec"><h2>Luyện theo bài</h2><div class="legend"><span><span class="dots"><i class="ok"></i></span>Đã thuộc</span><span><span class="dots"><i class="bad"></i></span>Làm sai</span><span><span class="dots"><i></i></span>Chưa làm</span></div>
  <div class="sheet">${s.lessons.map((l,i)=>{const ns=range(l.from,l.to),x=st(s.id),k=ns.filter(n=>x[n]===1).length;
    return `<div class="les"><div><h3>${esc(l.t)}</h3><p class="sm mut num">Câu ${l.from} đến ${l.to}, đã thuộc ${k}/${ns.length}</p><div class="dots" aria-hidden="true">${ns.map(n=>`<i class="${x[n]===1?'ok':x[n]===0?'bad':''}"></i>`).join('')}</div></div>
    <button class="btn" data-a="setup" data-k="les" data-i="${i}" aria-label="Làm bài: ${esc(l.t)}">Làm bài</button></div>`}).join('')}</div>
  <div class="row" style="margin-top:14px"><button class="btn" data-a="setup" data-k="all">Làm cả ${s.questions.length} câu</button>${s.custom?'<button class="btn" data-a="export-sub">Tải file dữ liệu môn này</button><button class="btn ghost bad" data-a="del-sub">Xóa môn này</button>':''}</div>
  ${s.source?`<p class="sm mut" style="margin-top:20px;max-width:75ch">${esc(s.source)}</p>`:''}</section>`;
}
let F={q:'',u:'',s:'',hide:false,n:40};
function filtered(s){
  const k=fold(F.q.trim()),x=st(s.id),fl=flags(s.id),nt=NT[s.id]||{};
  return s.questions.filter(q=>(!F.u||q.u===F.u)&&(!F.s||(F.s==='bad'?x[q.n]===0:F.s==='new'?x[q.n]==null:F.s==='flag'?fl.includes(q.n):F.s==='note'?nt[q.n]:q.note))
    &&(!k||String(q.n)===k||fold(q.q+' '+q.o.join(' ')).includes(k)));
}
function lookup(s){
  const o=(v,t,c)=>`<option value="${esc(v)}" ${c===v?'selected':''}>${esc(t)}</option>`;
  $('#tab').innerHTML=`<div class="tools"><input type="search" id="fq" value="${esc(F.q)}" placeholder="Tìm theo từ khóa hoặc số câu" aria-label="Tìm câu hỏi">
  <select id="fu" aria-label="Lọc theo nội dung">${o('','Mọi nội dung',F.u)}${Object.entries(s.units||{}).sort(byUnit).map(([k,v])=>o(k,k+' '+v,F.u)).join('')}</select>
  <select id="fs" aria-label="Lọc theo tình trạng">${o('','Mọi câu',F.s)+o('bad','Làm sai',F.s)+o('new','Chưa làm',F.s)+o('flag','Đã đánh dấu',F.s)+o('note','Có ghi chú',F.s)+o('warn','Đáp án cần kiểm tra',F.s)}</select>
  <button class="btn" data-a="hide" aria-pressed="${F.hide}">Ẩn đáp án</button><button class="btn" data-a="print">In</button></div><div id="res"></div>`;
  found(s);
}
function found(s,all){
  const l=filtered(s),fl=flags(s.id),nt=NT[s.id]||{};
  $('#res').innerHTML=`<p class="sm mut" style="margin-bottom:10px">${l.length} câu</p>`+(l.length?`<div class="sheet">${l.slice(0,all?l.length:F.n).map(q=>`<article class="item"><div class="qh" style="margin:0"><b>Câu ${q.n}</b><span>${esc(q.u)}</span>${flagBtn(q.n,fl.includes(q.n))}</div><p class="qt">${esc(q.q)}</p>
  <ol>${q.o.map((t,i)=>`<li><b>${'ABCDEF'[i]}.</b>${i===q.a&&!F.hide?`<span class="hl">${esc(t)}</span>`:esc(t)}</li>`).join('')}</ol>${q.note&&!F.hide?`<p class="warn" style="margin-top:12px">${esc(q.note)}</p>`:''}${nt[q.n]?`<p class="sm" style="margin-top:10px"><strong>Ghi chú:</strong> ${esc(nt[q.n])}</p>`:''}</article>`).join('')}</div>
  ${!all&&l.length>F.n?'<p class="more" style="margin-top:16px;text-align:center"><button class="btn" data-a="more">Hiện thêm 40 câu</button></p>':''}`:'<div class="sheet empty">'+seal('sad')+'Không có câu nào khớp. Thử từ khóa ngắn hơn hoặc bỏ bớt bộ lọc.</div>');
}
const flagBtn=(n,on)=>`<button class="btn icon" data-a="flag" data-n="${n}" aria-pressed="${on}" aria-label="Đánh dấu câu ${n}">${ic('flag')}</button>`;
function results(s){
  const h=HS.filter(x=>x.sub===s.id),top10=h.filter(x=>x.kind==='mock').sort((a,b)=>b.score-a.score||a.sec-b.sec).slice(0,10);
  const row=(x,i)=>`<tr><td>${i!=null?`<strong>${i+1}.</strong> `:''}${esc(i!=null?x.name||'Bạn':x.title)}</td><td class="num"><strong>${mark(x.score)}</strong></td><td class="num">${x.right}/${x.total}</td><td class="num">${clock(x.sec)}</td><td>${when(x.t)}</td><td><button class="btn" data-a="open-hist" data-t="${x.t}">Xem lại</button></td></tr>`;
  const tb=(c,b)=>`<div class="sheet tbl"><table><thead><tr><th>${c}</th><th>Điểm</th><th>Đúng</th><th>Thời gian</th><th>Ngày làm</th><th></th></tr></thead><tbody>${b}</tbody></table></div>`;
  $('#tab').innerHTML=`<section><h2 style="margin-bottom:14px">Bảng xếp hạng thi thử trên máy này</h2>${top10.length?tb('Người thi',top10.map(row).join('')):`<div class="sheet empty">${seal('sleep')}Chưa có lượt thi thử nào.<br>${s.mock?'<button class="btn pri" data-a="mock">Thi thử ngay</button>':''}</div>`}</section>
  <section class="sec"><h2>Lịch sử làm bài</h2>${h.length?tb('Bài',h.map(x=>row(x)).join('')):'<div class="sheet empty">'+seal('sleep')+'Nộp một bài để bắt đầu có lịch sử.</div>'}</section>`;
}

/* ---------- chọn cách làm ---------- */
const byUnit=(a,b)=>a[0].localeCompare(b[0],'vi',{numeric:true});
function ask(html,cb){dlg.innerHTML=html;dlg.onclose=()=>{const v=dlg.returnValue;dlg.returnValue='';dlg.onclose=null;if(cb)cb(v)};dlg.returnValue='';dlg.showModal()}
function confirmBox(t,m,ok,cb,bad){ask(`<form method="dialog"><h2>${esc(t)}</h2><p>${esc(m)}</p><div class="foot"><button class="btn ghost" value="">Quay lại</button><button class="btn ${bad?'bad':'pri'}" value="ok">${esc(ok)}</button></div></form>`,v=>v==='ok'&&cb())}
const radio=(n,v,t,d,c)=>`<label><input type="radio" name="${n}" value="${v}" ${c?'checked':''}>${t}${d?`<span>${d}</span>`:''}</label>`;
function setup(s,k,i){
  const l=k==='les'?s.lessons[i]:null;
  const ns=l?range(l.from,l.to):k==='wrong'?wrong(s):k==='flag'?flags(s.id).filter(n=>s.by.has(n)):s.questions.map(q=>q.n);
  const title=l?l.t:k==='wrong'?'Ôn câu sai':k==='flag'?'Câu đánh dấu':k==='flash'?'Flashcard':'Toàn bộ câu hỏi';
  const min=l?l.min:Math.max(5,Math.ceil(ns.length*1.2)),pr=db.get('pref',{mode:'practice',layout:'one',mix:'1'});
  const mode=k==='flash'?'flash':pr.mode;
  ask(`<form method="dialog"><h2>${esc(title)}</h2><p class="mut" id="cnt">${ns.length} câu</p>
  ${k==='flash'?`<label class="fld">Phạm vi<select name="scope"><option value="">Toàn bộ môn</option>${wrong(s).length?'<option value="w">Các câu làm sai</option>':''}${s.lessons.map((x,j)=>`<option value="${j}">${esc(x.t)}</option>`).join('')}</select></label>`:''}
  <fieldset ${k==='flash'?'hidden':''}><legend>Cách làm</legend><div class="pick">${radio('mode','practice','Luyện tập','Biết đúng sai ngay, chọn lại tới khi đúng',mode==='practice')}${radio('mode','exam','Kiểm tra',`${min} phút, nộp bài mới xem đáp án`,mode==='exam')}${k==='flash'?radio('mode','flash','Flashcard','',true):''}</div></fieldset>
  ${k==='flash'?'':`<fieldset><legend>Hiển thị</legend><div class="pick">${radio('layout','one','Từng câu','',pr.layout!=='list')}${radio('layout','list','Cuộn cả đề','',pr.layout==='list')}</div></fieldset>`}
  <fieldset><legend>Thứ tự</legend><div class="pick">${radio('mix','1','Xáo trộn',k==='flash'?'':'Cả câu hỏi và đáp án',pr.mix!=='0')}${radio('mix','0','Theo đề gốc','',pr.mix==='0')}</div></fieldset>
  <div class="foot"><button class="btn ghost" value="">Đóng</button><button class="btn pri" value="ok">Bắt đầu</button></div></form>`,v=>{
    if(v!=='ok')return;
    const f=new FormData($('form',dlg)),m=f.get('mode');let list=ns,t=title;
    if(m!=='flash')db.set('pref',{mode:m,layout:f.get('layout'),mix:f.get('mix')});
    else if(f.get('scope')==='w'){list=wrong(s)}else if(f.get('scope')){const x=s.lessons[+f.get('scope')];list=range(x.from,x.to);t='Flashcard: '+x.t}
    begin(s,list,{title:t,mode:m,layout:f.get('layout')||'one',mix:f.get('mix')==='1',min,kind:k});
  });
}
function mock(s){
  const used=new Set(),pick=[];
  for(const [u,l,c] of s.mock.matrix){
    const free=s.questions.filter(q=>q.u===u&&!used.has(q.n)),a=shuffle(free.filter(q=>!q.l||q.l===l)),b=shuffle(free.filter(q=>q.l&&q.l!==l));
    for(const q of a.concat(b).slice(0,c)){used.add(q.n);pick.push(q.n)}
  }
  const go=()=>begin(s,pick,{title:'Thi thử kết thúc học phần',mode:'exam',layout:'one',mix:true,min:s.mock.min,kind:'mock'});
  confirmBox('Vào phòng thi thử',`${pick.length} câu trong ${s.mock.min} phút, chia đều theo các chương như bộ đề gốc. Hết giờ bài tự nộp.`,'Bắt đầu thi',go);
}
function begin(s,ns,o){
  const start=()=>{
    S={sub:s.id,title:o.title,mode:o.mode,layout:o.layout,kind:o.kind,min:o.min,left:o.min*60,sec:0,i:0,
      qs:(o.mix?shuffle(ns):ns).map(n=>({n,ord:o.mix&&o.mode!=='flash'?shuffle(range(0,s.by.get(n).o.length-1)):range(0,s.by.get(n).o.length-1),pick:[]}))};
    save();location.hash==='#/lam'?route():location.hash='#/lam';
  };
  if(S)confirmBox('Bạn còn một bài làm dở',`Bắt đầu bài mới sẽ bỏ bài "${S.title}".`,'Bỏ và làm bài mới',start);else start();
}

/* ---------- làm bài ---------- */
let tick,last,flip=false;
const cur=()=>sub(S.sub),ctx=()=>S&&location.hash==='#/lam'?S.sub:R.sub;
const right=x=>cur().by.get(x.n).a;
const done=x=>S.mode==='practice'?x.pick.includes(right(x)):x.pick.length>0;
function work(){
  if(!S||!cur()||!S.qs.every(x=>cur().by.has(x.n))){S=null;save();location.replace('#/');return}
  document.title=S.title+' | Đề cương QNU';last=Date.now();clearInterval(tick);
  tick=setInterval(()=>{
    if(!S)return clearInterval(tick);
    const n=Date.now(),d=(n-last)/1000;last=n;S.sec+=d;
    if(S.mode==='exam'){S.left-=d;for(const c of document.querySelectorAll('.clk')){c.textContent=clock(S.left);c.classList.toggle('low',S.left<300)}
      if(S.left<=0){if(dlg.open)dlg.close();toast('Hết giờ, bài đã được nộp.');return submit()}}
    if(Math.floor(S.sec)%5===0)save();
  },1000);
  S.mode==='flash'?flash():paint();
}
function workHead(){
  const n=S.qs.filter(done).length;
  const ex=S.mode==='exam',fl=S.mode==='flash',all=S.layout!=='one';
  header(`<div class="bar"><button class="btn ghost icon ${fl?'':'mob'}" data-a="leave" aria-label="Thoát, bài được lưu lại">${ic('back')}</button><div class="grow"><strong>${esc(S.title)}</strong><span class="sm mut num ${fl?'':'mob'}" id="prog">${fl?`Thẻ ${S.i+1}/${S.qs.length}`:`Đã làm ${n}/${S.qs.length}`}</span></div>
  ${ex?`<span class="clock clk mob ${S.left<300?'low':''}" role="timer">${clock(S.left)}</span>`:''}${fl?'':`<button class="btn soft dsk" data-a="whole">${all?'Làm từng câu':'Xem cả đề'}</button><button class="btn dang dsk" data-a="leave">${ex?'Thoát bài thi':'Thoát'}</button><button class="btn pri mob" data-a="submit">${ex?'Nộp bài':'Kết thúc'}</button>`}</div><div class="line ${fl?'':'mob'}"><i style="width:${(fl?S.i:n)/S.qs.length*100}%"></i></div>`);
}
const YAY=['Chính xác!','Đúng rồi, giỏi quá!','Chuẩn luôn!','Tuyệt vời, đúng rồi!','Đúng rồi, tiếp tục nhé!'];
function qCard(i){
  const x=S.qs[i],q=cur().by.get(x.n),pr=S.mode==='practice',d=done(x),miss=pr&&x.pick.length&&!d;
  return `<section class="sheet q" id="q${i}" aria-label="Câu ${i+1}">${S.layout==='one'?peek():''}<div class="qh"><b>Câu ${i+1}</b><span>${x.n!==i+1?'Câu '+x.n+' trong đề cương':''}</span>${flagBtn(x.n,flags(S.sub).includes(x.n))}</div>
  <p class="qt">${esc(q.q)}</p><div class="ops">${x.ord.map((o,p)=>{
    const pk=x.pick.includes(o),ok=pr&&d&&o===q.a,no=pr&&pk&&o!==q.a;
    return `<button class="op ${ok?'ok':no?'no':!pr&&pk?'sel':''}" data-a="pick" data-i="${i}" data-o="${o}" ${pr&&(d||pk)?'disabled':''} ${!pr?`aria-pressed="${pk}"`:''}><b>${'ABCDEF'[p]}</b><span>${esc(q.o[o])}</span>${ok?'<em>Đúng</em>':no?'<em>Sai</em>':''}</button>`}).join('')}</div>
  ${pr&&x.pick.length?`<div class="fb">${d?`<div class="say">${seal(x.shown?'hi':'joy')}<p class="msg ok" role="status">${x.shown?'Đáp án đúng được tô xanh. Câu này đã vào mục Ôn câu sai.':x.pick.length===1?YAY[x.n%YAY.length]:'Đúng rồi. Câu này đã vào mục Ôn câu sai để bạn làm lại.'}</p></div>`:`<div class="say">${seal('sad')}<div class="row"><p class="msg no" role="status">Chưa đúng rồi, bạn thử lại nhé.</p><button class="btn" data-a="show" data-i="${i}">Xem đáp án</button></div></div>`}
  ${d&&q.note?`<p class="warn">${esc(q.note)}</p>`:''}${d?noteBox(q,x.ord):''}</div>`:''}
  </section>`;
}
const noteBox=(q,ord)=>`<label class="sm">Ghi chú của bạn<textarea rows="2" data-note="${q.n}" placeholder="Mẹo nhớ, trang giáo trình...">${esc((NT[ctx()]||{})[q.n])}</textarea></label><div><button class="btn sm" data-a="copy" data-n="${q.n}">${ic('copy')}Sao chép câu hỏi</button></div>`;
function gridHTML(){
  return S.qs.map((x,i)=>{const d=done(x),pr=S.mode==='practice',c=pr?(d&&x.pick.length===1&&!x.shown?'ok':x.pick.length?'bad':''):d?'sel':'';
    return `<button data-a="go" data-i="${i}" class="${c} ${i===S.i&&S.layout==='one'?'cur':''} ${flags(S.sub).includes(x.n)?'mk':''}" aria-label="Câu ${i+1}${d?', đã làm':', chưa làm'}">${i+1}</button>`}).join('');
}
function sideHTML(){
  const n=S.qs.filter(done).length,t=S.qs.length,pc=Math.floor(n/t*100),ex=S.mode==='exam',ok=S.qs.filter(x=>x.pick[0]===right(x)&&!x.shown).length;
  return `<button class="btn ghost icon mob shut" data-a="sheet" aria-label="Đóng bảng câu">${ic('x')}</button>
  <div class="ring" role="img" aria-label="Hoàn thành ${pc}%"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle class="v" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="${n/t*100} 100" ${n?'':'visibility="hidden"'}/></svg><div aria-hidden="true"><b>${pc}%</b><span>Hoàn thành</span></div></div>
  <div class="tiles"><div><span>Tiến độ</span><b>${n}/${t} câu</b></div>${ex?`<div class="t2"><span>Còn lại</span><b class="clk ${S.left<300?'low':''}">${clock(S.left)}</b></div>`:`<div class="t2"><span>Đúng lần đầu</span><b>${ok} câu</b></div>`}</div>
  <h2>Bảng câu <span class="sm mut">${ex?'(tô màu: đã làm)':'(xanh: đúng, đỏ: sai)'}</span></h2><div class="grid" id="grid">${gridHTML()}</div>
  <button class="btn hand" data-a="submit">${ex?'Nộp bài thi':'Kết thúc luyện tập'}</button>${S.layout==='one'?'<p class="sm mut keys">Phím tắt: A B C D để chọn, mũi tên để chuyển câu, M để đánh dấu.</p>':''}`;
}
function unpickable(){return S.mode==='exam'&&S.qs[S.i].pick.length>0}
function paint(){
  workHead();
  const one=S.layout==='one',L=S.qs.length-1;
  app.innerHTML=`<div class="work ${one?'one':''}"><div>${one?qCard(S.i):S.qs.map((_,i)=>qCard(i)).join('')}
  <div class="nav ${one?'':'mob'}">${one?`<button class="btn" data-a="prev" ${S.i?'':'disabled'}>Câu trước</button>${S.mode==='exam'?`<button class="btn ghost dsk" id="unpick" data-a="unpick" ${unpickable()?'':'disabled'}>Bỏ chọn</button>`:''}`:''}<button class="btn mob" data-a="sheet">Bảng câu</button>${one?(S.i<L?'<button class="btn pri" data-a="next">Câu tiếp theo</button>':`<button class="btn pri" data-a="submit">${S.mode==='exam'?'Nộp bài':'Xem kết quả'}</button>`):''}</div></div>
  <aside class="sheet ans" id="ans" aria-label="Tiến độ và bảng câu">${sideHTML()}</aside></div>`;
  seeCur();
}
function seeCur(){const g=$('#grid'),b=g&&g.querySelector('.cur');if(b)g.scrollTop=b.offsetTop-g.clientHeight/2+b.offsetHeight/2}
function patch(i){
  const e=$('#q'+i);if(e)e.outerHTML=qCard(i);
  const y=$('#grid').scrollTop;$('#ans').innerHTML=sideHTML();$('#grid').scrollTop=y;
  const u=$('#unpick');if(u)u.disabled=!unpickable();workHead();
}
function go(i){if(i<0||i>=S.qs.length)return;S.i=i;save();if(S.layout==='one'){paint();scrollTo(0,0)}else{$('#ans').classList.remove('open');$('#q'+i).scrollIntoView()}}
function pick(i,o){
  const x=S.qs[i];
  if(S.mode==='practice'){
    if(done(x)||x.pick.includes(o))return;
    x.pick.push(o);if(x.pick.length===1)record(S.sub,x.n,o===right(x));
  }else x.pick=x.pick[0]===o?[]:[o];
  save();patch(i);
  const b=$(`#q${i} [data-o="${o}"]`);if(b&&!b.disabled)b.focus();
  else if(S.mode==='practice'&&done(x)&&S.layout==='one'){const nx=$('.nav .pri');if(nx)nx.focus({preventScroll:true})}
}
function trySubmit(){
  const b=S.qs.filter(x=>!done(x)).length;
  if(S.mode==='practice'&&b===S.qs.length){const id=S.sub;S=null;save();location.replace('#/m/'+id);return}
  if(!b)return submit();
  confirmBox(S.mode==='exam'?'Nộp bài?':'Kết thúc bài luyện tập?',S.mode==='exam'?`Còn ${b} câu chưa trả lời, các câu này tính là sai.`:`Còn ${b} câu chưa làm. Kết quả chỉ tính các câu đã làm.`,S.mode==='exam'?'Nộp bài':'Kết thúc',submit);
}
let R=null;
function submit(){
  clearInterval(tick);
  const ex=S.mode==='exam';
  let it=S.qs.map(x=>({n:x.n,ord:x.ord,p:x.pick.length?x.pick[0]:null,sh:x.shown}));
  if(ex)it.forEach(x=>record(S.sub,x.n,x.p===right(x)));else it=it.filter(x=>x.p!=null||x.sh);
  const r=it.filter(x=>x.p===right(x)).length,p=me();
  R={t:Date.now(),sub:S.sub,title:S.title,kind:S.kind,mode:S.mode,min:S.min,sec:Math.round(S.sec),right:r,total:it.length,score:it.length?Math.round(r/it.length*1000)/100:0,name:p?p.name:'',items:it};
  HS.unshift(R);HS=HS.slice(0,60);db.set('hist',HS);S=null;save();RF='bad';
  location.replace('#/xong');
}

/* ---------- flashcard ---------- */
function flash(){
  workHead();const x=S.qs[S.i],q=cur().by.get(x.n);
  app.innerHTML=`<div class="flash"><button class="card" data-a="flip" aria-live="polite">${flip?`<span class="sm">${esc(q.q)}</span><span class="a"><span class="hl">${esc(q.o[q.a])}</span></span>${q.note?`<span class="sm">${esc(q.note)}</span>`:''}`:`<span class="qt">${esc(q.q)}</span>`}<span class="sm mut">${flip?'Chạm để xem lại câu hỏi':'Chạm hoặc nhấn phím cách để xem đáp án'}</span></button>
  <div class="two">${flip?'<button class="btn" data-a="rate" data-v="0">Chưa thuộc</button><button class="btn pri" data-a="rate" data-v="1">Đã thuộc</button>':`<button class="btn" data-a="fprev" ${S.i?'':'disabled'}>Thẻ trước</button><button class="btn pri" data-a="flip">Lật thẻ</button>`}</div></div>`;
}
function rate(v){
  const x=S.qs[S.i];x.r=v;record(S.sub,x.n,!!v);flip=false;
  if(S.i<S.qs.length-1){S.i++;save();flash();return}
  const id=S.sub,no=S.qs.filter(x=>x.r===0).map(x=>x.n),t=S.title,all=S.qs.length;S=null;save();clearInterval(tick);
  header();app.innerHTML=`<div class="flash"><div class="sheet pad"><div style="width:150px;margin-bottom:14px">${seal('joy',{cap:1})}</div><h1>Hết bộ thẻ rồi!</h1><p style="margin:10px 0 20px">Bạn đã thuộc ${all-no.length}/${all} thẻ.${no.length?` Còn ${no.length} thẻ chưa thuộc.`:''}</p><div class="row">${no.length?'<button class="btn pri" id="again">Học lại thẻ chưa thuộc</button>':''}<a class="btn" href="#/m/${esc(id)}">Về học phần</a></div></div></div>`;
  if(no.length)$('#again').onclick=()=>begin(sub(id),no,{title:t,mode:'flash',layout:'one',mix:true,min:1,kind:'flash'});
}

/* ---------- kết quả ---------- */
let RF='bad';
function result(){
  if(!R||!sub(R.sub)){location.replace('#/');return}
  header();document.title='Kết quả | Đề cương QNU';
  const s=sub(R.sub),blank=R.items.filter(x=>x.p==null).length,U={};
  for(const x of R.items){const q=s.by.get(x.n);if(!q)continue;const u=U[q.u]||(U[q.u]=[0,0]);u[1]++;if(x.p===q.a)u[0]++}
  const bad=R.total-R.right;if(!bad)RF='all';
  app.innerHTML=`<div class="wrap"><div class="sheet score">${R.score>=8?confetti():''}${seal(R.score>=8?'joy':R.score>=5?'hi':'sad',{cap:R.score>=8})}<div class="big num">${mark(R.score)}<small>/10</small></div><div><h1 style="font-size:1.6rem">${esc(R.title)}</h1><p>${R.score>=8?'Xuất sắc! Bé hải cẩu tự hào về bạn lắm.':R.score>=5?'Khá ổn rồi, ôn thêm các câu sai là lên điểm ngay.':'Không sao cả, mình ôn lại từng câu sai nhé.'}</p>
  <div class="stats num"><span><b>${R.right}</b>đúng</span><span><b>${bad-blank}</b>sai</span>${blank?`<span><b>${blank}</b>bỏ trống</span>`:''}<span><b>${clock(R.sec)}</b>thời gian</span></div>
  <div class="row">${bad?`<button class="btn pri" data-a="retry">Làm lại ${bad} câu sai</button>`:''}<button class="btn ${bad?'':'pri'}" data-a="again">${R.kind==='mock'?'Thi đề khác':'Làm lại cả bài'}</button><a class="btn" href="#/m/${esc(R.sub)}">Về học phần</a></div></div></div>
  ${Object.keys(U).length>1?`<section class="sec"><h2>Theo nội dung</h2><div class="sheet pad">${Object.entries(U).sort(byUnit).map(([u,v])=>`<div class="ubar"><span>${esc(u)} ${esc((s.units||{})[u]||'')}</span><div class="meter"><i style="width:${v[0]/v[1]*100}%"></i></div><strong class="num">${v[0]}/${v[1]}</strong></div>`).join('')}</div></section>`:''}
  <section class="sec"><div class="row" style="justify-content:space-between;margin-bottom:14px"><h2>Xem lại bài</h2><div class="seg">${[['bad','Câu sai'],['all','Tất cả']].map(f=>`<button data-a="rf" data-v="${f[0]}" aria-pressed="${RF===f[0]}">${f[1]}</button>`).join('')}</div></div>
  ${R.items.map((x,i)=>{const q=s.by.get(x.n);if(!q||(RF==='bad'&&x.p===q.a))return '';
    return `<section class="sheet q"><div class="qh"><b>Câu ${i+1}</b><span>${x.p==null?'Bỏ trống':''}</span>${flagBtn(x.n,flags(R.sub).includes(x.n))}</div><p class="qt">${esc(q.q)}</p><div class="ops">${x.ord.map((o,p)=>`<div class="op ${o===q.a?'ok':o===x.p?'no':''}"><b>${'ABCDEF'[p]}</b><span>${esc(q.o[o])}</span>${o===q.a?'<em>Đáp án đúng</em>':o===x.p?'<em>Bạn chọn</em>':''}</div>`).join('')}</div><div class="fb">${q.note?`<p class="warn">${esc(q.note)}</p>`:''}${noteBox(q)}</div></section>`}).join('')}</section></div>`;
}

/* ---------- tải file ---------- */
function download(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/octet-stream'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}

/* ---------- hồ sơ ---------- */
const AV=['🐱','🐶','🐰','🐼','🦊','🐻','🐸','🐥','🐧','🐳','🐝','🦉','🌱','🌻','🌲','🌵','🌸','🍀','🍄','🌊','🤖','🧑‍🚀','🧑‍🎓','🥷'];
function profile(){
  const p=me()||{name:'',major:'',ava:AV[0]};
  ask(`<form method="dialog"><h2>Thông tin của bạn</h2><p class="mut sm">Chỉ lưu trên máy này.</p><label class="fld">Tên<input type="text" name="name" maxlength="40" value="${esc(p.name)}" autocomplete="name"></label><label class="fld">Ngành học<input type="text" name="major" maxlength="60" value="${esc(p.major)}"></label>
  <fieldset><legend>Biểu tượng</legend><div class="pick avas">${AV.map(a=>`<label><input type="radio" name="ava" value="${a}" ${a===p.ava?'checked':''}>${a}</label>`).join('')}</div></fieldset>
  <div class="foot"><button class="btn ghost" value="">Đóng</button><button class="btn pri" value="ok">Lưu</button></div></form>`,v=>{
    if(v!=='ok')return;const f=new FormData($('form',dlg)),n=f.get('name').trim();
    n?db.set('profile',{name:n,major:f.get('major').trim(),ava:f.get('ava')}):db.del('profile');route();
  });
}

/* bỏ mọi tiến độ của một môn trên máy này */
function forget(id){for(const [k,o] of [['st',ST],['flag',FL],['note',NT]]){delete o[id];db.set(k,o)}HS=HS.filter(h=>h.sub!==id);db.set('hist',HS);if(S&&S.sub===id){S=null;save()}}

/* ---------- sự kiện ---------- */
const here=()=>sub(location.hash.split('/')[2]);
const A={
  theme(){const d=document.documentElement;d.dataset.theme=isDark()?'light':'dark';db.set('theme',d.dataset.theme);paintTheme()},
  profile,
  drop(){confirmBox('Bỏ bài đang làm?','Phần đã làm trong bài này sẽ không được chấm.','Bỏ bài',()=>{S=null;save();route()},true)},
  mock(){mock(here())},setup(b){setup(here(),b.dataset.k,+b.dataset.i)},
  leave(){save();location.hash='#/m/'+S.sub},
  submit:trySubmit,prev(){go(S.i-1)},next(){go(S.i+1)},go(b){go(+b.dataset.i)},
  sheet(){$('#ans').classList.toggle('open');seeCur()},
  whole(){S.layout=S.layout==='one'?'all':'one';save();paint();if(S.layout==='one')scrollTo(0,0);else $('#q'+S.i).scrollIntoView()},
  unpick(){if(unpickable())pick(S.i,S.qs[S.i].pick[0])},
  pick(b){pick(+b.dataset.i,+b.dataset.o)},
  show(b){const x=S.qs[+b.dataset.i];x.shown=true;x.pick.push(right(x));save();patch(+b.dataset.i)},
  flag(b){
    const id=S&&location.hash==='#/lam'?S.sub:location.hash==='#/xong'?R.sub:here().id,n=+b.dataset.n,f=flags(id),i=f.indexOf(n);
    i<0?f.push(n):f.splice(i,1);db.set('flag',FL);b.setAttribute('aria-pressed',i<0);const g=$('#grid');if(g&&S)g.innerHTML=gridHTML();
  },
  copy(b){const q=sub(ctx()).by.get(+b.dataset.n),t=`Câu ${q.n}: ${q.q}\n${q.o.map((o,i)=>'ABCDEF'[i]+'. '+o).join('\n')}\nĐáp án trên web: ${'ABCDEF'[q.a]}`;
    (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('Đã sao chép, bạn có thể dán vào Zalo để hỏi.'),()=>toast('Trình duyệt không cho sao chép tự động.'))},
  flip(){flip=!flip;flash()},rate(b){rate(+b.dataset.v)},fprev(){S.i--;save();flash()},
  rf(b){RF=b.dataset.v;const y=scrollY;result();scrollTo(0,y)},
  retry(){const s=sub(R.sub);begin(s,R.items.filter(x=>s.by.has(x.n)&&x.p!==s.by.get(x.n).a).map(x=>x.n),{title:'Làm lại câu sai',mode:'practice',layout:'one',mix:true,min:10,kind:'wrong'})},
  again(){const s=sub(R.sub);R.kind==='mock'?mock(s):begin(s,R.items.map(x=>x.n).filter(n=>s.by.has(n)),{title:R.title,mode:R.mode,layout:'one',mix:true,min:R.min,kind:R.kind})},
  'open-hist'(b){R=HS.find(h=>h.t===+b.dataset.t);RF='bad';location.hash='#/xong'},
  hide(b){F.hide=!F.hide;b.setAttribute('aria-pressed',F.hide);found(here())},
  more(){F.n+=40;found(here())},
  print(){found(here(),true);print();found(here())},
  'export-sub'(){const {by,custom,...s}=here();download(s.id+'.js','(window.QNU_DATA=window.QNU_DATA||[]).push('+JSON.stringify(s)+');\n')},
  'del-sub'(){const s=here();confirmBox('Xóa môn này?',`"${s.name}" và tiến độ của môn sẽ bị xóa khỏi máy, không khôi phục được.`,'Xóa môn',()=>{db.set('custom',db.get('custom',[]).filter(x=>x.id!==s.id));forget(s.id);load();location.hash='#/'},true)},
  backup(){const o={};for(const k of ['profile','st','flag','note','hist','days','custom'])o[k]=db.get(k,null);download('tien-do-on-tap.json',JSON.stringify(o))},
  restore(){const i=document.createElement('input');i.type='file';i.accept='.json';i.onchange=async()=>{try{const o=JSON.parse(await i.files[0].text());if(!o||typeof o.st!=='object')throw 0;confirmBox('Khôi phục tiến độ?','Tiến độ hiện có trên máy này sẽ bị thay bằng bản sao lưu.','Khôi phục',()=>{for(const k of ['profile','st','flag','note','hist','days','custom'])o[k]!=null?db.set(k,o[k]):db.del(k);db.del('session');location.reload()})}catch(e){toast('File này không phải bản sao lưu tiến độ.')}};i.click()}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled&&A[b.dataset.a])A[b.dataset.a](b)});
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.dataset.note){const id=ctx(),o=NT[id]||(NT[id]={});t.value.trim()?o[t.dataset.note]=t.value:delete o[t.dataset.note];db.set('note',NT)}
  else if(t.id==='fq'){F.q=t.value;F.n=40;found(here())}
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='fu'||t.id==='fs'){F[t.id[1]]=t.value;F.n=40;found(here())}
  else if(t.name==='scope'){const s=here(),l=s.lessons[+t.value];$('#cnt').textContent=(t.value==='w'?wrong(s).length:t.value?l.to-l.from+1:s.questions.length)+' câu'}
});
document.addEventListener('keydown',e=>{
  if(location.hash!=='#/lam'||!S||dlg.open||e.ctrlKey||e.metaKey||e.altKey||/TEXTAREA|INPUT|SELECT/.test(e.target.tagName))return;
  const k=e.key.toLowerCase();
  if(S.mode==='flash'){
    if(k===' '){e.preventDefault();A.flip()}else if(flip&&(k==='arrowright'||k==='2'))rate(1);else if(flip&&(k==='arrowleft'||k==='1'))rate(0);
    return;
  }
  if(S.layout!=='one')return;
  const p='abcd'.includes(k)?'abcd'.indexOf(k):'1234'.includes(k)?'1234'.indexOf(k):-1,x=S.qs[S.i];
  if(p>=0&&p<x.ord.length)pick(S.i,x.ord[p]);
  else if(k==='arrowright')go(S.i+1);else if(k==='arrowleft')go(S.i-1);
  else if(k==='m')A.flag($(`#q${S.i} [data-a=flag]`));
});
addEventListener('beforeunload',()=>{if(S&&location.hash==='#/lam')save()});

/* ---------- điều hướng ---------- */
function route(){
  clearInterval(tick);flip=false;
  const h=location.hash.replace(/^#\/?/,'').split('/');
  if(dlg.open)dlg.close();
  h[0]==='m'?subject(h[1],h[2]||''):h[0]==='lam'?work():h[0]==='xong'?result():h[0]==='admin'?ADM.route(h):home();
}
addEventListener('hashchange',()=>{if(!location.hash.startsWith('#/m/'))F={q:'',u:'',s:'',hide:false,n:40};route();scrollTo(0,0);app.focus({preventScroll:true})});
const ADM=window.QNU_ADMIN({app,dlg,esc,ic,seal,ask,confirmBox,toast,db,fold,header,download,load,sub,subs:()=>SUBS,forget});
load();route();
})();
