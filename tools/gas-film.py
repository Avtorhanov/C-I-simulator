"""Generate the 24 s silent demonstration from the offline build.
CHROMIUM_PATH=/path/to/chromium python3 tools/gas-film.py Gas.mp4
"""
import base64
import os
from pathlib import Path
import subprocess
import sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
fps = int(os.getenv('FPS', '15'))
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport=dict(width=1080, height=920))
    page.goto((root/'dist/gas.html').as_uri()+'?film=1')
    page.add_style_tag(content='#stage{height:542px;width:610px}')
    page.evaluate("""() => {
      const gl=document.getElementById('gl'),frame=document.createElement('canvas'),g=frame.getContext('2d');
      frame.width=720;frame.height=900;
      const scenes=['solid','cut','explode','solid'];
      const pictures=[];
      window.capture=(id,j)=>{
        gasShot(2,id,scenes[j],[.32,.04,1.08,-.28][j],.07,0,'ok');
        const c=document.createElement('canvas');c.width=gl.width;c.height=gl.height;
        c.getContext('2d').drawImage(gl,0,0);pictures.push(c);
        return c.toDataURL();
      };
      const d=document.getElementById('diagram2d');
      d.hidden=false;
      d.style.cssText='width:520px;height:500px';
      const text=(x,y,t,size,color='#e7f2ff',bold=true)=>{
        g.fillStyle=color;g.font=(bold?'bold ':'')+size+'px Arial,sans-serif';g.fillText(t,x,y,648);
      };
      const num=(x,n=1)=>x.toFixed(n).replace('.',',');
      window.shot=(t)=>{
        const dual=t>=12,u=t%12;
        const s=Gas.init(dual?'advant':'atom'),c=s.channels[0];
        const elapsed=Math.max(0,Math.min(5,u-6));
        c.input=50;Gas.step(s,elapsed*2);
        if(u>=11)c.fault='sensor';
        const r=Gas.observe(s),out=r.results[0];
        const bg=g.createRadialGradient(360,402,8,360,402,460);
        bg.addColorStop(0,'#1b3d58');bg.addColorStop(1,'#081421');
        g.fillStyle=bg;g.fillRect(0,0,720,900);
        const accent=dual?'#ffcd46':'#63bdff';
        text(36,48,'C&I   /   ГАЗОАНАЛИЗАТОРЫ       '+(dual?'02':'01')+'   /   02',19,accent);
        text(34,107,dual?'ЭРИС Advant 2':'АТОМ',48);
        text(530,104,dual?'IR + EC':'IR',29,accent);
        if(u<6){
          const j=Math.floor(u/2);
          g.drawImage(pictures[(dual?4:0)+j],55,125,610,542);
          text(36,743,['Сборка','Продольный разрез','Разнесённый вид'][j],34);
          const description=dual?
             ['Два канала в одном измерительном модуле','Слева IR, справа EC','Блок сенсоров и влагозащитная насадка']:
             ['Сенсор расположен под корпусом','Внизу видны сенсор и защитный фильтр','Крышка, электроника и Smart-сенсор'];
          text(36,793,description[j],25,'#b3c9df',false);
        }else{
          d.hidden=false;gasDiagram(d,s,r,true);g.drawImage(d,54,102,612,588);
          text(36,743,out.lost?'Нет связи с сенсором':'CH₄   '+num(c.pv)+' % НКПР',32);
          text(503,743,num(out.current,2)+' мА',32,'#52e3c6');
          text(36,793,out.lost?'Выход неисправности при сохранённом питании':
            'Вход 50 % НКПР     ·     T₉₀ = '+c.t90+' с     ·     время ×2',24,'#b3c9df',false);
        }
        g.fillStyle='#213950';g.fillRect(36,837,648,4);
        g.fillStyle=accent;g.fillRect(36,837,648*t/24,4);
        text(36,876,'Учебная конфигурация     /     C&I Simulator 0.9.0',18,'#8faec6',false);
        return frame.toDataURL('image/jpeg',.94).split(',')[1];
      };
    }""")
    for unit in ['atom', 'advant']:
        for j in range(4):
            data = page.evaluate('([id,j])=>capture(id,j)', [unit,j])
            if os.getenv('STILLS'):
                (Path(os.environ['STILLS'])/(unit+str(j)+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
            print(unit, j, flush=True)
    with subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate',str(fps),'-vcodec','mjpeg','-i','-',
        '-pix_fmt','yuv420p','-c:v','libx264','-threads','2','-preset','veryfast','-crf','17','-movflags','+faststart',sys.argv[1]],stdin=subprocess.PIPE) as ff:
        for i in range(24*fps):
            ff.stdin.write(base64.b64decode(page.evaluate('t=>shot(t)',i/fps)))
        ff.stdin.close()
        if ff.wait():
            raise SystemExit('ffmpeg failed')
    browser.close()
