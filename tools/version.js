// Версия приложения сразу во всех местах: sw.js, units/index.json, package.json, README.md.
//   node tools/version.js 0.38.0
//   node tools/version.js          → следующая: 0.37.1 → 0.37.2
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),old=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).version;
const next=process.argv[2]||old.replace(/\d+$/,n=>+n+1);
if(!/^\d+\.\d+\.\d+$/.test(next)){console.error('Версия вида 0.38.0, а не '+next);process.exit(1)}
// После слияния веток версии в файлах могут разойтись, поэтому меняем любую, а не только прежнюю.
const places=[['package.json',/("version": ")[\d.]+(")/],['sw.js',/(prefix \+ ')[\d.]+(')/],['units/index.json',/("version": ")[\d.]+(")/g],['README.md',/(# C&I Simulator · )[\d.]+()/]];
const out=places.map(([name,where])=>{
 const file=path.join(root,name),text=fs.readFileSync(file,'utf8');
 if(text.search(where)<0){console.error('Не нашёл версию: '+name);process.exit(1)}
 return [file,text.replace(where,'$1'+next+'$2')];
});
for(const [file,text] of out)fs.writeFileSync(file,text);
console.log(old+' → '+next);
