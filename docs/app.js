import * as cloud from './cloud.js';
// Rules: change these to change how learning works.
// GAPS: days until a word returns after each correct answer. CHECK: days from completing a word to its one last check.
const GAPS=[1,3,8,21,60],BACK=3,CHECK=180,TYPE_SPANISH_FROM=3;
const DEFAULTS={perDay:5,answer:'typed',count:'daily',miss:'keep',goal:6,cat:'all'};
const CATS={greet:'Greetings and basics',ask:'Questions and little words',people:'People and family',food:'Food and drink',home:'Home',city:'City and transport',clothes:'Clothes',body:'Body and health',time:'Time and dates',shop:'Money and shopping',verbs:'Everyday verbs',desc:'Describing things',work:'Work, school and tech',out:'Weather and nature',fun:'Free time and football',slang:'Slang'};
const TAGS={c:'Common word',a:'Argentine',s:'Argentine slang',r:'Argentine slang, rude'};
const $=i=>document.getElementById(i),view=$('view');
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const plain=s=>s.toLowerCase().replace(/\([^)]*\)/g,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/['’]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const norm=s=>plain(s).replace(/^(el|la|los|las|un|una|the|a|an|to) (?=.)/,'');
// words.txt: the first part, above ---, is learned first and in order. The rest is taken one category at a time in turn.
const card=l=>{const[es,en,alt,tag,s,t,note,say='',cat]=l.split('|');return{id:norm(es).replace(/ /g,'-'),es,en,alt:alt?alt.split(';'):[],tag,s,t,note,say,cat}};
const [first,rest]=(await(await fetch('words.txt')).text()).trim().split('\n---\n').map(p=>p.split('\n').map(card));
const seat={},CARD0=[...first,...rest.map(c=>({c,n:seat[c.cat]=(seat[c.cat]||0)+1})).sort((a,b)=>a.n-b.n).map(x=>x.c)];
const catSelect=(id,all,v)=>`<select id="${id}" aria-label="Category"><option value="all">${all}</option>${Object.entries(CATS).map(([k,l])=>`<option value="${k}"${v===k?' selected':''}>${l}</option>`).join('')}</select>`;
// F: a native speaker's checks and corrections, and cards flagged as odd, shared by everyone who uses the page
let F={cards:{},flags:{}},CARDS=[],byId={};
const fixed=c=>{const f=F.cards[c.id]||{},x={...c};for(const k of['es','en','say','s','t','note'])if(typeof f[k]==='string')x[k]=f[k];return x};
function deck(){CARDS=CARD0.filter(c=>!F.cards[c.id]?.out).map(c=>{const x=fixed(c);return{...x,en:x.en.split(';').map(v=>v.trim()).filter(Boolean)}});byId=Object.fromEntries(CARDS.map(c=>[c.id,c]))}
deck();
const meaning=c=>c.en.slice(0,3).join(', ');
const today=()=>{const d=new Date();return Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)};

// P: s correct answers in total, g step in GAPS, d next due day, a day added, m day last missed, r day completed, l day last answered,
// c day of the last check on a completed word, k 1 when marked as already known. A card with no a has not been started.
let S={cards:{},opt:{}},ready=false,me=null,member=null,touched=false,tab='practice',queue=[],cur=null,phase='',before=null,right=false,free=false,typed='',sect='new',undo=null;
const opt=()=>({...DEFAULTS,...S.opt}),goal=()=>opt().goal;
const P=id=>{const p=S.cards[id];return p&&p.a!=null?p:null};
function grade(p,ok,t,o){
  p={g:p.s,k:null,...p,c:null,l:t};
  // The last check on a completed word: right keeps it completed, a miss brings it back for two more correct answers.
  if(p.r!=null){if(ok)return p;p.r=null;p.s=Math.max(0,o.goal-2)}
  if(!ok)return{...p,s:o.miss==='zero'?0:p.s,g:o.miss==='zero'?0:Math.max(0,p.g-BACK),m:t,d:t};
  if(o.count==='daily'&&p.m===t)return{...p,d:t+1};
  p.s++;p.g++;
  if(p.s>=o.goal)return{...p,r:t,d:null,c:t+CHECK};
  return{...p,d:o.count==='daily'?t+GAPS[Math.min(p.g,GAPS.length)-1]:t};
}
const dueDay=p=>p.r==null?p.d:p.c??Infinity;
const due=()=>CARDS.filter(c=>{const p=P(c.id);return p&&dueDay(p)<=today()}).sort((a,b)=>dueDay(P(a.id))-dueDay(P(b.id)));
// Words started today stay in the New words part until answered; everything else that is due is Review.
const isNew=c=>P(c.id).a===today()&&P(c.id).r==null;
const reviews=()=>due().filter(c=>!isNew(c)),news=()=>[...due().filter(isNew),...fresh().slice(0,newLeft())];
const fresh=()=>CARDS.filter(c=>!P(c.id)&&(opt().cat==='all'||c.cat===opt().cat));
function newLeft(){const t=today(),added=CARDS.filter(c=>P(c.id)?.a===t&&!P(c.id).k).length,extra=S.opt.extraDay===t?S.opt.extra||0:0;return Math.max(0,Math.min(fresh().length,opt().perDay+extra-added))}

