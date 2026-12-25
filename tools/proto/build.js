// Прототип единого каркаса: node tools/proto/build.js → dist/proto/{index,3051,5300,sov}.html
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'../..'),out=path.join(root,'dist/proto');
const read=f=>fs.readFileSync(f,'utf8');
fs.mkdirSync(out,{recursive:true});
for(const [name,page,id] of [['3051','units/instruments/index.html','CD'],['5300','units/level/index.html','5300'],['sov','units/lab/index.html','sov']]){
 const dir=path.join(root,path.dirname(page));let h=read(path.join(root,page));
 h=h.replace(/<script>if\('serviceWorker'[^<]*<\/script>\n?/,'').replace(/<link rel="manifest"[^>]*>\n?/,'')
  .replace('<head>',()=>'<head><script>if(!location.hash)location.replace("#'+id+'")</script>')
  .replace('</head>',()=>'<style>'+read(path.join(__dirname,'frame.css'))+'</style></head>')
  .replace('</body>',()=>'<script>'+read(path.join(__dirname,'frame.js'))+'</script></body>')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,f)=>'<style>'+read(path.resolve(dir,f))+'</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,f)=>'<script>'+read(path.resolve(dir,f))+'</script>');
 // Высокий кадр: бак узкий, запас по ширине у уровнемеров был рассчитан на низкую сцену.
 h=h.replace('0.95 / cam.aspect','0.64 / cam.aspect');
 fs.writeFileSync(path.join(out,name+'.html'),h);
}
fs.copyFileSync(path.join(__dirname,'index.html'),path.join(out,'index.html'));
console.log('dist/proto');
