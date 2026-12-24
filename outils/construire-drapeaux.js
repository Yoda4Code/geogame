// Convertit les drapeaux de flag-icons en WebP : npm i --no-save puppeteer-core, puis node outils/construire-drapeaux.js
import p from "puppeteer-core"; import fs from "node:fs";
const R=new URL("..", import.meta.url).pathname; const {PAYS}=await import(R+"app/pays.js");
const f=JSON.parse(fs.readFileSync(R+"outils/sources/pays.geojson")).features;
const iso=Object.fromEntries(f.map(x=>[x.properties.ADM0_A3,x.properties.ISO_A2_EH.toLowerCase()]));iso.KOS="xk";iso.TUV="tv";
const b=await p.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true});const g=await b.newPage();
const lot=PAYS.map(({id})=>{const s=R+`node_modules/flag-icons/flags/4x3/${iso[id]}.svg`;if(!fs.existsSync(s))throw new Error(id+" "+iso[id]);return [id,"data:image/svg+xml;base64,"+fs.readFileSync(s).toString("base64")];});
const out=await g.evaluate(async lot=>{const r={};for(const [id,u] of lot){const i=new Image();i.src=u;await i.decode();const c=document.createElement("canvas");c.width=320;c.height=240;c.getContext("2d").drawImage(i,0,0,320,240);r[id]=c.toDataURL("image/webp",.82);}return r;},lot);
fs.writeFileSync(R+"app/drapeaux.js","// Généré depuis flag-icons (licence MIT)\nexport default "+JSON.stringify(out)+";\n");
console.log(Object.keys(out).length,Math.round(fs.statSync(R+"app/drapeaux.js").size/1024)+" Ko");
await b.close();
