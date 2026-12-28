/* Bé hải cẩu và các hình vẽ nhỏ của trang. Dùng: CUTE.seal('joy') */
(function(){
const L='stroke="#3f4a6e" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"';
const eye=x=>`<circle cx="${x}" cy="70" r="8.5" fill="#2c3352"/><circle cx="${x+3}" cy="66.5" r="3" fill="#fff"/>`;
const arc=(x,d)=>`<path d="M${x-9} ${d>0?68:73}q9 ${d*11} 18 0" fill="none" ${L}/>`;
const EYES={hi:eye(70)+eye(130),joy:arc(70,-1)+arc(130,-1),sleep:arc(70,1)+arc(130,1),
  sad:eye(70)+eye(130)+`<path d="M58 54l14-6M142 54l-14-6" ${L}/><path d="M146 84q8 11 0 15q-8-4 0-15z" fill="#7cc4f5"/>`};
const SMILE=`<path d="M88 90q6 8 12 0q6 8 12 0" fill="none" ${L}/>`;
const MOUTH={hi:SMILE,sleep:SMILE,joy:`<path d="M87 91h26q-2 17-13 17t-13-17z" fill="#f2738f" ${L}/>`,sad:`<path d="M90 98q10-9 20 0" fill="none" ${L}/>`};
const CAP=`<path d="M66 18v14q34 14 68 0V18" fill="#2477c2" ${L}/><path d="M100-12l54 21-54 21-54-21z" fill="#3a92e0" ${L}/><path d="M148 11v22" ${L}/><circle cx="148" cy="38" r="6" fill="#ffd95c" ${L}/>`;
const face=m=>`${EYES[m]}<ellipse cx="50" cy="88" rx="11" ry="7" fill="#ffb3c7"/><ellipse cx="150" cy="88" rx="11" ry="7" fill="#ffb3c7"/><path d="M92 80q8-5 16 0q-2 8-8 9q-6-1-8-9z" fill="#3f4a6e"/>${MOUTH[m]}`;
const HEAD='M100 14c46 0 68 32 68 70c18 28 16 66-18 72H50c-34-6-36-44-18-72c0-38 22-70 68-70z';
const seal=(m='hi',o={})=>`<svg class="seal ${o.cls||''}" viewBox="0 -18 200 182" aria-hidden="true"><path d="${HEAD}" fill="#fff" ${L}/><path d="M60 153q-6-34 40-36q46 2 40 36z" fill="#e3eefb"/>${face(m)}
<path d="M34 116q-26 14-24 36q24 4 40-20z" fill="#e3eefb" ${L}/><path d="M166 116q26 14 24 36q-24 4-40-20z" fill="#e3eefb" ${L}/>${o.cap?CAP:''}${m==='sleep'?`<path d="M160 22h14l-14 16h14M182-8h10l-10 12h10" fill="none" ${L}/>`:''}</svg>`;
/* chỉ có mặt, cho logo và lịch tuần */
const head=(m='hi')=>`<svg class="seal" viewBox="24 6 152 116" aria-hidden="true"><path d="M100 14c46 0 68 30 68 58c0 32-28 46-68 46S32 104 32 72c0-28 22-58 68-58z" fill="#fff" ${L}/>${face(m)}</svg>`;
/* ló đầu sau mép thẻ */
const peek=()=>`<svg class="peek" viewBox="10 8 180 100" aria-hidden="true"><path d="M100 14c46 0 68 32 68 98H32c0-66 22-98 68-98z" fill="#fff" ${L}/>${eye(70)}${eye(130)}<path d="M92 80q8-5 16 0q-2 8-8 9q-6-1-8-9z" fill="#3f4a6e"/><path d="M14 114q0-28 15-28t15 28zM156 114q0-28 15-28t15 28z" fill="#e3eefb" ${L}/></svg>`;
const I='stroke="#3f4a6e" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"',pic=b=>`<svg viewBox="0 0 48 48" aria-hidden="true">${b}</svg>`;
const ICON={
 'triet-hoc':pic(`<path d="M24 5a14 14 0 0 1 8 25.500V35H16v-4.500A14 14 0 0 1 24 5z" fill="#ffe27a" ${I}/><path d="M17 35h14v5q-7 5-14 0z" fill="#fff" ${I}/><path d="M20 20l4 4 4-4M24 24v10" fill="none" ${I}/>`),
 'phap-luat':pic(`<path d="M24 7v33M10 13h28M15 41h18" fill="none" ${I}/><path d="M10 13L4 27h12zM38 13l-6 14h12z" fill="#fff" ${I}/><path d="M4 27q6 8 12 0zM32 27q6 8 12 0z" fill="#8ccbff" ${I}/><circle cx="24" cy="8" r="3.500" fill="#ffd95c" ${I}/>`),
 'kinh-te-chinh-tri':pic(`<path d="M6 32v6q12 7 24 0v-6" fill="#ffd95c" ${I}/><ellipse cx="18" cy="31" rx="12" ry="5" fill="#ffe99a" ${I}/><circle cx="29" cy="17" r="12" fill="#ffd95c" ${I}/><path d="M29 10v14M33 13q-8-3-8 1t8 3t-8 4" fill="none" ${I}/>`),
 'cnxhkh':pic(`<path d="M24 5l5.800 12.200 13.200 1.700-9.700 9.200 2.500 13.200L24 34.800 12.200 41.300l2.500-13.200L5 18.900l13.200-1.700z" fill="#ff8fa3" ${I}/><path d="M19 24v1M29 24v1M21 29q3 3 6 0" fill="none" ${I}/>`),
 'tu-tuong-hcm':pic(`<path d="M24 37Q4 38 4 23q10-1 20 14zM24 37q20 1 20-14q-10-1-20 14z" fill="#ffc2d4" ${I}/><path d="M24 37Q9 28 13 14q10 5 11 23zM24 37q15-9 11-23q-10 5-11 23z" fill="#ff9dba" ${I}/><path d="M24 37q-9-14 0-29q9 15 0 29z" fill="#ffd6e2" ${I}/><path d="M12 42q12 4 24 0" fill="none" ${I}/>`)};
const BOOK=pic(`<path d="M24 12Q14 5 5 9v28q9-4 19 3q10-7 19-3V9q-9-4-19 3z" fill="#fff" ${I}/><path d="M24 12v28M11 17l7 1M11 24l7 1M37 17l-7 1M37 24l-7 1" fill="none" ${I}/>`);
const icon=id=>ICON[id]||BOOK;
const scene=()=>`<svg class="sky" viewBox="0 0 800 220" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><circle class="sun" cx="742" cy="44" r="26"/><g class="cloud"><path d="M430 62q2-20 24-18q10-20 32-10q22-4 24 16q18 2 16 16h-90q-8 0-6-4z"/><path d="M300 34q2-12 15-11q8-12 21-5q13-1 14 10q10 2 9 9h-55q-5 0-4-3z"/></g></svg>`;
const wave=c=>`<svg class="wave ${c}" viewBox="0 0 800 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 22q50-22 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0V60H0z"/></svg>`;
const confetti=()=>`<div class="confetti" aria-hidden="true">${Array.from({length:26},(_,i)=>`<i style="left:${(i*37+5)%100}%;animation-delay:${(i%9)*.12}s;--k:${i%5}"></i>`).join('')}</div>`;
window.CUTE={seal,head,peek,icon,scene,wave,confetti};
})();
