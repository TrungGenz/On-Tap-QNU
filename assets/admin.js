/* Trang quản trị: đọc file đề và đáp án, soát câu, rồi đưa môn lên web.
   Quyền đưa lên web nằm ở mã truy cập GitHub của quản trị viên. Mã chỉ lưu trên máy này và chỉ gửi tới api.github.com. */
window.QNU_ADMIN=function(X){
'use strict';
const {app,esc,ic,seal,ask,confirmBox,toast,db,fold,header,download,sub}=X,I=window.QNU_IMPORT,$=(s,r=app)=>r.querySelector(s),L='ABCDEF';
const local=/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)||location.protocol==='file:',canDir=local&&'showDirectoryPicker' in window;
let D=null,FS=[],view={f:'chk',q:'',n:20,ids:null},busy=false;

/* ---------- GitHub ---------- */
const store={get(){try{return JSON.parse(sessionStorage.getItem('qnu.gh')||localStorage.getItem('qnu.gh'))}catch(e){return null}},
  set(v,keep){const s=JSON.stringify(v);sessionStorage.setItem('qnu.gh',s);keep?localStorage.setItem('qnu.gh',s):localStorage.removeItem('qnu.gh')},
  del(){sessionStorage.removeItem('qnu.gh');localStorage.removeItem('qnu.gh')}};
