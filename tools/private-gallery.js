// Optional local export. Never copy the originals or this export to the public site.
const fs=require('node:fs'),path=require('node:path');
const [src,out]=process.argv.slice(2);
if(!src || !out)throw Error('node tools/private-gallery.js PHOTO_DIRECTORY OUTPUT.html');
const index=path.join(__dirname,'..','dist','komoto-lv.html');
const shots=[
 [[2472,'Общий вид привода и позиционера'],[2473,'Муфта и указатель хода 30 мм'],[2471,'Табличка AO-3607']],
 [[2474,'Поворотный привод и затвор'],[2479,'Табличка AO-3811'],[2475,'Кронштейн и привод'],[2478,'Пневматическая обвязка'],[1805,'Отдельное фото БКВ «Ямал». Принадлежность к этому узлу не подтверждена.']]
].map(items=>items.map(([id,text])=>[id,text,fs.readFileSync(path.join(src,'IMG_'+id+'.jpeg')).toString('base64')]));
const extra=`
<style>
#photos{padding:10px;width:min(760px,94vw);max-height:92dvh}
#photos .line{margin:0 0 8px}#photos button{min-width:42px}
#photoViewport{height:min(61dvh,670px);overflow:auto;background:#081421;border-radius:12px}
#photoViewport img{display:block;width:100%;height:100%;object-fit:contain;cursor:zoom-in}
#photoViewport img.large{width:205%;height:auto;cursor:zoom-out}
#photoCaption{font-weight:600;margin:10px 0}
#photos small{display:block}
</style>
<dialog id="photos">
<div class="line"><button id="prev" aria-label="Предыдущий снимок">←</button><b id="photoNo"></b><button id="next" aria-label="Следующий снимок">→</button><button id="dismiss" aria-label="Закрыть">×</button></div>
<div id="photoViewport"><img id="photo" alt="Фото узла"></div>
<p id="photoCaption"></p><small>Нажмите на фото для увеличения. Исходные снимки встроены в этот файл.</small>
</dialog>
<script>
(()=>{
const data=${JSON.stringify(shots)}, el=id=>document.getElementById(id);
let set,idx;
function show(i){
 idx=(i+set.length)%set.length;
 const [n,t,bytes]=set[idx];
 el('photo').classList.remove('large');
 el('photo').src='data:image/jpeg;base64,'+bytes;
 el('photo').alt=t;el('photoCaption').textContent=t;
 el('photoNo').textContent=(idx+1)+' / '+set.length+' · IMG_'+n;
}
el('gallery').onclick=()=>{
 set=data[+(el('xzv').getAttribute('aria-pressed')==='true')];
 show(0);el('photos').showModal();
};
el('prev').onclick=()=>show(idx-1);
el('next').onclick=()=>show(idx+1);
el('photo').onclick=()=>el('photo').classList.toggle('large');
el('dismiss').onclick=()=>el('photos').close();
el('photos').addEventListener('keydown',e=>{
 if(e.key==='ArrowRight')show(idx+1);
 if(e.key==='ArrowLeft')show(idx-1);
});
})();
</script>`;
const html=fs.readFileSync(index,'utf8').replace('<button id="info">','<button id="gallery">Фото</button><button id="info">').replace('</body>',()=>extra+'</body>');
fs.writeFileSync(out,html);