// Saving: Firestore merges only the changed fields, keeps a copy on the device, and sends it later when offline.
const merge=(a,b)=>{for(const k in b)a[k]=b[k]&&typeof b[k]==='object'?merge({...(a[k]||{})},b[k]):b[k];return a};
const store=(path,get)=>({save(ch){merge(get(),ch);cloud.write(path(),ch).then(()=>warn(''),()=>warn('Your last changes were not saved. Check your connection, then reload the page.'))}});
const mine=store(()=>'progress/'+me.uid,()=>S),fixes=store(()=>'deck/fixes',()=>F);
const save=ch=>{touched=true;mine.save(ch);stats()};
function warn(msg,label,fn){const w=$('warn');w.hidden=!msg;w.textContent=msg;if(label){const b=document.createElement('button');b.textContent=label;b.style.marginLeft='12px';b.onclick=fn;w.append(b)}}

// With no number, the sun is only a picture (the finished screens).
function sun(n){const pic=n==null;let r='';const G=goal(),w=Math.min(11,110/G);for(let i=0;i<G;i++)r+=`<path d="M100 14 L${100+w} 52 Q100 47 ${100-w} 52Z" transform="rotate(${i*360/G} 100 100)" fill="${pic||i<n?'#f6b40e':'#fff'}" stroke="#0f2c45" stroke-width="3" stroke-linejoin="round"/>`;
  return `<svg class="sun" viewBox="0 0 200 200" ${pic?'aria-hidden="true"':`role="img" aria-label="${n} of ${G} correct answers"`}>${r}<circle cx="100" cy="100" r="42" fill="#f6b40e" stroke="#0f2c45" stroke-width="3"/>${pic?'':`<text x="100" y="114" text-anchor="middle" font-size="40" font-weight="700" fill="#0f2c45" font-family="Archivo,Arial,sans-serif">${n}</text>`}</svg>${pic?'':`<p class="count" aria-hidden="true">${n} of ${G} correct for this word</p>`}`}
const words1=n=>`${n} word${n===1?'':'s'}`;
const where=()=>opt().cat==='all'?'the deck':'"'+CATS[opt().cat]+'"';
function summary(more){const t=today(),v=CARDS.map(c=>P(c.id)).filter(Boolean),did=v.filter(p=>p.l===t||p.a===t&&!p.k).length,next=Math.min(...v.filter(p=>p.r==null).map(p=>p.d-t));
  return`<p class="ans">${did?`You practiced ${words1(did)} today.`:'Nothing is due today.'}</p><p class="note">${next===Infinity?'':next<=1?'Your next review is tomorrow. ':`Your next review is in ${next} days. `}${more?`${words1(more)} in ${where()} still to start.`:`You have started every word in ${where()}.`}</p>`}
function stats(){const v=CARDS.map(c=>P(c.id)),done=v.filter(p=>p?.r!=null).length,learn=v.filter(p=>p&&p.r==null).length;
  $('stats').innerHTML=`<span><b>${due().length+newLeft()}</b> to do today</span><span><b>${learn}</b> learning</span><span><b>${done}</b> completed</span>`}

// The day has two parts: Review first, then New words.
function build(){free=false;cur=null;const v=reviews();sect=v.length?'review':'new';queue=(v.length?v:news()).map(c=>c.id);step()}
function step(){typed='';before=null;undo=null;next()}
function next(){const id=queue.shift();cur=id?byId[id]:null;phase=!cur?!free&&sect==='review'&&news().length?'between':'done':!free&&!P(id)?'meet':'ask';draw()}
// "I already know this" completes a word at once. It does not use up one of today's new words.
function know(){const id=cur.id,was=P(id),t=today();touched=true;
  save({cards:{[id]:{s:0,g:0,a:t,m:null,l:null,...was,d:null,r:t,c:null,k:1}}});
  if(sect==='new'){const have=queue.filter(i=>!P(i)).length;if(have<newLeft()){const c=fresh().find(c=>!queue.includes(c.id));if(c)queue.push(c.id)}}
  undo={id,was};typed='';before=null;next()}