let G=store.get();
const say=(t,s)=>Object.assign(Error(t),{status:s});
async function api(path,o={}){
  let r;
  try{r=await fetch('https://api.github.com/repos/'+G.repo+path,{method:o.method||'GET',cache:'no-store',headers:{Authorization:'Bearer '+G.token,Accept:o.raw?'application/vnd.github.raw+json':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},body:o.body?JSON.stringify(o.body):undefined})}
  catch(e){throw say('Không kết nối được GitHub. Kiểm tra mạng rồi thử lại.',0)}
  if(r.ok)return o.raw?r.text():r.json();
  throw say(r.status===401?'Mã truy cập sai hoặc đã hết hạn.':r.status===403?'Mã này không có quyền ghi. Khi tạo mã cần chọn Contents: Read and write cho đúng kho.':r.status===404?'Không tìm thấy kho, hoặc mã truy cập không được cấp cho kho này.':r.status===409?'Kho đang trống. Tạo một file README trên GitHub rồi thử lại.':'GitHub báo lỗi '+r.status+'.',r.status);
}
const enc=p=>p.split('/').map(encodeURIComponent).join('/');
const getFile=async p=>{try{return await api('/contents/'+enc(G.dir+p)+'?ref='+encodeURIComponent(G.branch),{raw:true})}catch(e){if(e.status===404)return null;throw e}};
/* build() trả về {đường dẫn: nội dung hoặc null để xóa}; tất cả vào chung một lần lưu */
async function commit(msg,build){
  for(let k=0;;k++){
    const ref=await api('/git/ref/heads/'+enc(G.branch)),base=await api('/git/commits/'+ref.object.sha),files=await build();
    const tree=await api('/git/trees',{method:'POST',body:{base_tree:base.tree.sha,tree:Object.entries(files).map(([p,c])=>({path:G.dir+p,mode:'100644',type:'blob',...(c==null?{sha:null}:{content:c})}))}});
    const c=await api('/git/commits',{method:'POST',body:{message:msg,tree:tree.sha,parents:[ref.object.sha]}});
    try{await api('/git/refs/heads/'+enc(G.branch),{method:'PATCH',body:{sha:c.sha,force:false}});return}
    catch(e){if(e.status!==422||k>1)throw e} /* có người vừa lưu trước, làm lại trên bản mới */
  }
}
/* ---------- danh sách môn ---------- */
const listOf=t=>{const m=String(t||'').match(/QNU_LIST\s*=\s*(\[[\s\S]*?\]);/);if(!m)throw say('File data/list.js không đúng dạng.');return JSON.parse(m[1]).filter(x=>/^[a-z0-9-]+$/.test(x.id))};
const listText=l=>`/* Danh sách môn trên web. Trang quản trị tự ghi lại file này, không cần sửa tay. */\nwindow.QNU_LIST=${JSON.stringify(l)};\nQNU_LIST.forEach(function(m){document.write('<script src="data/'+m.id+'.js?v='+m.v+'"><\\/script>')});\n`;
const subText=s=>'(window.QNU_DATA=window.QNU_DATA||[]).push('+JSON.stringify(s).replace(/\{"n":/g,'\n{"n":')+');\n';
const parseSub=t=>JSON.parse(t.slice(t.indexOf('push(')+5,t.lastIndexOf(')')));
const withSub=(l,id)=>{const v=Date.now(),e=l.find(x=>x.id===id);return e?l.map(x=>x===e?{id,v}:x):[...l,{id,v}]};

/* ---------- thư mục web trên máy ---------- */
let dirH=null;
async function webDir(){
  if(!dirH){const h=await showDirectoryPicker({mode:'readwrite'});try{await(await h.getDirectoryHandle('data')).getFileHandle('list.js')}catch(e){throw say('Đây không phải thư mục web. Hãy chọn thư mục có file index.html và thư mục data.')}dirH=h}
  const d=await dirH.getDirectoryHandle('data');
  return {read:async n=>(await(await d.getFileHandle(n)).getFile()).text(),write:async(n,t)=>{const w=await(await d.getFileHandle(n,{create:true})).createWritable();await w.write(t);await w.close()}};
}

/* ---------- soát lỗi ---------- */
const key=q=>fold(q.q+'|'+q.o.map(x=>x).sort().join('|')).replace(/[^a-z0-9|]/g,'');
const DUP=/(?<!\p{L})(\p{L}{2,})\s+\1(?!\p{L})/iu,OKDUP=/^(luôn|ngày|đời|người|nhà|dần|mãi|từ|thường|hằng|song|riêng|đều|nơi|lớp|ngành|xanh|vừa|vi|năm|chung|muôn|lâu|rất|gia)$/i;
function scan(){
  const seen=new Map();
  D.questions.forEach((q,i)=>{
    const h=[],s=[],o=q.o.filter(x=>x.trim());
    if(q.q.trim().length<4)h.push('Thiếu nội dung câu hỏi.');
    if(o.length<2)h.push('Thiếu phương án trả lời.');else if(o.length<4)s.push('Chỉ có '+o.length+' phương án.');
    if(q.o.some((x,j)=>!x.trim()&&q.o.slice(j+1).some(y=>y.trim())))h.push('Có phương án bị bỏ trống ở giữa.');
    if(!(q.a>=0)||!(q.o[q.a]||'').trim())h.push('Chưa có đáp án.');
    if(new Set(o.map(x=>x.trim().toLowerCase())).size<o.length)s.push('Có hai phương án giống nhau.');
    const m=[q.q,...q.o].map(t=>t.match(DUP)).find(m=>m&&!OKDUP.test(m[1]));if(m)s.push('Chữ "'+m[1]+'" bị lặp.');
    const k=key(q);if(seen.has(k))s.push('Trùng với câu '+(seen.get(k)+1)+'.');else seen.set(k,i);
    q._h=h;q._s=q.seen?[]:s.concat(q.chk||[]);
  });
}
const need=q=>q._h.length||q._s.length;

/* ---------- từ file thành môn ---------- */
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
function build(){
  const qf=FS.filter(f=>f.r&&f.r.kind==='q'),kf=FS.filter(f=>f.r&&f.r.kind==='k'),paste=$('#akey')?I.keyParts($('#akey').value):{a:[],parts:[]};
  const K={a:kf.flatMap(f=>f.r.a).concat(paste.a),parts:kf.length===1&&!paste.a.length?kf[0].r.parts:kf.length?[]:paste.parts};
  const al=I.align(I.runs(qf.map(f=>({name:f.name,qs:f.r.qs}))),K.parts),R=al.R,tot=R.reduce((a,r)=>a+r.qs.length,0),msg=[];
  if(K.a.length&&K.a.length!==tot)msg.push(`Có ${tot} câu hỏi nhưng ${K.a.length} đáp án. Có thể thiếu file, hoặc thứ tự file chưa đúng.`);
  if(al.moved)msg.push('Thứ tự các phần trong đề khác bảng đáp án, máy đã xếp lại theo bảng đáp án.');
  if(al.unsure)msg.push('Có nhiều phần cùng số câu nên máy không chắc phần nào ứng với đáp án nào. Hãy thử vài câu ở mỗi phần trước khi đưa lên web.');
  return {R,K,tot,msg};
}
function merge(){
  const {R,K,msg}=build(),qs=[],les=[],base=D.questions.length,units={...D.units};
  let hu=Object.keys(units).filter(u=>/^c\d+$/.test(u)).length;const hs=new Map();
  const N=R.reduce((a,r)=>a+r.qs.length,0),raw=R.flatMap(r=>r.qs),full=K.a.length===N;
  for(const [i,q] of raw.entries()){
    const k=K.a[i];let u=q.u;
    if(!u&&q.h){if(!hs.has(q.h)){hs.set(q.h,'c'+ ++hu);units['c'+hu]=q.h}u=hs.get(q.h)}
    if(u&&!(u in units))units[u]='';
    const chk=[...(q.chk||[])],a=full?k:q.a;
    if(full&&q.a>=0&&a!==q.a)chk.push(`Đề đánh dấu ${L[q.a]} nhưng bảng đáp án ghi ${L[a]}.`);
    qs.push({q:q.q,o:q.o.slice(),a,u:u||'',l:q.l||0,note:'',chk});
  }
  /* chia bài: theo các phần của bảng đáp án hoặc của đề, phần dài thì theo chương, không có chương thì mỗi bài 40 câu */
  const seg=K.parts.length>1&&full?K.parts.map(p=>({t:p.t,n:p.n})):R.map((r,i)=>({t:r.yr&&r.qs.length<=60?'Câu hỏi bổ sung năm học '+r.yr:r.name+(R.filter(x=>x.name===r.name).length>1?', phần '+(R.slice(0,i).filter(x=>x.name===r.name).length+1):''),n:r.qs.length}));
  let p0=0;
  for(const s of seg){
    const n=s.n,l=raw.slice(p0,p0+n),at=base+p0,name=cap(s.t.replace(/\s*–\s*/g,' - '));p0+=n;
    const cuts=g=>{const c=[0];if(n>50)for(let i=1;i<n;i++)if(g(l[i])!==g(l[i-1]))c.push(i);return c},big=q=>q.h||q.u.split('.')[0];
    let cut=cuts(q=>q.h||q.u);const fine=cut.length<=n/20;if(!fine)cut=cuts(big);
    if(cut.length>1&&cut.length<=n/15)cut.forEach((c,i)=>{const q=l[c];les.push({t:cap(q.h||(q.u?(fine?'Mục '+q.u:'Chương '+big(q)):name)),to:at+(cut[i+1]||n)})});
    else if(n>60)for(let c=0;c<n;c+=40)les.push({t:`${name}, câu ${c+1} đến ${Math.min(n,c+40)}`,to:at+Math.min(n,c+40)});
    else les.push({t:name,to:at+n});
  }
  D.questions.push(...qs);D.lessons.push(...les);D.units=units;D.msg=msg;D.mock=null;
  scan();keep();
}
/* môn hoàn chỉnh đúng dạng dữ liệu của web */
function pack(){
  const qs=D.questions.map((q,i)=>{const o=q.o.map(x=>x.trim());while(o.length&&!o[o.length-1])o.pop();const r={n:i+1,u:q.u||'',l:q.l||0,q:q.q.trim(),o,a:q.a};if(q.note&&q.note.trim())r.note=q.note.trim();return r});
  let p=0;const les=[];for(const l of D.lessons){const to=Math.min(qs.length,l.to);if(to>p)les.push({t:l.t.trim()||'Bài '+(les.length+1),from:p+1,to,min:Math.max(5,to-p)});p=Math.max(p,to)}
  if(p<qs.length)les.push({t:les.length?'Các câu còn lại':D.name,from:p+1,to:qs.length,min:qs.length-p});
  const cu={};qs.forEach(q=>cu[q.u]=(cu[q.u]||0)+1);
  let mock=D.mock;
  if(!mock||mock.matrix.some(m=>(cu[m[0]]||0)<m[2])){
    const N=Math.min(40,qs.length),m=Object.entries(cu).map(([u,c])=>[u,0,Math.floor(c*N/qs.length)]);
    for(let i=0,r=N-m.reduce((x,y)=>x+y[2],0);r>0;i=(i+1)%m.length)if(m[i][2]<cu[m[i][0]]){m[i][2]++;r--}
    mock={min:Math.ceil(N*1.5),matrix:m.filter(x=>x[2])};
  }
  const units={};for(const u in D.units)if(cu[u])units[u]=D.units[u];
  let id=D.id;if(!id){const b=fold(D.name).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'mon';id=b;for(let i=2;sub(id);i++)id=b+'-'+i}
  return {id,code:D.code||'',name:D.name.trim(),course:D.course||'',source:D.source.trim(),units,lessons:les,mock,questions:qs};
}

/* ---------- bản nháp ---------- */
let kt;const keep=now=>{clearTimeout(kt);const f=()=>{if(D&&D.questions.length)try{localStorage.setItem('qnu.draft',JSON.stringify({D}))}catch(e){}};now?f():kt=setTimeout(f,600)};
const dropDraft=()=>{clearTimeout(kt);db.del('draft');D=null;FS=[]};
const fresh=s=>s?{id:s.id,code:s.code,course:s.course,name:s.name,source:s.source||'',units:{...s.units},lessons:s.lessons.map(l=>({t:l.t,to:l.to})),mock:s.mock,custom:!!s.custom,questions:s.questions.map(q=>({q:q.q,o:q.o.slice(),a:q.a,u:q.u,l:q.l,note:q.note||'',chk:[],seen:true})),msg:[]}
  :{id:'',name:'',source:'',units:{},lessons:[],mock:null,questions:[],msg:[]};

/* ---------- trang chính ---------- */
/* chưa đăng nhập thì chỉ thấy ô đăng nhập */
function gate(){
  header();document.title='Quản trị | Đề cương QNU';
  app.innerHTML=`<div class="wrap" style="max-width:560px"><div class="sheet pad" style="text-align:center"><div style="width:130px;margin:0 auto 14px">${seal('hi')}</div><h1 style="font-size:1.8rem">Dành cho quản trị viên</h1><p style="margin:10px 0 20px">Đăng nhập bằng mã truy cập để thêm, sửa hoặc xóa môn. Nếu bạn chỉ vào học thì không cần trang này.</p><div class="row" style="justify-content:center"><a class="btn" href="#/">Về trang chủ</a><button class="btn pri" data-d="login">Đăng nhập</button></div></div></div>`;
  login();
}
function home(){
  if(!G)return gate();
  header();document.title='Quản trị | Đề cương QNU';
  const dr=db.get('draft',null),S=X.subs();
  app.innerHTML=`<div class="wrap adm"><div class="head"><div><a class="sm" href="#/">Trang chủ</a><h1>Quản trị</h1><p>Thả file đề và file đáp án vào, máy tự tách câu và ghép đáp án. Bạn soát lại rồi đưa lên web cho mọi người.</p></div><a class="btn pri" href="#/admin/moi">Thêm môn mới</a></div>
  ${dr&&dr.D&&dr.D.questions.length?`<div class="resume"><div><strong>Bản nháp: ${esc(dr.D.name||'chưa đặt tên')}</strong><div class="sm">${dr.D.questions.length} câu, chưa lưu</div></div><div class="row"><button class="btn ghost" data-d="nodraft">Bỏ bản nháp</button><button class="btn" data-d="draft">Mở tiếp</button></div></div>`:''}
  <div class="home"><section><div class="sheet">${S.map((s,i)=>`<div class="les"><div><h3>${esc(s.name)}</h3><p class="sm mut">${s.questions.length} câu${s.custom?', chỉ có trên máy này':''}</p></div><div class="row"><a class="btn" href="#/admin/sua/${esc(s.id)}">Sửa</a><button class="btn bad" data-d="rm" data-id="${esc(s.id)}">Xóa</button></div></div>`).join('')||'<p class="empty">Chưa có môn nào.</p>'}</div></section>
  <aside class="side"><div class="sheet pad"><h2>Đã đăng nhập</h2><p class="sm" style="margin:6px 0 14px">Kho <strong>${esc(G.repo)}</strong>, nhánh ${esc(G.branch)}. Bạn có thể đưa môn lên web cho mọi người.</p>${G.site?(local&&location.protocol!=='file:'?'<button class="btn" data-d="look" style="margin-bottom:10px">Cập nhật giao diện web</button>':''):`<p class="warn" style="margin-bottom:14px">Kho này chưa có web ôn tập.</p>${location.protocol==='file:'?'<p class="sm">Mở web bằng http://localhost để đưa cả web lên kho.</p>':'<button class="btn pri" data-d="site">Đưa cả web lên kho này</button>'}`}<button class="btn ghost" data-d="out">Đăng xuất</button></div></aside></div></div>`;
}
function login(){
  const guess=location.hostname.endsWith('.github.io')?location.hostname.split('.')[0]+'/'+(location.pathname.split('/')[1]||location.hostname):'';
  ask(`<form method="dialog" autocomplete="off"><h2>Đăng nhập quản trị</h2><label class="fld">Kho GitHub chứa web<input type="text" id="ghr" value="${esc(guess)}" placeholder="ten-tai-khoan/ten-kho" autocapitalize="off" spellcheck="false"></label>
  <label class="fld">Mã truy cập<input type="password" id="ght" autocomplete="off" placeholder="github_pat_..."></label>
  <details class="sm" style="margin-top:12px"><summary>Lấy mã truy cập ở đâu?</summary><ol style="padding-left:20px"><li>Mở <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">trang tạo mã của GitHub</a>.</li><li>Ở Repository access, chọn Only select repositories rồi chọn kho chứa web.</li><li>Ở Permissions, thêm Contents và đặt Read and write.</li><li>Tạo mã, sao chép rồi dán vào đây. Đừng gửi mã này cho ai.</li></ol></details>
  <label class="tick"><input type="checkbox" id="ghk">Nhớ trên máy này (đừng chọn nếu dùng máy chung)</label><p class="msg no" id="ghe" role="alert"></p>
  <div class="foot"><button class="btn ghost" value="">Đóng</button><button type="button" class="btn pri" data-d="signin">Đăng nhập</button></div></form>`);
}
async function signin(b){
  const q=s=>X.dlg.querySelector(s),repo=q('#ghr').value.trim().replace(/^https?:\/\/github\.com\//,'').replace(/\.git$|\/$/g,''),token=q('#ght').value.trim(),err=t=>q('#ghe').textContent=t;
  if(!/^[\w.-]+\/[\w.-]+$/.test(repo))return err('Tên kho có dạng ten-tai-khoan/ten-kho.');
  if(!token)return err('Bạn chưa dán mã truy cập.');
  const old=G;b.disabled=true;err('');
  try{
    G={repo,token,branch:'main',dir:''};
    const r=await api('');if(!r.permissions||!r.permissions.push)throw say('Tài khoản này không có quyền sửa kho '+repo+'.');
    G.branch=r.default_branch;
    try{const p=await api('/pages');if(p.source){G.branch=p.source.branch;G.dir=p.source.path==='/'?'':p.source.path.slice(1)+'/'}}catch(e){}
    G.site=(await getFile('data/list.js'))!=null;
    store.set(G,q('#ghk').checked);X.dlg.close();toast('Đã đăng nhập.');if(!$('#arev'))go(location.hash.split('/').slice(1));
  }catch(e){G=old;b.disabled=false;err(e.message)}
}

/* ---------- soạn môn ---------- */
async function edit(id,keepD){
  if(!G)return gate();
  header();view={f:'chk',q:'',n:20,ids:null};
  if(!keepD){
    FS=[];let s=null;
    if(id){
      s=sub(id);if(!s){location.replace('#/admin');return}
      if(G&&G.site&&!s.custom){app.innerHTML='<div class="wrap"><p class="mut">Đang tải bản mới nhất...</p></div>';try{const t=await getFile('data/'+id+'.js');if(t)s=parseSub(t)}catch(e){toast(e.message)}if(!location.hash.endsWith('/'+id))return}
    }
    D=fresh(s);
  }
  document.title=(D.id?'Sửa môn':'Thêm môn')+' | Đề cương QNU';scan();if(!D.questions.some(need))view.f='all';draw();
}
function draw(){
  const n=D.questions.length;
  app.innerHTML=`<div class="wrap adm"><div class="head"><div><a class="sm" href="#/admin">Quản trị</a><h1>${D.id?'Sửa môn':'Thêm môn'}</h1></div></div>
  <section class="sheet pad"><label class="fld" style="margin:0">Tên môn<input type="text" id="aname" value="${esc(D.name)}" placeholder="Ví dụ: Lịch sử Đảng Cộng sản Việt Nam" maxlength="90"></label>
  <label class="fld">Ghi chú về nguồn (không bắt buộc)<input type="text" id="asrc" value="${esc(D.source)}" placeholder="Ví dụ: Đề cương khoa phát, đáp án tham khảo"></label></section>
  <section class="sheet pad" style="margin-top:16px"><h2>${n?'Thêm câu từ file':'File đề và đáp án'}</h2>
  <label class="drop" id="drop">${seal('hi')}<span><strong>Thả file vào đây hoặc bấm để chọn</strong><span class="sm mut">Chọn nhiều file cùng lúc: .docx, .xlsx, .pdf, .txt. Máy tự biết file nào là đề, file nào là đáp án. Đáp án in đậm, tô màu hoặc gạch chân trong đề cũng nhận ra.</span></span><input type="file" id="afile" multiple accept=".docx,.xlsx,.xlsm,.pdf,.txt"></label>
  <div id="afiles"></div><details class="sm"><summary>Dán bảng đáp án bằng tay</summary><textarea id="akey" rows="4" placeholder="1C 2C 3A hoặc C C A D" aria-label="Bảng đáp án"></textarea></details><div id="asum" role="status"></div></section>
  <div id="arev"></div></div>`;
  files();review();
}
function files(){
  const e=$('#afiles');if(!e)return;
  e.innerHTML=FS.length?`<ul class="list">${FS.map((f,i)=>`<li><span><strong>${esc(f.name)}</strong><br><span class="sm ${f.err?'bad':'mut'}">${f.err?esc(f.err):!f.r?'Đang đọc'+(f.pg||'')+'...':f.r.kind==='k'?'Đáp án: '+f.r.a.length+' câu'+(f.r.parts.length?', '+f.r.parts.length+' phần':''):'Đề: '+f.r.qs.length+' câu'+(f.r.by?', đáp án '+esc(f.r.by):'')}</span></span><span class="row" style="flex-wrap:nowrap;gap:4px">${FS.length>1?`<button class="btn ghost icon" data-d="up" data-i="${i}" ${i?'':'disabled'} aria-label="Đưa ${esc(f.name)} lên trước"><span class="upi">${ic('back')}</span></button>`:''}<button class="btn ghost icon" data-d="unfile" data-i="${i}" aria-label="Bỏ ${esc(f.name)}">${ic('x')}</button></span></li>`).join('')}</ul>`:'';
  sum();
}
function sum(){
  const e=$('#asum');if(!e)return;
  if(FS.some(f=>!f.r&&!f.err)||!FS.some(f=>f.r&&f.r.kind==='q')){e.innerHTML=FS.some(f=>f.r)&&!FS.some(f=>!f.r&&!f.err)?'<p class="warn">Mới có đáp án, bạn thêm file đề nữa nhé.</p>':'';return}
  const {R,K,tot,msg}=build(),no=K.a.length===tot?0:R.reduce((a,r)=>a+r.qs.filter(q=>q.a<0).length,0);
  e.innerHTML=`${msg.concat(no?[no+' câu chưa có đáp án. Thêm file đáp án, hoặc chọn tay ở bước soát.']:[]).map(m=>`<p class="warn">${esc(m)}</p>`).join('')}<button class="btn pri" data-d="merge">${D.questions.length?'Thêm':'Tạo'} ${tot} câu</button>`;
}
async function take(l){
  const nw=[...l].filter(f=>!FS.some(x=>x.name===f.name&&x.f.size===f.size)).map(f=>({name:f.name,f}));
  /* đề chính trước, các bộ bổ sung theo năm học sau */
  FS=FS.concat(nw).sort((a,b)=>I.year(a.name).localeCompare(I.year(b.name))||a.name.localeCompare(b.name,'vi',{numeric:true}));files();
  for(const x of nw){
    try{x.r=await I.file(x.f,(i,n)=>{x.pg=` trang ${i}/${n}`;if(i%10===1)files()})}catch(e){x.err=e.message||'Không đọc được file này.'}
    files();
  }
}
function counts(){return {h:D.questions.filter(q=>q._h.length).length,s:D.questions.filter(need).length}}
function review(){
  const e=$('#arev');if(!e)return;if(!D.questions.length){e.innerHTML='';return}
  const c=counts(),n=D.questions.length;
  if(!view.ids){const k=fold(view.q.trim());view.ids=D.questions.filter((q,i)=>(view.f==='all'||need(q))&&(!k||String(i+1)===k||fold(q.q+' '+q.o.join(' ')).includes(k)))}
  const l=view.ids.filter(q=>D.questions.includes(q));
  e.innerHTML=`<section class="sec"><h2>Chia bài</h2><div class="sheet pad"><p class="sm mut" style="margin-bottom:10px">Mỗi bài gồm các câu liền nhau. Sửa tên bài và số câu cuối cùng của bài.</p>${D.lessons.map((x,i)=>`<div class="lrow"><input type="text" value="${esc(x.t)}" data-lt="${i}" aria-label="Tên bài ${i+1}"><span class="sm mut num">câu ${i?D.lessons[i-1].to+1:1} đến</span><input type="number" min="1" max="${n}" value="${x.to}" data-le="${i}" aria-label="Câu cuối của bài ${i+1}"><button class="btn ghost icon" data-d="lrm" data-i="${i}" aria-label="Bỏ bài ${i+1}">${ic('x')}</button></div>`).join('')}<button class="btn" data-d="ladd" style="margin-top:10px">Thêm bài</button></div></section>
  <section class="sec"><h2>Soát ${n} câu</h2>${D.msg.map(m=>`<p class="warn" style="margin-bottom:10px">${esc(m)}</p>`).join('')}
  <div class="row" style="margin-bottom:14px"><div class="seg"><button data-d="vf" data-v="chk" aria-pressed="${view.f==='chk'}">Cần xem (<span id="cchk">${c.s}</span>)</button><button data-d="vf" data-v="all" aria-pressed="${view.f==='all'}">Tất cả (${n})</button></div><input type="search" id="aq" value="${esc(view.q)}" placeholder="Tìm từ khóa hoặc số câu" aria-label="Tìm câu" style="flex:1 1 200px;width:auto"></div>
  <div id="aqs">${l.slice(0,view.n).map(q=>card(q)).join('')||`<div class="sheet empty">${seal('joy')}${view.q?'Không có câu nào khớp.':'Không còn câu nào cần xem.'}</div>`}</div>${l.length>view.n?`<p style="text-align:center;margin-top:16px"><button class="btn" data-d="vmore">Hiện thêm câu</button></p>`:''}</section>
  <div class="save"><div id="ast">${status()}</div><div class="row">${canDir?'<button class="btn" data-d="todir">Lưu vào thư mục web</button>':''}<button class="btn" data-d="dl">Tải file môn</button><button class="btn pri" data-d="publish">Đưa lên web</button></div></div>`;
}
const status=()=>{const c=counts();return c.h?`<strong class="bad">Còn ${c.h} câu phải sửa</strong>`:c.s?`<strong>${c.s} câu nên xem lại</strong>`:'<strong>Sẵn sàng</strong>'};
const rows=t=>Math.max(1,Math.ceil(t.length/70)+(t.match(/\n/g)||[]).length);
function card(q){
  const i=D.questions.indexOf(q);if(!q.uid)q.uid='u'+Math.random().toString(36).slice(2,9);const o=q.o.concat(['','','','']).slice(0,Math.max(4,q.o.length));
  return `<section class="sheet q aq" id="${q.uid}"><div class="qh"><b>Câu ${i+1}</b><span>${esc(q.u?((D.units[q.u]||'')&&(/^c\d/.test(q.u)?D.units[q.u]:q.u+' '+D.units[q.u])||q.u):'')}</span><button class="btn ghost bad" data-d="qrm">Xóa câu</button></div>
  <div class="ach">${chks(q)}</div><textarea data-q rows="${rows(q.q)}" aria-label="Nội dung câu ${i+1}">${esc(q.q)}</textarea>
  <fieldset class="aops"><legend class="sm mut">Chọn chấm tròn ở đáp án đúng</legend>${o.map((t,j)=>`<div class="${q.a===j?'on':''}"><label><input type="radio" name="${q.uid}" data-r="${j}" ${q.a===j?'checked':''}><b>${L[j]}</b></label><textarea data-o="${j}" rows="${rows(t)}" aria-label="Phương án ${L[j]}">${esc(t)}</textarea></div>`).join('')}</fieldset>
  <input type="text" data-n value="${esc(q.note)}" placeholder="Cảnh báo cho người học, nếu đáp án còn nghi ngờ" aria-label="Cảnh báo đáp án câu ${i+1}"></section>`;
}
const chks=q=>need(q)?`<div class="warn row"><span style="flex:1">${esc(q._h.concat(q._s).join(' '))}</span>${q._h.length?'':'<button class="btn" data-d="qok">Đã xem</button>'}</div>`:'';
function refresh(q){
  scan();const e=q&&document.getElementById(q.uid);if(e)$('.ach',e).innerHTML=chks(q);
  $('#cchk').textContent=counts().s;$('#ast').innerHTML=status();keep();
}
const redo=()=>{view.ids=null;view.n=20;review()};

/* ---------- lưu ---------- */
function ready(){
  if(!D.name.trim()){toast('Bạn chưa đặt tên môn.');$('#aname').focus();return null}
  scan();const c=counts();
  if(c.h){view.f='chk';view.q='';redo();toast('Còn '+c.h+' câu phải sửa trước khi lưu.');$('#aqs').scrollIntoView();return null}
  return pack();
}
function show(s,custom){ /* dùng ngay bản mới trên máy này, không đợi web cập nhật */
  const A=window.QNU_DATA||(window.QNU_DATA=[]),i=A.findIndex(x=>x.id===s.id);
  if(!custom){i<0?A.push(s):A[i]=s}X.load();
}
async function work(b,f){
  if(busy)return;busy=true;const t=b&&b.innerHTML;if(b){b.disabled=true;b.textContent='Đang lưu...'}
  try{await f()}catch(e){if(e.name!=='AbortError')toast(e.message||'Không lưu được, thử lại sau.');if(b&&b.isConnected){b.disabled=false;b.innerHTML=t}}
  busy=false;
}
const fromCustom=id=>db.set('custom',db.get('custom',[]).filter(x=>x.id!==id));
async function publish(b){
  const s=ready();if(!s)return;
  if(!G){login();return}
  if(!G.site){toast('Kho này chưa có web. Về trang Quản trị để đưa cả web lên trước.');return}
  const c=counts().s;
  confirmBox('Đưa lên web?',`"${s.name}" gồm ${s.questions.length} câu sẽ hiện với mọi người dùng web.${c?` Còn ${c} câu bạn chưa xem lại.`:''}`,'Đưa lên web',()=>work(b,async()=>{
    await commit('Cập nhật môn '+s.name,async()=>({['data/'+s.id+'.js']:subText(s),'data/list.js':listText(withSub(listOf(await getFile('data/list.js')),s.id))}));
    fromCustom(s.id);show(s);dropDraft();location.hash='#/admin';toast('Đã đưa lên. Web cập nhật sau vài phút.');
  }));
}
const todir=b=>{const s=ready();if(s)work(b,async()=>{const d=await webDir(),l=listOf(await d.read('list.js'));await d.write(s.id+'.js',subText(s));await d.write('list.js',listText(withSub(l,s.id)));fromCustom(s.id);show(s);dropDraft();location.hash='#/admin';toast('Đã lưu vào thư mục web.')})};
function remove(b){
  const s=sub(b.dataset.id);if(!s)return;
  if(s.custom)return confirmBox('Xóa môn này?',`"${s.name}" và tiến độ của môn sẽ bị xóa khỏi máy này, không khôi phục được.`,'Xóa môn',()=>{fromCustom(s.id);X.forget(s.id);X.load();home()},true);
  if(!G){login();return}
  const done=()=>{window.QNU_DATA=window.QNU_DATA.filter(x=>x.id!==s.id);X.load();home()};
  confirmBox('Xóa môn khỏi web?',`"${s.name}" (${s.questions.length} câu) sẽ biến mất với mọi người dùng web. Bản cũ vẫn còn trong lịch sử của kho GitHub.`,'Xóa môn',()=>work(b,async()=>{
    await commit('Xóa môn '+s.name,async()=>{const l=listOf(await getFile('data/list.js')),o={'data/list.js':listText(l.filter(x=>x.id!==s.id))};if(await getFile('data/'+s.id+'.js')!=null)o['data/'+s.id+'.js']=null;return o});
    done();toast('Đã xóa môn '+s.name+'.');
  }),true);
}
const SITE=['index.html','assets/style.css','assets/mascot.js','assets/importer.js','assets/admin.js','assets/app.js','data/list.js'];
/* chỉ thay trang và giao diện, không đụng tới các môn đang có trên web */
const look=b=>confirmBox('Cập nhật giao diện web?',`Giao diện mới trên máy này sẽ thay bản đang chạy ở kho ${G.repo}. Các môn và câu hỏi trên web giữ nguyên.`,'Cập nhật',()=>work(b,async()=>{
  const o={};for(const p of SITE.filter(p=>!p.startsWith('data/'))){const r=await fetch(p,{cache:'no-store'});if(!r.ok)throw say('Không đọc được '+p+'.');o[p]=await r.text()}
  await commit('Cập nhật giao diện',async()=>o);home();toast('Đã cập nhật. Web đổi sau vài phút.');
}));
const site=b=>confirmBox('Đưa cả web lên kho?',`Toàn bộ web và ${window.QNU_LIST.length} môn sẽ được ghi vào kho ${G.repo}. File trùng tên trong kho, ví dụ index.html, sẽ bị thay.`,'Đưa web lên',()=>work(b,async()=>{
  const o={'.nojekyll':''};for(const p of SITE.concat(window.QNU_LIST.map(x=>'data/'+x.id+'.js'))){const r=await fetch(p,{cache:'no-store'});if(!r.ok)throw say('Không đọc được '+p+'.');o[p]=await r.text()}
  await commit('Đưa web ôn tập lên',async()=>o);G.site=true;store.set(G,!!localStorage.getItem('qnu.gh'));home();toast('Đã đưa web lên kho '+G.repo+'.');
}));

/* ---------- sự kiện ---------- */
const at=b=>D.questions.find(q=>q.uid===b.closest('.aq').id);
const A={login,signin,publish,todir,rm:remove,site,look,
  out(){store.del();G=null;location.hash='#/';toast('Đã đăng xuất, mã truy cập đã xóa khỏi máy này.')},
  draft(){const d=db.get('draft',null);D=d.D;A.open=true;location.hash='#/admin/'+(D.id?'sua/'+D.id:'moi')},
  nodraft(){confirmBox('Bỏ bản nháp?','Các câu đã soát trong bản nháp sẽ mất.','Bỏ bản nháp',()=>{dropDraft();home()},true)},
  up(b){const i=+b.dataset.i;[FS[i-1],FS[i]]=[FS[i],FS[i-1]];files()},unfile(b){FS.splice(+b.dataset.i,1);files()},
  merge(){const first=!D.questions.length;merge();FS=[];if(first&&!D.name)D.name='';view={f:D.questions.some(need)?'chk':'all',q:'',n:20,ids:null};draw();$('#arev').scrollIntoView()},
  vf(b){view.f=b.dataset.v;redo()},vmore(){view.n+=20;review()},
  qok(b){const q=at(b);q.seen=true;q.chk=[];refresh(q)},
  qrm(b){const q=at(b),i=D.questions.indexOf(q);confirmBox('Xóa câu '+(i+1)+'?','Các câu sau sẽ lùi lên một số.','Xóa câu',()=>{D.questions.splice(i,1);D.lessons.forEach(l=>{if(l.to>i)l.to--});D.lessons=D.lessons.filter((l,j)=>l.to>(j?D.lessons[j-1].to:0));scan();keep();const y=scrollY;review();scrollTo(0,y)},true)},
  ladd(){D.lessons.push({t:'Bài '+(D.lessons.length+1),to:D.questions.length});keep();review()},lrm(b){D.lessons.splice(+b.dataset.i,1);keep();review()},
  dl(){const s=ready();if(s)download(s.id+'.js',subText(s))}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(b&&!b.disabled&&typeof A[b.dataset.d]==='function')A[b.dataset.d](b)});
app.addEventListener('input',e=>{
  const t=e.target,d=t.dataset;if(!D||!t.closest('.adm'))return;
  if(t.id==='aname'){D.name=t.value;keep()}else if(t.id==='asrc'){D.source=t.value;keep()}else if(t.id==='akey')sum();
  else if(t.id==='aq'){view.q=t.value;const p=t.selectionStart;redo();const n=$('#aq');n.focus();n.setSelectionRange(p,p)}
  else if('q' in d){const q=at(t);q.q=t.value;refresh(q)}
  else if('o' in d){const q=at(t);while(q.o.length<=+d.o)q.o.push('');q.o[+d.o]=t.value;refresh(q)}
  else if('n' in d){at(t).note=t.value;keep()}
  else if('lt' in d){D.lessons[+d.lt].t=t.value;keep()}
});
app.addEventListener('change',e=>{
  const t=e.target,d=t.dataset;
  if(t.id==='afile'){take(t.files);t.value=''}
  else if('r' in d&&D){const q=at(t);q.a=+d.r;t.closest('.aops').querySelectorAll('div').forEach((x,j)=>x.classList.toggle('on',j===q.a));refresh(q)}
  else if('le' in d&&D){const i=+d.le,lo=i?D.lessons[i-1].to+1:1;D.lessons[i].to=Math.max(lo,Math.min(D.questions.length,parseInt(t.value)||lo));keep();const y=scrollY;review();scrollTo(0,y)}
});
for(const ev of ['dragover','dragleave','drop'])app.addEventListener(ev,e=>{const z=$('#drop');if(!z)return;e.preventDefault();z.classList.toggle('over',ev==='dragover');if(ev==='drop')take(e.dataTransfer.files)});
addEventListener('beforeunload',()=>keep(true));
/* thả nhầm ra ngoài khung thì không mở file thay trang */
for(const ev of ['dragover','drop'])addEventListener(ev,e=>{if($('#drop'))e.preventDefault()});

const again=()=>{const o=A.open;A.open=false;return !!o};
function go(h){h[1]==='moi'?edit('',again()):h[1]==='sua'?edit(h[2],again()):home()}
return {route:go,signed:()=>!!G};
};
