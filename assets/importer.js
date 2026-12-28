/* Tự đọc file đề và file đáp án (.docx, .xlsx, .pdf, .txt) ngay trên trình duyệt, không gửi file đi đâu.
   Chữ được giữ kèm "dấu": 1 = đậm, 2 = tô nền, 4 = chữ màu, 8 = gạch chân, để nhận ra đáp án được đánh dấu trong đề. */
(function(){
'use strict';
const PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const LIBS=[['pdf.worker.min.js','sha512-BbrZ76UNZq5BhH7LL7pn9A4TKQpQeNCHOo65/akfelcIBbcVvYWOFQKPXIrykE3qZxYjmDX573oa4Ywsc7rpTw=='],['pdf.min.js','sha512-q+4liFwdPC/bNdhUpZx6aXDx/h77yEQtn4I1slHydcbZK34nLaR3cAeYSJshoxIOq3mjEf7xJE8YWIUHMn+oCQ==']];
const clean=s=>String(s==null?'':s).normalize('NFC').replace(/[^\S\n]+/g,' ').replace(/ *\n */g,'\n').trim();
/* dọn lỗi gõ chắc chắn: thừa dấu cách, cách trước dấu câu, hai dấu chấm cuối câu */
const TYPO=[['mầm móng','mầm mống'],['khủng khoảng','khủng hoảng'],['chính tri','chính trị'],['quy đinh','quy định'],['khoa hoc','khoa học'],['đạo dức','đạo đức'],['bênh viện','bệnh viện'],['bênh nhân','bệnh nhân'],['viêc','việc'],['xứ lý','xử lý'],['tài ản','tài sản'],['bền bĩ','bền bỉ'],['tập doàn','tập đoàn']].map(x=>[RegExp('(?<!\\p{L})'+x[0]+'(?!\\p{L})','gu'),x[1]]);
const tidy=s=>TYPO.reduce((a,t)=>a.replace(t[0],t[1]),clean(s).replace(/\s*tổng cộng( gồm)? \d+ câu.{0,6}$/i,'')).replace(/ +([,.;:?!])(?=\s|$)/g,'$1').replace(/([^.])\.\.$/,'$1.');
const flat=s=>tidy(clean(s).replace(/\s+/g,' '));
const LET='ABCDEF';

/* ---------- chữ kèm dấu ---------- */
const mk=(t='',f=0)=>{t=t.normalize('NFC');return {t,f:String.fromCharCode(f).repeat(t.length)}};
const add=(a,b)=>{a.t+=b.t;a.f+=b.f;return a};
const cut=(a,i,j)=>({t:a.t.slice(i,j),f:a.f.slice(i,j)});
const join=(l,sep)=>l.reduce((a,b,i)=>add(i?add(a,mk(sep)):a,b),mk());
function share(a,bit){let n=0,k=0;for(let i=0;i<a.t.length;i++)if(/\S/.test(a.t[i])){n++;if(a.f.charCodeAt(i)&bit)k++}return n?k/n:0}
const shares=a=>[1,2,4,8].map(b=>share(a,b));

/* ---------- zip, Word, Excel ---------- */
async function unzip(buf){
  const d=new DataView(buf),u=new Uint8Array(buf),dec=new TextDecoder(),out={};
  let e=buf.byteLength-22;
  while(e>=0&&d.getUint32(e,true)!==0x06054b50)e--;
  if(e<0)throw Error('File hỏng hoặc không đúng định dạng.');
  let p=d.getUint32(e+16,true);
  for(let i=d.getUint16(e+10,true);i>0;i--){
    const m=d.getUint16(p+10,true),cs=d.getUint32(p+20,true),nl=d.getUint16(p+28,true),xl=d.getUint16(p+30,true),cl=d.getUint16(p+32,true),off=d.getUint32(p+42,true);
    const name=dec.decode(u.subarray(p+46,p+46+nl));
    out[name]=async()=>{
      const s=off+30+d.getUint16(off+26,true)+d.getUint16(off+28,true),raw=u.subarray(s,s+cs);
      if(m===0)return dec.decode(raw);
      return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    };
    p+=46+nl+xl+cl;
  }
  return out;
}
const xml=s=>new DOMParser().parseFromString(s,'application/xml');
const kids=(n,t)=>n?[...n.children].filter(c=>c.localName===t):[];
const all=(n,t)=>[...n.getElementsByTagNameNS('*',t)];
const val=(n,a='val')=>n?[...n.attributes].filter(x=>x.localName===a).map(x=>x.value)[0]:undefined;
const on=n=>!!n&&!/^(0|false|none)$/.test(val(n)||'');
const dark=c=>{if(!c||/^auto$/i.test(c)||!/^[0-9a-f]{6,8}$/i.test(c))return true;const v=c.slice(-6).match(/../g).map(x=>parseInt(x,16));return Math.max(...v)<90};

async function docx(z){
  const doc=xml(await z['word/document.xml']()),NUM={},cnt={};
  if(z['word/numbering.xml']){
    const n=xml(await z['word/numbering.xml']()),abs={};
    for(const a of all(n,'abstractNum'))abs[val(a,'abstractNumId')]=Object.fromEntries(kids(a,'lvl').map(l=>[val(l,'ilvl'),{f:val(kids(l,'numFmt')[0]),t:val(kids(l,'lvlText')[0])||'',s:+(val(kids(l,'start')[0])||1)}]));
    for(const m of all(n,'num'))NUM[val(m,'numId')]=abs[val(kids(m,'abstractNumId')[0])]||{};
  }
  /* số câu và chữ A, B, C, D do Word tự đánh không nằm trong chữ của đoạn, phải tự đếm */
  const auto=p=>{
    const np=kids(kids(p,'pPr')[0],'numPr')[0];if(!np)return '';
    const id=val(kids(np,'numId')[0]),lv=+(val(kids(np,'ilvl')[0])||0),L=(NUM[id]||{})[lv];if(!L)return '';
    const c=cnt[id]||(cnt[id]=[]);c[lv]=c[lv]==null?L.s:c[lv]+1;c.length=lv+1;
    if(/^(upper|lower)Letter$/.test(L.f))return LET[c[lv]-1]?LET[c[lv]-1]+'. ':'';
    return L.f==='decimal'&&/%\d/.test(L.t)&&!/%\d.*%\d/.test(L.t)?L.t.replace(/%\d/,c[lv]).trim()+' ':'';
  };
  const para=p=>{
    const o=mk(auto(p));
    for(const r of all(p,'r')){
      const pr=kids(r,'rPr')[0],g=t=>kids(pr,t)[0],sh=g('shd');
      const f=(on(g('b'))?1:0)|(on(g('highlight'))||(sh&&!/^(auto|ffffff)$/i.test(val(sh,'fill')||'auto'))?2:0)|(dark(val(g('color')))?0:4)|(on(g('u'))?8:0);
      for(const c of r.children){const n=c.localName;add(o,mk(n==='t'?c.textContent:n==='tab'?' ':n==='br'?'\n':n==='noBreakHyphen'?'-':'',f))}
    }
    return o;
  };
  const rows=all(doc,'tr').map(r=>kids(r,'tc').map(c=>join(all(c,'p').map(para),'\n')));
  for(const k in cnt)delete cnt[k];
  return {rows,text:join(all(doc,'p').map(para),'\n')};
}
async function xlsx(z){
  const ss=z['xl/sharedStrings.xml']?all(xml(await z['xl/sharedStrings.xml']()),'si').map(s=>all(s,'t').filter(t=>t.parentNode.localName!=='rPh').map(t=>t.textContent).join('')):[];
  let XF=[];
  if(z['xl/styles.xml']){
    const s=xml(await z['xl/styles.xml']()),g=(p,t)=>kids(all(s,p)[0],t);
    const F=g('fonts','font').map(f=>{const c=kids(f,'color')[0],rgb=c&&val(c,'rgb');return (on(kids(f,'b')[0])?1:0)|(rgb&&!dark(rgb)?4:0)|(on(kids(f,'u')[0])?8:0)});
    const L=g('fills','fill').map(f=>{const c=all(f,'fgColor')[0],p=all(f,'patternFill')[0];return p&&val(p,'patternType')==='solid'&&c&&!/ffffff$/i.test(val(c,'rgb')||'')?2:0});
    XF=g('cellXfs','xf').map(x=>(F[+val(x,'fontId')]||0)|(L[+val(x,'fillId')]||0));
  }
  const rows=[],num=n=>+n.match(/(\d+)\.xml$/)[1];
  for(const n of Object.keys(z).filter(n=>/^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a,b)=>num(a)-num(b)))
    for(const r of all(xml(await z[n]()),'row')){
      const row=[];
      for(const c of kids(r,'c')){
        const col=(c.getAttribute('r')||'').replace(/\d/g,'').split('').reduce((a,b)=>a*26+b.charCodeAt(0)-64,0)-1,v=all(c,'v')[0],t=c.getAttribute('t');
        row[col<0?row.length:col]=mk(t==='s'&&v?ss[+v.textContent]||'':t==='inlineStr'?all(c,'t').map(t=>t.textContent).join(''):v?v.textContent:'',XF[+c.getAttribute('s')]||0);
      }
      rows.push(Array.from(row,x=>x||mk()));
    }
  return {rows,text:join(rows.map(r=>join(r,' ')),'\n')};
}

/* ---------- PDF: dựng lại bảng từ các đường kẻ dọc ---------- */
let pdfReady;
const script=([n,h])=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=PDFJS+n;s.integrity=h;s.crossOrigin='anonymous';s.onload=ok;s.onerror=()=>no(Error('Cần có mạng để đọc file PDF. Kiểm tra kết nối rồi thử lại.'));document.head.append(s)});
const pdfLib=()=>pdfReady||(pdfReady=(async()=>{for(const l of LIBS)await script(l);return window.pdfjsLib})().catch(e=>{pdfReady=null;throw e}));
const mul=(m,n)=>[m[0]*n[0]+m[2]*n[1],m[1]*n[0]+m[3]*n[1],m[0]*n[2]+m[2]*n[3],m[1]*n[2]+m[3]*n[3],m[0]*n[4]+m[2]*n[5]+m[4],m[1]*n[4]+m[3]*n[5]+m[5]];
const at=(m,x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
async function pdf(buf,step){
  const lib=await pdfLib(),O=lib.OPS,task=lib.getDocument({data:buf,isEvalSupported:false}),d=await task.promise,rows=[],text=mk();let chars=0;
  for(let pn=1;pn<=d.numPages;pn++){
    if(step)step(pn,d.numPages);
    const pg=await d.getPage(pn),ol=await pg.getOperatorList(),tc=await pg.getTextContent(),bold={};
    let m=[1,0,0,1,0,0];const stack=[],vert=[];
    const seg=(x1,y1,x2,y2)=>{const a=at(m,x1,y1),b=at(m,x2,y2);if(Math.abs(a[0]-b[0])<1.6&&Math.abs(a[1]-b[1])>3)vert.push([(a[0]+b[0])/2,Math.min(a[1],b[1]),Math.max(a[1],b[1])])};
    ol.fnArray.forEach((f,i)=>{
      const a=ol.argsArray[i];
      if(f===O.save)stack.push(m);else if(f===O.restore)m=stack.pop()||[1,0,0,1,0,0];
      else if(f===O.transform)m=mul(m,a);
      else if(f===O.paintFormXObjectBegin){stack.push(m);if(a[0])m=mul(m,a[0])}else if(f===O.paintFormXObjectEnd)m=stack.pop()||m;
      else if(f===O.constructPath){
        let k=0,x=0,y=0;const c=a[1];
        for(const op of a[0]){
          if(op===O.rectangle){const [X,Y,w,h]=[c[k++],c[k++],c[k++],c[k++]];if(Math.abs(w)>1.6){seg(X,Y,X,Y+h);seg(X+w,Y,X+w,Y+h)}else seg(X+w/2,Y,X+w/2,Y+h)}
          else if(op===O.moveTo){x=c[k++];y=c[k++]}
          else if(op===O.lineTo){seg(x,y,c[k],c[k+1]);x=c[k++];y=c[k++]}
          else k+=op===O.curveTo?6:op===O.closePath?0:4;
        }
      }
    });
    const isB=n=>{if(!(n in bold)){let b=false;try{b=/bold|black|heavy|[-,]bd/i.test(pg.commonObjs.get(n).name||'')}catch(e){}bold[n]=b}return bold[n]};
    const T=tc.items.filter(t=>t.str!=null).map(t=>({s:t.str,x:t.transform[4],y:t.transform[5],e:t.transform[4]+t.width,h:Math.abs(t.transform[3])||Math.abs(t.transform[1])||10,f:isB(t.fontName)?1:0}));
    chars+=T.reduce((a,t)=>a+t.s.trim().length,0);
    /* gộp các nét kẻ gần nhau thành mép cột, rồi xem ở độ cao của từng chữ có những mép nào chạy qua */
    const ex=[];for(const v of vert.map(v=>v[0]).sort((a,b)=>a-b))if(!ex.length||v-ex[ex.length-1]>4)ex.push(v);
    const idx=x=>{let k=0;ex.forEach((e,i)=>{if(Math.abs(e-x)<Math.abs(ex[k]-x))k=i});return k};
    const V=vert.map(v=>[idx(v[0]),v[1]-2,v[2]+2]),memo=new Map();
    const col=t=>{
      const y=Math.round(t.y+t.h*.25);let A=memo.get(y);
      if(!A){A=[...new Set(V.filter(v=>v[1]<=y&&y<=v[2]).map(v=>v[0]))].sort((a,b)=>a-b);memo.set(y,A)}
      if(A.length<6||t.x<ex[A[0]]-3||t.x>ex[A[A.length-1]]+3)return -1;
      let c=A[0];for(const i of A)if(t.x>=ex[i]-2)c=i;return c;
    };
    /* một mẩu chữ có thể gồm chữ của hai ô liền nhau: tách ở dấu cách gần đường kẻ nhất */
    for(let i=0;i<T.length;i++){
      const t=T[i];if(!t.s.trim())continue;const c=t.c=col(t);if(c<0)continue;
      const A=memo.get(Math.round(t.y+t.h*.25)),nx=ex[A[A.indexOf(c)+1]],w=t.e-t.x;
      if(nx==null||A.indexOf(c)+2>=A.length||t.e<nx+w*.2||t.e<nx+12)continue;
      const g=(nx-t.x)/w*t.s.length;let k=-1;for(let j=1;j<t.s.length-1;j++)if(t.s[j]===' '&&(k<0||Math.abs(j-g)<Math.abs(k-g)))k=j;
      if(k<0||Math.abs(k-g)>t.s.length*.2)continue;
      T.splice(i+1,0,{...t,s:t.s.slice(k+1),x:nx+3});t.s=t.s.slice(0,k);t.e=nx-3;
    }
    const ink=T.filter(t=>t.s.trim());
    /* khung viền trang tạo ra cột rỗng ở hai bên, bỏ đi */
    const used=[...new Set(ink.map(t=>t.c).filter(c=>c>=0))].sort((a,b)=>a-b),c0=used[0],wide=used.length?used[used.length-1]-c0+1:0;
    /* file tách rời từng chữ cái thì khoảng hở giữa các chữ rộng hơn */
    const gap=ink.filter(t=>t.s.trim().length<2).length>ink.length*.6?.45:.2;
    let lc=null,last=null,row=rows.cont&&rows.cont.length===wide?rows.cont:null,out=null;
    for(const t of T){
      if(!t.s.trim()){if(last)last.sp=true;continue}
      const same=last&&Math.abs(t.y-last.y)<3,near=same&&t.x-last.e<gap*t.h&&t.x-last.e>-t.h&&!last.sp;
      add(text,mk((last?(same?(near?'':' '):'\n'):'')+t.s,t.f));
      if(t.c>=0){
        const c=t.c-c0;out=null;
        if(c===0&&lc!==0||!row){row=Array.from({length:wide},()=>mk());rows.push(row)}
        add(row[c],mk((row[c].t&&!(near&&lc===c)?' ':'')+t.s,t.f));lc=c;
      }else{ /* chữ ngoài bảng: giữ thành dòng riêng để nhận ra tên chương */
        if(out&&same)add(out[0],mk((near?'':' ')+t.s,t.f));else rows.push(out=[mk(t.s,t.f)]);
        lc=null;
      }
      last=t;last.sp=false;
    }
    rows.cont=row;add(text,mk('\n'));pg.cleanup();
  }
  task.destroy();
  if(chars<40*d.numPages&&chars<400)throw Error('PDF này là ảnh chụp hoặc bản quét, máy không đọc được chữ. Hãy dùng file Word, Excel hoặc PDF xuất từ Word.');
  return {rows,text};
}

/* ---------- tách câu hỏi ---------- */
const year=s=>{const m=String(s).match(/(20\d\d)\s*[-–_]\s*(20\d\d)/);return m?m[1]+' - '+m[2]:''};
const HEAD=/^(chương|phần|bài)\s+([ivx\d]+)\b[.:\s-]*(.*)$/i;
/* Bảng: TT | (ĐVKT) | Nội dung câu hỏi | (Bloom) | A | B | C | D | (Đáp án đúng) */
function fromRows(rows){
  let m=null,h1='',yr='';const out=[],W=rows.map(r=>r.filter(c=>c.t.trim()).length);
  rows.forEach((r,ri)=>{
    const h=r.map(c=>flat(c.t).toLowerCase());
    const q=h.findIndex(c=>/^(nội dung|câu hỏi|đề bài)/.test(c)&&c.length<40),a=h.findIndex(c=>/^((đáp|phương) án|lựa chọn|trả lời)?\s*(a|1)\.?$/.test(c)&&c!=='1');
    if(q>=0&&a>=0){m={w:r.length,q,a,u:h.findIndex(c=>/đvkt|đơn vị|chương|chủ đề/.test(c)),l:h.findIndex(c=>/bloom|mức độ/.test(c)),k:h.findIndex((c,i)=>i!==a&&/đáp án đúng|^đúng$|^(đáp án|đ\/?a|key)$/.test(c))};return}
    if(W[ri]===1){const x=flat(r.find(c=>c.t.trim()).t);if(HEAD.test(x)&&x.length<160)h1=x;yr=year(x)||yr;return}
    let M=m;
    if(!M){ /* không có dòng tiêu đề: số thứ tự, câu hỏi, rồi 4 phương án */
      if(!/^(câu\s*)?\d+\.?$/i.test(h[0])||r.length<6)return;
      const q=h.findIndex((c,i)=>i>0&&c.length>9);if(q<0||r.length<q+5)return;M={q,a:q+1,u:-1,l:-1,k:r.length>q+5?q+5:-1};
    }
    if(!r[M.q]||!r[M.q].t.trim())return;
    const op=[0,1,2,3].map(i=>r[M.a+i]||mk());
    if(!op[0].t.trim()&&!op[1].t.trim())return;
    const lab=op.every((x,i)=>!x.t.trim()||RegExp('^\\s*'+LET[i]+'[.)]').test(x.t));
    const k=M.k>=0&&r[M.k]?'ABCD'.indexOf(flat(r[M.k].t).toUpperCase()[0]||'?'):-1,no=parseInt(h[0]);
    out.push({no,yr,h:h1,u:M.u>=0?flat(r[M.u].t).replace(/\.$/,''):'',l:M.l>=0?parseInt(r[M.l].t)||0:0,q:tidy(r[M.q].t.replace(/\s*\n\s*/g,(x,i,s)=>/^\s*\n\s*[-+•(\d]/.test(s.slice(i))?'\n':' ')),o:op.map((x,i)=>flat(lab?x.t.replace(/^\s*[A-D][.)]\s*/,''):x.t)),m:op.map(shares),a:k});yr='';
  });
  return out;
}
/* Văn bản: "Câu 1: ...", "A. ...", dấu * trước phương án đúng hoặc dòng "Đáp án: B" */
function fromText(src){
  const x=typeof src==='string'?mk(src):src,out=[];let c=null,h1='',o=null,yr='';
  const t=x.t.replace(/([^\n])[ \t]+(?=\*?[B-D][.)]\s*\S)/g,(s,a)=>a+'\n'.repeat(s.length-1));
  const end=()=>{if(o){o.m=shares(cut(x,o.i,o.j));o=null}};
  let i=0;
  for(const raw of t.split('\n')){
    const a=i,b=i+raw.length;i=b+1;
    const line=clean(raw);if(!line)continue;let m;
    if(!/^(câu|\d)/i.test(line)&&/năm học/i.test(line)&&year(line)&&line.length<160){end();yr=year(line);c=null}
    else if(HEAD.test(line)&&line.length<160&&!/\?$/.test(line)){end();h1=line;c=null}
    else if((m=line.match(/^câu\s*(?:hỏi\s*)?(\d+)\s*[.:)\-]?\s*(.*)$/i))||(m=line.match(/^(\d{1,4})\s*[.:)]\s*(.*)$/))&&(!c||c.o.length>1)){end();c={no:+m[1],yr,h:h1,u:'',l:0,q:m[2],o:[],m:[],a:-1};yr='';out.push(c)}
    else if(!c)continue;
    else if((m=line.match(/^(\*?)\s*([A-Da-d])\s*[.)]\s*(\*?)\s*(.*)$/))&&LET.indexOf(m[2].toUpperCase())===c.o.length){end();if(m[1]||m[3])c.a=c.o.length;c.o.push(m[4]);o={i:a,j:b};c.m.push(o)}
    else if(m=line.match(/^(?:=>\s*)?(?:đáp\s*án|đ\/?a|trả lời|chọn)\s*(?:đúng)?(?:\s*là)?\s*[:.]?\s*([A-D])\b/i)){end();c.a='ABCD'.indexOf(m[1].toUpperCase())}
    else if(c.o.length){c.o[c.o.length-1]+=' '+line;if(o)o.j=b}
    else c.q+=(c.q?(/^[-+•(]/.test(line)?'\n':' '):'')+line;
  }
  end();
  return out.filter(x=>x.q&&x.o.length>1).map(x=>({...x,q:tidy(x.q),o:x.o.map(flat),m:x.m.map(y=>y.m||y)}));
}
/* Đáp án được đánh dấu ngay trong đề: chọn kiểu dấu nào cho đúng một phương án ở nhiều câu nhất */
const KIND=['in đậm','tô nền','chữ màu','gạch chân'];
function marked(qs){
  if(!qs.length||qs.filter(q=>q.a>=0).length>qs.length/2)return '';
  const one=(q,k)=>{const s=q.m.map(m=>m[k]),h=s.filter(v=>v>=.6).length;return h===1?s.findIndex(v=>v>=.6):-1};
  const n=KIND.map((_,k)=>qs.filter(q=>one(q,k)>=0).length),k=n.indexOf(Math.max(...n));
  if(n[k]<qs.length*.4)return '';
  for(const q of qs){
    if(q.a>=0)continue;q.a=one(q,k);
    if(q.a<0){
      const s=q.m.map(m=>m[k]),any=s.filter(v=>v>0).length;
      if(any===1){q.a=s.findIndex(v=>v>0);q.chk=['Chỉ '+KIND[k]+' một phần phương án '+LET[q.a]+'.']}
      else{
        const j=[0,1,2,3].filter(j=>j!==k).map(j=>one(q,j)).find(v=>v>=0);
        q.chk=[any?'Có '+any+' phương án '+KIND[k]+'.':'Không có phương án nào '+KIND[k]+'.'];
        if(j!=null&&!any){q.a=j;q.chk[0]+=' Máy tạm chọn phương án được đánh dấu kiểu khác.'}
      }
    }
  }
  return KIND[k];
}

