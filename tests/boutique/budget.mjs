import w from '/tmp/w/worker/index.js'; import fs from 'fs';
const kv={}, jour="budget:"+new Date().toISOString().slice(0,10); let appels=0, plein=false, rendu=0;
globalThis.fetch=async(u)=>{if(u.includes('ia_rendre'))rendu++;return new Response(JSON.stringify({ok:true,usage:1,reste:5}),{status:200})};
const env={EXEMPLES:{get:async k=>kv[k]??null,put:async(k,v)=>{kv[k]=v}},AI:{run:async()=>{appels++;if(plein)throw new Error('4006: you have used up your daily free allocation');return{response:'T|T|T|3,50|Pain|Pan|Bread|-|-|-'}}}};
const img='data:image/jpeg;base64,'+fs.readFileSync('/home/claude/bqtest/a.jpg').toString('base64');
const go=async()=>{const r=await w.fetch(new Request('https://x/api/ia',{method:'POST',headers:{authorization:'Bearer z'},body:JSON.stringify({action:'lire_photo',genre:'carte',image:img})}),env,{});return[r.status,(await r.text()).slice(0,140)]};
console.log(await go(),'coût',kv[jour]); kv[jour]='9000'; console.log('agents au plafond, client passe:',(await go())[0]); plein=true;appels=0; console.log(await go(),'appels',appels,'rendu',rendu);