function unknow(){const{id,was}=undo;undo=null;save({cards:{[id]:{s:0,g:0,a:null,d:null,m:null,r:null,l:null,c:null,...was,k:null}}});build()}
function dayBar(){if(free)return'<p class="day"><span class="on">Completed words</span></p>';
  const n=queue.length+(cur?1:0),rv=sect==='review',a=rv?n:0,b=rv?news().length:n;
  return`<p class="day"><span${rv&&cur?' class="on" aria-current="step"':''}>1. Review: ${a?a+' left':'done'}</span><span${!rv&&cur?' class="on" aria-current="step"':''}>2. New words: ${b?b+' left':'done'}</span></p>`+
    (undo?`<p class="undo" role="status">"${esc(byId[undo.id]?.es||'')}" is in your completed words. <button class="link" id="b-undo">Undo</button></p>`:'')}
const flagged=()=>CARDS.filter(c=>F.flags[c.id]?.on);
const flagText=id=>F.flags[id]?.on?'⚑ Flagged. Remove flag':'⚐ Flag this card';
const flagBtn=c=>`<button class="link flag" data-flag="${c.id}">${flagText(c.id)}</button>`;
view.addEventListener('click',e=>{const b=e.target.closest('[data-flag]');if(!b)return;const id=b.dataset.flag;
  fixes.save({flags:{[id]:{on:!F.flags[id]?.on,by:member.name}}});if(tab==='flags')draw();else b.textContent=flagText(id)});
const spanish=()=>free||P(cur.id).s>=TYPE_SPANISH_FROM;
function answer(ok){touched=true;
  if(!before){before=free?{}:{...P(cur.id)};typed=$('ans')?.value??typed}
  right=ok;phase='told';queue=queue.filter(i=>i!==cur.id);
  if(!free){const p=grade(before,ok,today(),opt());save({cards:{[cur.id]:p}})
    if(p.r==null&&p.d<=today())queue.splice(ok?queue.length:Math.min(3,queue.length),0,cur.id)}
  else if(!ok)queue.splice(Math.min(3,queue.length),0,cur.id);
  draw();
}
function check(){const v=$('ans').value;if(!v.trim())return;typed=v;
  // In Spanish, another everyday word with exactly the same meaning also counts. Slang cards want the slang word.
  const same=/[sr]/.test(cur.tag)?[]:CARDS.filter(c=>c.en.some(m=>cur.en.slice(0,3).includes(m)));
  const list=spanish()?[cur,...same].flatMap(c=>[c.es,...c.alt]):cur.en;answer(list.some(a=>norm(a)===norm(v)))}
const sound=c=>c.say?`<p class="sound">${esc(c.say)}</p>`:'';
const sentence=c=>`<div class="sent"><p lang="es-AR">${esc(c.s)}</p><p>${esc(c.t)}</p></div>${c.note?`<p class="note">${esc(c.note)}</p>`:''}`;