/* ---------- bảng đáp án ---------- */
/* "Đáp án C C D ...", "1C 2D ..." hoặc chuỗi chữ cái. Trả về {a:[0..3], parts:[{t,n}]} */
function keyParts(t){
  t=t.normalize('NFC');const parts=[];
  const cuts=[...t.matchAll(/^[ \t]*(phần\s+[ivx\d]+\b[^\n]{0,120})$/gim)];
  if(cuts.length>1)cuts.forEach((c,i)=>{const a=key(t.slice(c.index+c[0].length,i+1<cuts.length?cuts[i+1].index:t.length));if(a.length)parts.push({t:flat(c[1]).replace(/^phần\s+[ivx\d]+[.:\s-]*/i,''),a})});
  return parts.length>1?{a:parts.flatMap(p=>p.a),parts:parts.map(p=>({t:p.t,n:p.a.length}))}:{a:key(t),parts:[]};
}
function key(t){
  t=t.normalize('NFC').replace(/đáp\s*án/gi,' ');
  const V=s=>'ABCD'.indexOf(s);
  const pairs=[...t.matchAll(/(?:^|[^\d])(\d{1,4})\s*[.:\-)]?\s*([A-D])(?![\p{L}])/gu)].map(m=>[+m[1],V(m[2])]);
  const solo=[...t.matchAll(/(?<![\p{L}\d.])([A-D])(?![\p{L}])/gu)].map(m=>V(m[1]));
  if(pairs.length&&pairs.length>=solo.length*.8){
    if(pairs.every((p,i)=>i?p[0]===pairs[i-1][0]+1||p[0]===1:p[0]===1))return pairs.map(p=>p[1]);
    const s=pairs.slice().sort((a,b)=>a[0]-b[0]);if(s.every((p,i)=>p[0]===i+1))return s.map(p=>p[1]);
  }
  return solo;
}

