const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const core=path.join(__dirname,'../core');
const files=fs.readdirSync(core,{recursive:true}).filter(f=>/\.js$/.test(f)&&!/three\.r170|castings/.test(f)).map(f=>[f,fs.readFileSync(path.join(core,f),'utf8')]);
test('срез стенок одного цвета: корпусные материалы не задают свой',()=>{
 for(const [f,s] of files)for(const [m] of s.matchAll(/M\.(?:stainless|steel|steelDark|aluminium|chrome)\([^)]*\)/g))assert.ok(!/\bcap:(?!MachineKit\.INNER)/.test(m),f+': '+m);
});
test('белый цвет среза задан один раз',()=>{
 assert.equal(files.filter(([,s])=>/const WALL =/.test(s)).length,1);
 for(const f of ['komoto/view3d.js','level/parts.js','level/parts5300.js'])assert.match(files.find(([n])=>n.replace(/\\/g,'/')===f)[1],/MachineKit\.WALL/,f);
});