function practice(){
  paint();const c=$('card');if(!c)return;c.insertAdjacentHTML('afterbegin',dayBar());if($('b-undo'))$('b-undo').onclick=unknow;
  if(cur){const p=P(cur.id);if(!free&&(phase==='meet'||phase==='ask'&&p.r==null)){c.insertAdjacentHTML('beforeend','<button class="link" id="b-know">I already know this word</button>');$('b-know').onclick=know}
    c.insertAdjacentHTML('beforeend',flagBtn(cur))}
}
function paint(){
  if(phase==='between'){const n=news().length;view.innerHTML=`<div id="card">${sun()}<h2>Review finished</h2><p class="note">Next: ${words1(n)} to learn. Short on time? You can stop here and keep up with what you know.</p><button class="main" id="b-new">Start new words</button></div>`;
    $('b-new').onclick=()=>{sect='new';queue=news().map(c=>c.id);step()};return}
  if(phase==='done'){const more=fresh().length;
    view.innerHTML=`<div id="card">${sun()}<h2>${free?'Review finished':'Done for today'}</h2>${free?'<p class="note">Reviewing completed words does not change your progress.</p>':summary(more)}<div class="row">${free?'<button class="main" id="b-back">Back to practice</button>':more?`<button class="main" id="b-more">Give me ${Math.min(5,more)} more words</button>`:''}</div>${free?'':`<label for="cat">New words from</label>${catSelect('cat','All categories',opt().cat)}`}</div>`;
    if($('cat'))$('cat').onchange=e=>{save({opt:{cat:e.target.value}});draw()};
    if($('b-more'))$('b-more').onclick=()=>{const t=today();save({opt:{extraDay:t,extra:(S.opt.extraDay===t?S.opt.extra||0:0)+5}});
      if(!newLeft())save({opt:{extra:S.opt.extra+5}});build()};
    if($('b-back'))$('b-back').onclick=build;return}
  const c=cur,p=P(c.id),n=free?goal():Math.min(goal(),p?.s||0);
  if(phase==='meet'){view.innerHTML=`<div id="card">${sun(0)}<p class="word" lang="es-AR">${esc(c.es)}</p>${sound(c)}<p class="tag">New word. ${TAGS[c.tag]}</p><p class="ans">${esc(meaning(c))}</p>${sentence(c)}<button class="main" id="b-met">Got it, quiz me</button></div>`;
    $('b-met').onclick=()=>{const t=today();save({cards:{[c.id]:{s:0,g:0,a:t,d:t,m:null,r:null,l:null,c:null,k:null}}});queue.splice(Math.min(3,queue.length),0,c.id);step()};return}
  const es=phase==='told'&&before.s!=null?before.s>=TYPE_SPANISH_FROM:spanish(),q=es?meaning(c):c.es,a=es?c.es:meaning(c);
  const head=`${sun(n)}<p class="word"${es?'':' lang="es-AR"'}>${esc(q)}</p>${es?'':sound(c)}<p class="tag">${TAGS[c.tag]}. ${es?'Say it in Spanish':'What does it mean?'}</p>`;
  if(phase==='ask'){const self=opt().answer==='self';
    view.innerHTML=`<div id="card">${head}${self?'<button class="main" id="b-show">Show answer</button>':`<form id="f"><input type="text" id="ans" aria-label="${es?'Your answer in Spanish':'Your answer in English'}" placeholder="${es?'In Spanish':'In English'}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"><button class="main">Check</button></form><button class="link" id="b-skip">I don't know</button>`}</div>`;
    if(self)$('b-show').onclick=()=>{phase='shown';draw()};
    else{$('ans').value=typed;$('ans').focus({preventScroll:true});$('f').onsubmit=e=>{e.preventDefault();check()};$('b-skip').onclick=()=>{typed='';$('ans').value='';answer(false)}}return}
  const tail=`<p class="ans"${es?' lang="es-AR"':''}>${esc(a)}</p>${es?sound(c):''}${sentence(c)}`;
  if(phase==='shown'){view.innerHTML=`<div id="card">${head}${tail}<div class="row"><button id="b-no">I missed it</button><button class="main" id="b-yes">I knew it</button></div></div>`;
    $('b-no').onclick=()=>{answer(false);step()};$('b-yes').onclick=()=>{answer(true);step()};return}
  const again=before.m===today()&&opt().count==='daily';
  const what=free?'':p.r!=null?before.r!=null?'You still know it, so this word stays completed.':`That's ${goal()} correct. This word is completed, with one last check in about six months.`:!right&&before.r!=null?`This word needs ${goal()-p.s} more correct answers. You'll see it again today.`:!right?`${p.s?`You keep your ${p.s} correct. `:''}You'll see it again today.`:again?`Stays at ${p.s} correct because you missed it earlier today. Back tomorrow.`:p.d<=today()?`${p.s} correct so far.`:`${p.s} correct so far. Back in ${p.d-today()} day${p.d-today()>1?'s':''}.`;
  view.innerHTML=`<div id="card">${head}<p class="verdict ${right?'ok':'no'}" role="status">${right?'✓ Right':'✗ Not quite'}</p>${!right&&typed.trim()?`<p class="tag" style="margin:0">You wrote: ${esc(typed)}</p>`:''}${tail}<p class="tag">${what}</p><button class="main" id="b-next">Next</button><button class="link" id="b-flip">${right?'Count it as wrong':'My answer was right'}</button></div>`;
  $('b-next').onclick=step;$('b-next').focus({preventScroll:true});$('b-flip').onclick=()=>answer(!right);
}

let find='',filter='all',group='all';
function words(){
  const n=CARDS.filter(c=>P(c.id)?.r!=null).length;
  view.innerHTML=`<div><h2>Words</h2><input type="search" id="find" placeholder="Search in Spanish or English" aria-label="Search words"><div class="tools">${catSelect('group','All categories',group)}<select id="filter" aria-label="Show"><option value="all">All words</option><option value="learn">Learning</option><option value="done">Completed</option><option value="new">Not started</option></select></div><div class="row left" style="margin:0 0 14px">${n?'<button id="b-arch">Review completed words</button>':''}<button id="b-check">Check cards with a native speaker</button><button id="b-flags">Flagged cards (${flagged().length})</button></div><div id="list"></div></div>`;
  $('find').value=find;$('filter').value=filter;
  $('find').oninput=e=>{find=e.target.value;list()};$('filter').onchange=e=>{filter=e.target.value;list()};$('group').onchange=e=>{group=e.target.value;list()};
  $('b-flags').onclick=()=>{tab='flags';draw()};
  $('b-check').onclick=()=>{tab='check';ckBack=false;ckCat=group;ci=nextUnchecked(-1);draw()};
  if(n)$('b-arch').onclick=()=>{free=true;queue=CARDS.filter(c=>P(c.id)?.r!=null).map(c=>c.id).sort(()=>Math.random()-.5);go('practice',true);step()};
  $('list').onclick=e=>{const b=e.target.closest('button');if(!b||b.dataset.flag)return;const id=b.dataset.id;
    if(b.dataset.again){save({cards:{[id]:{...P(id),s:0,g:0,r:null,d:today(),m:null,c:null,k:null}}});return list()}
    const box=b.nextElementSibling,open=box.hidden;box.hidden=!open;b.setAttribute('aria-expanded',open);if(open)box.innerHTML=full(byId[id])};
  list()}
