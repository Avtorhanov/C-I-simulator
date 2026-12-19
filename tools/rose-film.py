"""CHROMIUM_PATH=/path/to/chromium FPS=10 python3 tools/rose-film.py demo.mp4"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64,os,subprocess,sys
fps=int(os.getenv("FPS","10"))
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport=dict(width=940,height=800))
    page.goto((root/'dist/instruments.html').as_uri()+'?film=1')
    page.add_style_tag(content='#stage{width:552px;height:560px}')
    page.evaluate("""()=>{
    const c=document.createElement('canvas'),g=c.getContext('2d');
    c.width=800;c.height=900;
    const clamp=t=>Math.max(0,Math.min(1,t));
    const text=(x,y,n,font,color='#edf7ff')=>{g.fillStyle=color;g.font=font;g.fillText(n,x,y,735)};
    const num=x=>x.toFixed(2).replace('.',',');
    let which=-1;
    window.shot=(t,dt)=>{
     const j=Math.floor(t/4),u=t%4;
     const [k,mode,a,b]=[
      ['CD','solid','Перепад давления','HP растёт при постоянном LP.'],
      ['CD','explode','Устройство 3051CD','Крышки, плата, сенсор и фланец.'],
      ['L','solid','Уровень в закрытом сосуде','Давление газа действует на обе стороны.'],
      ['CFA','cut','Осредняющая трубка Annubar','Напорная и тыльная стороны зонда.'],
      ['CFC','cut','Стабилизирующая диафрагма','Четыре отверстия в пластине 405C.'],
      ['CFP','cut','Встроенная диафрагма','Одно отверстие диаметром 12,70 мм.'],
      ['CD','cut','Закупорка линии HP','Перепад вырос, давление в линии заперто.']
     ][j];
     if(j!==which){
      which=j;film.select(k,true);film.setMode(mode);
      if(j===6)Rose.fault(film.state(),'hp');
     }
     const s=film.state();
     if(!j||j===6)s.input=120+20*clamp((u-.35)/2.2);
     if(j===2)s.input=1.5+1.3*clamp(u/3);
     const z=j>=3&&j<=5?1+.84*clamp((u-.6)/2.1):1;
     film.view.pose([.7,.74,-.7,-.78,-.89,-.88,-.25][j]+[ -.21,.13,.16,.13,.04,.05,.13][j]*u,.15,z,(z-1)*[0,0,0,-169,-140,-117,0][j],j===1?clamp(u*.85):0);
     film.update(dt);
     const r=Rose.read(s);
     g.fillStyle='#081421';g.fillRect(0,0,800,900);
     const bg=g.createRadialGradient(400,370,0,400,370,390);bg.addColorStop(0,'#1c3e5b');bg.addColorStop(1,'#081421');g.fillStyle=bg;g.fillRect(0,0,800,720);
     g.drawImage(document.getElementById('gl'),124,98);
     text(38,48,'C&I   /   ПРИБОРЫ                                     0'+(j+1)+'   /   07','bold 20px monospace','#63e6cb');
     text(36,101,'Rosemount 3051'+k,'bold 44px Arial');
     text(36,705,a,'bold 34px Arial');
     text(37,747,b,'25px Arial','#b4cde4');
     text(37,823,'Δp процесса  '+num(r.dp/1000)+' кПа','23px monospace');
     text(37,860,'Δp сенсора   '+num(r.cell/1000)+' кПа','23px monospace','#b4cde4');
     text(520,848,num(r.i)+' мА','bold 48px Georgia','#63e6cb');
     g.fillStyle='#63e6cb';g.fillRect(0,893,t/28*800,7);
     return c.toDataURL('image/jpeg',.94).split(',')[1];
    }}""")
    encode=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-r',str(fps),'-vcodec','mjpeg','-i','-','-vf','fps=30,format=yuv420p','-c:v','libx264','-threads','2','-crf','17','-movflags','+faststart',sys.argv[1]],stdin=subprocess.PIPE)
    for i in range(fps*28):
        pic=page.evaluate('([t,dt])=>shot(t,dt)',[i/fps,1/fps])
        encode.stdin.write(base64.b64decode(pic))
        if i%fps==0:print(i//fps,flush=True)
    encode.stdin.close()
    assert encode.wait()==0
    browser.close()
