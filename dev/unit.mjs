import fs from 'fs';import A from 'assert';
const h=fs.readFileSync(new URL('../docs/app.js',import.meta.url).pathname,'utf8');
const consts=h.match(/const GAPS=.*/)[0],g=h.slice(h.indexOf('function grade('),h.indexOf('\nconst dueDay'));
const grade=new Function(consts+g+';return grade')();const o={count:'daily',miss:'keep',goal:6};
let p={s:0,g:0,a:0,d:0,m:null,r:null},t=0,days=[];while(p.r==null){p=grade(p,true,t,o);days.push(t);if(p.r==null)t=p.d}
console.log('answers on days',days.join(),'check',p.c);A.deepEqual(days,[0,1,4,12,33,93]);A.equal(p.c,273);
let ok=grade(p,true,273,o);A(ok.r===93&&ok.c===null);
let bad=grade(p,false,273,o);A(bad.r===null&&bad.s===4&&bad.d===273);bad=grade(bad,true,273,o);A(bad.s===4&&bad.d===274);let n=0,d=274;while(bad.r==null){bad=grade(bad,true,d,o);n++;d=bad.d}A.equal(n,2);console.log('failed check needs',n);
// a word from the old rule: 1 correct, due tomorrow
let old=grade({s:1,g:1,a:0,d:1,m:null,r:null,l:0},true,1,o);A(old.s===2&&old.d===4);
let miss=grade({s:3,g:3,a:0,d:5,m:null,r:null},false,5,o);A(miss.s===3&&miss.g===0);console.log('old progress ok');