function status(p){const t=today();return!p?'Not started':p.r!=null?p.k?'Completed, already known':'Completed':`${Math.min(p.s,goal())} of ${goal()} correct, ${p.d<=t?'due today':`due in ${p.d-t} day${p.d-t>1?'s':''}`}`}
const full=c=>{const p=P(c.id);return`${sun(p?.r!=null?goal():Math.min(goal(),p?.s||0))}<p class="word" lang="es-AR">${esc(c.es)}</p>${sound(c)}<p class="tag">${TAGS[c.tag]}</p><p class="ans">${esc(meaning(c))}</p>${sentence(c)}${p?.r!=null?`<button data-id="${c.id}" data-again="1">Practice again</button>`:''}${flagBtn(c)}`};
function list(){const f=plain(find),wide=!f&&filter==='all'&&group==='all';
  const rows=CARDS.filter(c=>{const p=P(c.id),k=!p?'new':p.r!=null?'done':'learn';return(group==='all'||c.cat===group)&&(filter==='all'||filter===k)&&(!f||plain(c.es+' '+c.en.join(' ')).includes(f))});
  $('list').innerHTML=Object.keys(CATS).map(k=>{const g=rows.filter(c=>c.cat===k);if(!g.length)return'';
    return`<details class="cat"${wide?'':' open'}><summary>${CATS[k]} <span>${words1(g.length)}, ${g.filter(c=>P(c.id)).length} started</span></summary><ul>${g.map(c=>`<li class="w"><button data-id="${c.id}" aria-expanded="false"><span><b lang="es-AR">${esc(c.es)}</b> ${esc(meaning(c))}<small>${status(P(c.id))}</small></span></button><div class="full" hidden></div></li>`).join('')}</ul></details>`}).join('')||`<p>${filter==='done'&&!find?`No completed words here yet. A word moves here after ${goal()} correct answers.`:'No words match.'}</p>`}

// Cards someone flagged while practicing, to ask a native speaker about.
function flags(){const L=flagged();
  view.innerHTML=`<div><h2>Flagged cards</h2><p class="help">${L.length?'Ask a native speaker about these, then fix the card or remove the flag. Everyone who uses the site shares this list.':'Nothing is flagged. While you practice, tap "Flag this card" on anything that looks odd.'}</p><div class="row left">${L.length?'<button class="main" id="b-list">Copy the list to send</button>':''}<button id="b-words">Back to words</button></div><p id="say" role="status"></p><ul>${L.map(c=>`<li class="w"><div class="fl"><b lang="es-AR">${esc(c.es)}</b> ${esc(meaning(c))}<br><span lang="es-AR">${esc(c.s)}</span><small>Flagged by ${esc(F.flags[c.id].by||'someone')}</small><div class="row left"><button data-fix="${c.id}">Fix card</button>${flagBtn(c)}</div></div></li>`).join('')}</ul></div>`;
  $('b-words').onclick=()=>go('words');
  if(L.length)$('b-list').onclick=async()=>{const t='¿Se dice así en Argentina?\n\n'+L.map(c=>`${c.es} = ${meaning(c)}\n${c.s}`).join('\n\n');try{await navigator.clipboard.writeText(t);say('List copied. Paste it into a message.',true)}catch{say('Could not copy on this device.')}};
  view.querySelectorAll('[data-fix]').forEach(b=>b.onclick=()=>{ckCat='all';ci=CARD0.findIndex(c=>c.id===b.dataset.fix);ckBack=true;tab='check';draw();scrollTo(0,0)})}