/* ---------- đọc một file ---------- */
/* Trả về {kind:'q',qs,by} cho file đề, {kind:'k',a,parts} cho file đáp án */
async function file(f,step){
  const ext=(f.name.match(/\.(\w+)$/)||[])[1]||'',e=ext.toLowerCase();let d;
  if(e==='txt'||e==='md')d={rows:[],text:mk(await f.text())};
  else if(e==='pdf')d=await pdf(await f.arrayBuffer(),step);
  else if(e==='docx'||e==='xlsx'||e==='xlsm'){const z=await unzip(await f.arrayBuffer());d=e==='docx'?await docx(z):await xlsx(z)}
  else throw Error(e==='doc'||e==='xls'?'File .'+e+' đời cũ chưa đọc được. Mở bằng Word hoặc Excel rồi lưu lại thành .'+e+'x.':'Chỉ đọc được .docx, .xlsx, .pdf và .txt.');
  return read(d);
}
function read(d){
  const a=fromRows(d.rows),b=a.length?[]:fromText(d.text),qs=a.length?a:b,k=keyParts(d.text.t);
  if(qs.length<3&&k.a.length>=5&&k.a.length>qs.length*3)return {kind:'k',a:k.a,parts:k.parts};
  if(!qs.length)throw Error('Không tìm thấy câu hỏi hay bảng đáp án trong file này.');
  /* đề có kèm bảng đáp án ở cuối */
  let by=marked(qs);if(!by&&qs.every(q=>q.a>=0))by='có sẵn trong đề';
  qs.forEach((q,i)=>{const p=qs[i-1];if(p&&q.no&&p.no&&q.no!==p.no+1&&q.no!==1)(q.chk=q.chk||[]).push('Số câu nhảy từ '+p.no+' sang '+q.no+', có thể sót câu.')});
  return {kind:'q',qs,by};
}
/* ---------- ghép đáp án với câu hỏi ---------- */
/* files: [{name,qs}] theo thứ tự người dùng xếp. Cắt thành từng phần mỗi khi số câu quay về 1 hoặc đổi năm học. */
function runs(files){
  const R=[];
  for(const f of files){
    const mine=[];
    f.qs.forEach((q,i)=>{const p=f.qs[i-1];if(!p||q.no===1||(!q.no&&q.yr&&q.yr!==mine[mine.length-1].yr))mine.push({name:f.name.replace(/\.\w+$/,''),yr:q.yr||'',qs:[]});const m=mine[mine.length-1];m.yr=m.yr||q.yr||'';m.qs.push(q)});
    if(mine.length===1)mine[0].yr=year(f.name)||mine[0].yr;
    R.push(...mine);
  }
  return R;
}
/* Bảng đáp án chia phần: xếp lại các phần câu hỏi cho khớp số câu và năm học của từng phần đáp án */
function align(R,parts){
  const tot=R.reduce((a,r)=>a+r.qs.length,0);
  if(parts.length<2||R.length<2||R.length>8||parts.reduce((a,p)=>a+p.n,0)!==tot)return {R,moved:false,unsure:false};
  const P=[];let o=0;for(const p of parts){P.push([o,o+p.n,year(p.t)]);o+=p.n}
  const fit=(r,at)=>{const e=at+r.qs.length;if(!P.some(p=>p[0]===at)||!P.some(p=>p[1]===e))return -1;const c=P.filter(p=>p[0]>=at&&p[1]<=e);return !r.yr||c.length!==1||!c[0][2]?0:c[0][2]===r.yr?1:-1};
  const sol=[];
  (function go(used,at,sc){if(sol.length>400)return;if(used.length===R.length){sol.push([used,sc]);return}R.forEach((r,i)=>{if(used.includes(i))return;const f=fit(r,at);if(f>=0)go([...used,i],at+r.qs.length,sc+f)})})([],0,0);
  if(!sol.length)return {R,moved:false,unsure:true};
  const top=Math.max(...sol.map(s=>s[1])),best=sol.filter(s=>s[1]===top).map(s=>s[0]),id=R.map((_,i)=>i).join(),rv=R.map((_,i)=>R.length-1-i).join();
  const pick=best.find(b=>b.join()===id)||best.find(b=>b.join()===rv)||best[0];
  return {R:pick.map(i=>R[i]),moved:pick.join()!==id,unsure:best.length>1};
}
window.QNU_IMPORT={file,read,fromText,key,keyParts,runs,align,year,mk};
})();
