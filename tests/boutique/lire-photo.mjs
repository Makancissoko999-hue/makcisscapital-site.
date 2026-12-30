import {lireLignes,prixLu,lirePhoto} from '../../worker/lire-photo.js';import fs from 'fs';
const T="Voici:\nsection fr|section es|section en|price|a|b|c|d|e|f\nTapas|Tapas|Tapas|3,50 €|Croquettes au jambon|Croquetas de jamón|Ham croquettes|-|-|-\n|Tapas|Tapas|Tapas|-|Olives|Aceitunas|Olives|-|-|-|\nTapas|Tapas|Tapas|3.50|Croquettes au jambon|x|y|||\nmal|forme\nBoissons|Bebidas|Drinks|1.234,00|Vin **rouge**|Vino tinto|Red wine|du pays|de la tierra|local\n---|---|---|---|---|---|---";
console.log(JSON.stringify(lireLignes(T),null,0));console.log(['12','0','2 , 5','1200','9.999.999','abc'].map(prixLu));
const img='data:image/jpeg;base64,'+fs.readFileSync('a.jpg').toString('base64');
const e=(f)=>({AI:{run:f}});console.log((await lirePhoto(e(async()=>({choices:[{message:{content:T}}]})),{image:img})).produits.length,await lirePhoto(e(async()=>({response:'rien'})),{image:img}),await lirePhoto(e(),{image:'x'}));
try{await lirePhoto(e(async()=>{throw new Error('panne')}),{image:img})}catch(x){console.log('erreur',x.message)}