let ci=0,ckCat='all',ckBack=false;
const toCheck=()=>CARD0.filter(c=>ckCat==='all'||c.cat===ckCat);
function nextUnchecked(i){const L=toCheck();for(let k=1;k<=L.length;k++){const j=(i+k)%L.length;if(!F.cards[L[j].id])return j}return -1}
const FIELDS=[['es','Word in Spanish'],['say','How it sounds, for an English speaker. Capitals mark the stress'],['en','Meaning in English. Put ; between other accepted answers'],['s','Example sentence'],['t','Sentence in English'],['note','Note (optional)']];
function check1(){const L=toCheck(),pick=()=>{$('ckcat').onchange=e=>{ckCat=e.target.value;ci=nextUnchecked(-1);draw()}},n=L.filter(c=>F.cards[c.id]).length;
  if(ci<0){view.innerHTML=`<div><h2>Every card here is checked</h2><p>Thank you. ¡Gracias!</p>${catSelect('ckcat','All categories',ckCat)}<div class="row" style="justify-content:flex-start"><button class="main" id="c-words">Back to words</button><button id="c-first">Look through them again</button></div></div>`;
    pick();$('c-words').onclick=()=>go('words');$('c-first').onclick=()=>{ci=0;draw()};return}
  const c=L[ci],x=fixed(c),f=F.cards[c.id];
  view.innerHTML=`<div><h2>¿Se dice así en Argentina?</h2><p class="help">Would you say this? Fix anything that sounds wrong, then save. ${n} of ${L.length} checked.</p>${catSelect('ckcat','All categories',ckCat)}<form id="cf" style="display:block;max-width:none">${FIELDS.map(([k,l])=>`<label for="c-${k}">${l}</label><input type="text" id="c-${k}" value="${esc(x[k]||'')}">`).join('')}<p class="help" id="c-state" role="status">${!f?`${TAGS[c.tag]}. Not checked yet.`:f.out?'Left out of the deck.':'Checked.'}</p><div class="row" style="justify-content:flex-start"><button class="main">Save and next</button><button type="button" id="c-out">Leave this word out</button><button type="button" id="c-prev">Previous</button><button type="button" id="c-skip">Skip</button></div></form></div>`;
  pick();
  const put=v=>{fixes.save({cards:{[c.id]:v},...(F.flags[c.id]?.on?{flags:{[c.id]:{on:false}}}:{})});deck();queue=queue.filter(i=>byId[i]);if(cur)cur=byId[cur.id]||null;ci=nextUnchecked(ci);if(ckBack){ckBack=false;tab='flags'}stats();draw();scrollTo(0,0)};
  $('cf').onsubmit=e=>{e.preventDefault();const v={ok:true,out:false};for(const[k]of FIELDS){const t=$('c-'+k).value.trim();if(!t&&k!=='note'){$('c-state').textContent='Only the note can be empty.';$('c-'+k).focus();return}v[k]=t===(c[k]||'')?null:t}put(v)};
  $('c-out').onclick=()=>put({ok:true,out:true});
  $('c-prev').onclick=()=>{ci=(ci+L.length-1)%L.length;draw()};$('c-skip').onclick=()=>{ci=(ci+1)%L.length;draw()}}

function options(){const o=opt(),sel=(id,l,v,h)=>`<label for="${id}">${l}</label><select id="${id}">${v.map(([a,b])=>`<option value="${a}"${String(o[id])===String(a)?' selected':''}>${b}</option>`).join('')}</select><p class="help">${h}</p>`;
  view.innerHTML=`<div><h2>Options</h2>${sel('perDay','New words each day',[3,5,10,15,20].map(n=>[n,n]),'Each word comes back about six times, so ten new words a day grows to around 45 reviews a day.')}<label for="cat">New words from</label>${catSelect('cat','All categories',o.cat)}<p class="help">Words you have already started keep coming back, whichever category you pick.</p>${sel('goal','Correct answers needed to complete a word',[5,6,8,10,15].map(n=>[n,n]),'These add up over time. They do not need to be back to back. A completed word gets one last check about six months later.')}${sel('count','How correct answers count',[['daily','Once a day, spread out'],['each','Every time I get it right']],'Spread out takes about three months per word and helps you remember for longer.')}${sel('miss','After a wrong answer',[['keep','Keep my total, show it sooner'],['zero','Start again from zero']],'Either way, you see the word again the same day.')}${sel('answer','How you answer',[['typed','Type it'],['self','Mark myself']],'Missing accents are fine when you type.')}<h2 style="margin-top:36px">How to read the sounds</h2><p>Say the part in CAPITALS loudest: "ah-SHEHR" for "ayer". The spellings follow Buenos Aires speech.</p><ul>${[['sh','for "ll" and "y", as in "calle" and "ya"'],['rr','a rolled r'],['r','a quick tap, close to the "tt" in "butter"'],['h','for "j", a little stronger than in English'],['b','for both "b" and "v", softer in the middle of a word'],['ow','as in "cow"']].map(([a,b])=>`<li><div><b>${a}</b> ${b}</div></li>`).join('')}</ul><p class="help" style="margin-top:28px">Claude wrote these ${CARD0.length} cards. ${CARD0.filter(c=>F.cards[c.id]).length} have been checked by a native speaker.</p></div>`;
  for(const id of['perDay','cat','goal','count','miss','answer'])$(id).onchange=e=>{save({opt:{[id]:id==='perDay'||id==='goal'?+e.target.value:e.target.value}});queue=[];cur=null}
  account()}

