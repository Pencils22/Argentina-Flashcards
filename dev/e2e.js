const {chromium}=require('/opt/node-tools/node_modules/playwright');const A=require('assert');const U='http://127.0.0.1:8099/';
(async()=>{const b=await chromium.launch();const errs=[];
const mk=async()=>{const x=await b.newContext({viewport:{width:390,height:760}});x.setDefaultTimeout(8000);const p=await x.newPage();(global.PP??=[]).push(p);p.on('pageerror',e=>errs.push(e.message));return p};
const signup=async(p,e,url=U)=>{await p.goto(url);await p.waitForSelector('#au');if(await p.$('#b-forgot'))await p.click('#b-swap');await p.fill('#email',e);await p.fill('#pass','password1');await p.click('#au .main');await p.waitForSelector('#jo')};
const say=p=>p.textContent('#say');
const one=await mk();await one.goto(U);await one.waitForSelector('#au');await one.screenshot({path:'/tmp/t/w1.png'});
await signup(one,'a@example.com');A.match(await one.textContent('h2'),/Set up/);await one.fill('#name','Ana');await one.click('#jo .main');await one.waitForSelector('#b-met');
console.log('owner in');A.equal(await one.textContent('.sound'),'OH-lah');await one.screenshot({path:'/tmp/t/p1.png'});
for(let i=0;i<40;i++){if(await one.$('#b-met')){await one.click('#b-met');continue}if(await one.$('#b-skip')){await one.click('#b-skip');await one.click('#b-flip');await one.click('#b-next');continue}break}
A.match(await one.textContent('#card'),/practiced 5 words/);
await one.waitForTimeout(800);await one.reload();await one.waitForSelector('#card');A.match(await one.textContent('#card'),/practiced 5 words/);console.log('persisted');
await one.click('#t-options');await one.waitForSelector('#link');const link=await one.inputValue('#link');await one.screenshot({path:'/tmp/t/w2.png',fullPage:true});
// second person: wrong code, then link
const two=await mk();await signup(two,'b@example.com');A.match(await two.textContent('h2'),/Join/);await two.fill('#name','Beto');await two.fill('#code','wrong');await two.click('#jo .main');await two.waitForFunction(()=>document.querySelector('#say').textContent);A.match(await say(two),/invite code/);
await two.goto('about:blank');await two.goto(link);await two.waitForSelector('#jo');A(await two.inputValue('#code'));await two.screenshot({path:'/tmp/t/w3.png'});await two.fill('#name','<i>Beto</i>');await two.click('#jo .main');await two.waitForSelector('#b-met');
A.match(await two.textContent('#stats'),/0 learning/);console.log('second joined, own progress');
// shared correction reaches the other person live
await two.click('#t-words');await two.click('#b-check');A.equal(await two.inputValue('#c-say'),'OH-lah');await two.fill('#c-say','OH-la <b>');await two.click('#cf .main');await two.click('#c-out');await one.click('#t-words');await one.waitForFunction(()=>document.querySelector('#t-words')&&true);await one.waitForTimeout(800);await one.click('#t-options');await one.click('#t-words');A.equal(await one.locator('#list li').count(),499);A.equal(await one.locator('details.cat').count(),16);await one.screenshot({path:'/tmp/t/p2.png'});
await one.fill('#find','hola');await one.click('#list li button');A.match(await one.textContent('.full'),/OH-la <b>.*Hola, ¿todo bien/s);await one.screenshot({path:'/tmp/t/p3.png'});await one.click('#list li button');A(!await one.isVisible('.full'));
await one.fill('#find','');await one.selectOption('#group','food');A.equal(await one.locator('#list li').count(),49);
await one.click('#b-check');A.match(await one.textContent('#view'),/0 of 49 checked/);A.equal(await one.inputValue('#c-es'),'el agua');await one.click('#c-skip');await one.click('#cf .main');A.match(await one.textContent('#view'),/1 of 49 checked/);
await one.click('#t-options');await one.selectOption('#cat','body');await one.click('#t-practice');await one.screenshot({path:'/tmp/t/p4.png'});A.match(await one.textContent('.word'),/cabeza/);await one.click('#t-options');await one.selectOption('#cat','all');await one.click('#t-practice');console.log('correction shared');
// import
await two.click('#t-options');A.equal(await two.locator('#people ul').count(),0);await two.click('summary');
await two.fill('#paste','{"x":1}');await two.click('#b-bring');A.match(await say(two),/does not look/);
const t=Math.round(Date.now()/864e5);await two.fill('#paste',JSON.stringify({app:'arg-flashcards',v:1,S:{cards:{gracias:{s:2,g:2,a:t-3,d:t+2,m:null,r:null},vos:{s:'x'},evil:{s:1}}},F:{cards:{}}}));await two.click('#b-bring');A.match(await say(two),/Brought over 1 word\./);
await two.waitForTimeout(600);await two.reload();await two.waitForSelector('#card');A.match(await two.textContent('#stats'),/1 learning/);console.log('import ok');
// remove
await one.click('#t-options');await one.waitForSelector('#people li button');A.match(await one.textContent('#people li:has(button) b'),/<i>Beto/);await one.click('#people li button');await one.click('#people li button');await one.waitForFunction(()=>!document.querySelector('#people li button'));
await two.reload();await two.waitForSelector('#jo');console.log('removed person must rejoin');
// sign out / in
await one.click('#b-out');await one.waitForSelector('#au');await one.fill('#email','a@example.com');await one.fill('#pass','nope12345');await one.click('#au .main');await one.waitForFunction(()=>document.querySelector('#say').textContent);console.log(await say(one));await one.fill('#pass','password1');await one.click('#au .main');await one.waitForSelector('#card');A.match(await one.textContent('#stats'),/learning/);
await one.setViewportSize({width:340,height:700});await one.click('#t-options');await one.waitForSelector('#link');console.log('340 ->',await one.evaluate(()=>document.documentElement.scrollWidth));
console.log('page errors',errs);await b.close()})().catch(async e=>{console.error(String(e).slice(0,300));for(const p of global.PP||[])console.error(await p.textContent('body').then(t=>t.slice(0,400)));process.exit(1)})