function draw(){for(const t of['practice','words','options'])$('t-'+t).toggleAttribute('aria-current',false),tab===t&&$('t-'+t).setAttribute('aria-current','page');
  if(!ready)return;stats();tab==='practice'?practice():tab==='words'?words():tab==='check'?check1():tab==='flags'?flags():options()}
function go(t,keep){if(tab===t&&t==='practice'&&!keep)return;tab=t;if(t==='practice'&&!keep&&ready&&!(cur&&phase==='ask'&&(free||P(cur.id))))return build();if(!keep)draw()}
for(const t of['practice','words','options'])$('t-'+t).onclick=()=>go(t);
let day=today();document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ready&&today()!==day){day=today();if(tab==='practice'&&!free)build();else stats()}});


// ---- Accounts ----
const wrap=(title,body)=>{view.innerHTML=`<div class="panel"><h2>${title}</h2>${body}<p class="no" id="say" role="alert"></p></div>`};
const say=(m,ok)=>{const e=$('say');if(e){e.textContent=m;e.className=ok?'ok':'no'}};
const chrome=on=>{$('nav').hidden=!on;$('foot').hidden=!on};
const ERR={'auth/invalid-credential':'That email and password do not match.','auth/wrong-password':'That email and password do not match.','auth/user-not-found':'That email and password do not match.','auth/email-already-in-use':'That email already has an account. Sign in instead.','auth/invalid-email':'That email address does not look right.','auth/weak-password':'Choose a longer password.','auth/too-many-requests':'Too many tries. Wait a few minutes, then try again.','auth/network-request-failed':'No connection. Check your internet, then try again.','permission-denied':'That invite code is not right. Ask for a new link.','unavailable':'No connection. Check your internet, then try again.'};
const why=e=>ERR[e?.code]||'Something went wrong. Please try again.';
const invited=()=>/^#join-([a-z0-9]+)$/.exec(location.hash)?.[1]||'';
const newCode=()=>[...crypto.getRandomValues(new Uint8Array(12))].map(n=>'abcdefghjkmnpqrstuvwxyz23456789'[n%31]).join('');
const field=(id,l,attrs)=>`<label for="${id}">${l}</label><input id="${id}" ${attrs}>`;

function signInView(create){chrome(false);
  wrap(create?'Create your account':'Sign in',`<form id="au" class="stack">${field('email','Email','type="email" autocomplete="username" required')}${field('pass',create?'Choose a password (8 or more characters)':'Password',`type="password" required ${create?'minlength="8" autocomplete="new-password"':'autocomplete="current-password"'}`)}<button class="main">${create?'Create account':'Sign in'}</button></form><button class="link" id="b-swap">${create?'I already have an account':'I am new here'}</button>${create?'':'<button class="link" id="b-forgot">I forgot my password</button>'}`);
  $('b-swap').onclick=()=>signInView(!create);
  if(!create)$('b-forgot').onclick=async()=>{const e=$('email').value.trim();if(!e)return say('Type your email first.');try{await cloud.reset(e);say('If that email has an account, a reset link is on its way.',true)}catch(x){say(why(x))}};
  $('au').onsubmit=async e=>{e.preventDefault();const b=$('au').querySelector('button');b.disabled=true;say('');
    try{await(create?cloud.signUp:cloud.signIn)($('email').value.trim(),$('pass').value)}catch(x){say(why(x));b.disabled=false}}}

function joinView(first){chrome(false);
  wrap(first?'Set up the family site':'Join the family site',`<p>${first?'You are the first person here, so you will manage who can join.':'Enter the invite code you were sent.'}</p><form id="jo" class="stack">${field('name','Your name','type="text" maxlength="40" autocomplete="given-name" required')}${first?'':field('code','Invite code',`type="text" autocapitalize="off" autocorrect="off" spellcheck="false" required value="${esc(invited())}"`)}<button class="main">${first?'Start':'Join'}</button></form><button class="link" id="b-out">Sign out</button>`);
  $('b-out').onclick=out;
  $('jo').onsubmit=async e=>{e.preventDefault();const b=$('jo').querySelector('button'),name=$('name').value.trim();if(!name)return;b.disabled=true;
    try{if(first){if(!await cloud.read('config/owner'))await cloud.create('config/owner',{uid:me.uid});await cloud.create('config/invite',{code:newCode()})}
      await cloud.create('people/'+me.uid,{name,code:first?'':$('code').value.trim().toLowerCase()});
      history.replaceState(null,'',location.pathname);await enter(me)}catch(x){say(why(x));b.disabled=false}}}
async function out(){await cloud.leave();location.reload()}

function account(){const box=document.createElement('section');box.className='panel';
  box.innerHTML=`<h2>Your account</h2><p>${esc(member.name)}, ${esc(me.email)}</p><button id="b-out">Sign out</button><details><summary>Bring over progress from the first version</summary><p class="help">In the first version, open Options and tap "Copy my progress". Then paste it here.</p><textarea id="paste" aria-label="Copied progress" rows="4"></textarea><button id="b-bring">Bring it over</button></details><p id="say" role="status"></p><div id="people"></div>`;
  view.append(box);$('b-out').onclick=out;
  $('b-bring').onclick=()=>{const r=bring($('paste').value);say(r.msg,r.ok);if(r.ok)$('paste').value=''};
  if(member.owner)people()}
async function people(){let L,code;try{[L,code]=await Promise.all([cloud.list('people'),cloud.read('config/invite')])}catch{return}
  if(!$('people'))return;const link=location.origin+location.pathname+'#join-'+code.code;
  $('people').innerHTML=`<h2>People</h2><ul>${L.map(p=>`<li><b>${esc(p.name)}</b>${p.id===me.uid?'<span>You</span>':`<button data-id="${esc(p.id)}">Remove</button>`}</li>`).join('')}</ul><label for="link">Invite link</label><input type="text" id="link" readonly value="${esc(link)}"><div class="row left"><button class="main" id="b-copy">Copy invite link</button><button id="b-code">Make a new link</button></div><p class="help">Anyone with this link can join. A new link stops the old one from working.</p>`;
  $('b-copy').onclick=async()=>{try{await navigator.clipboard.writeText(link);say('Invite link copied.',true)}catch{$('link').select()}};
  $('b-code').onclick=async()=>{await cloud.create('config/invite',{code:newCode()}).then(people,x=>say(why(x)))};
  $('people').querySelectorAll('li button').forEach(b=>b.onclick=async()=>{if(b.dataset.sure){await cloud.remove('people/'+b.dataset.id).then(people,x=>say(why(x)))}else{b.dataset.sure=1;b.textContent='Tap again to remove'}})}

// Only known cards and well-formed values are taken from pasted text; higher counts already here are kept.
function bring(text){let j;try{j=JSON.parse(text)}catch{}
  if(j?.app!=='arg-flashcards')return{ok:false,msg:'That does not look like copied progress. Copy it again and paste all of it.'};
  const num=v=>v==null||Number.isInteger(v),cards={},fx={};let n=0;
  for(const c of CARD0){const p=j.S?.cards?.[c.id],h=P(c.id),f=j.F?.cards?.[c.id];
    if(p&&Number.isInteger(p.s)&&p.s>=0&&Number.isInteger(p.a)&&['g','d','m','r','l'].every(k=>num(p[k]))&&(p.d!=null||p.r!=null)&&(!h||p.s>h.s)){cards[c.id]={s:p.s,g:p.g??p.s,a:p.a,d:p.d??null,m:p.m??null,r:p.r??null,l:p.l??null};n++}
    if(f&&!F.cards[c.id]){const v={ok:true,out:f.out===true};for(const k of['es','en','say','s','t','note'])v[k]=typeof f[k]==='string'?f[k].slice(0,500):null;fx[c.id]=v}}
  if(n)save({cards});if(Object.keys(fx).length){fixes.save({cards:fx});deck()}
  stats();queue=[];cur=null;return{ok:true,msg:n?`Brought over ${words1(n)}.`:'Everything was already here.'}}

async function enter(u){me=u;let owner;
  try{owner=await cloud.read('config/owner');member=owner&&await cloud.read('people/'+u.uid)}
  catch(x){wrap('Could not open your account',`<p>${esc(why(x))}</p><button class="main" id="b-again">Try again</button>`);$('b-again').onclick=()=>enter(u);return}
  if(!owner)return joinView(true);
  if(!member)return joinView(owner.uid===u.uid);
  member={...member,owner:owner.uid===u.uid};
  view.innerHTML='<p>Loading your progress…</p>';let got=0;
  const watch=(path,bit,take)=>cloud.watch(path,(d,cached)=>{
    if(d)take(d);if(d||!cached)got|=bit;
    if(got!==3)return;
    if(!ready){ready=true;chrome(true);build()}
    else{stats();if(!touched&&tab==='practice'&&!free&&!$('ans')?.value)build()}
  },()=>warn('You no longer have access here. Ask the person who invited you.'));
  watch('progress/'+u.uid,1,d=>S={cards:{...d.cards},opt:{...d.opt}});
  watch('deck/fixes',2,d=>{F={cards:{...d.cards},flags:{...d.flags}};deck();if(cur&&byId[cur.id])cur=byId[cur.id]})}
cloud.onUser(u=>u?enter(u):signInView(!!invited()));
