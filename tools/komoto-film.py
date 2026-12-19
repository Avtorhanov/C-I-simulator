"""Record a deterministic, silent 26-second bench walkthrough. Needs Chromium, Playwright and ffmpeg."""
import os,sys,subprocess,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
fps=int(os.getenv("FPS","12"))
out=Path(sys.argv[1] if len(sys.argv)>1 else 'KOMOTO.mp4')
with sync_playwright() as pw,tempfile.TemporaryDirectory() as td:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1024,'height':640})
    page.goto((ROOT/'units/komoto-lv/index.html').as_uri()+'?film=1')
    page.add_style_tag(content="""
    body{background:#0b1c2e}main{padding:0}header,nav,footer,.tools,#zoom,#modes,#legend,.command,.fault,.actions,#practice,#marks{display:none!important}
    .layout{display:grid;grid-template-columns:58% 42%;gap:0}#studio{border:0;border-radius:0;height:640px;padding:12px}
    aside{border:0;border-radius:0;padding:72px 32px;background:transparent}
    h1{font-size:26px;margin:9px 0 42px}.eyebrow{font-size:17px}strong{font-size:76px}.track{margin:18px 0 14px}
    .line{font-size:17px}#contacts{margin:16px 0;font-size:16px}
    #beat{position:absolute;bottom:70px;right:32px;width:365px;font-size:24px;line-height:1.32}
    #beat b{display:block;color:#4cdac6;font:600 16px monospace;margin-bottom:12px}
    #bar{height:4px;position:absolute;left:58%;bottom:0;background:#4cdac6}
    """)
    page.evaluate("""()=>{document.body.insertAdjacentHTML('beforeend','<div id="beat"></div><div id="bar"></div>');if(!machine.lab)throw Error('WebGL 2 required')}""")
    for n in range(26*fps):
        t=n/fps
        page.evaluate("""([t,dt])=>{
          const m=machine,r=t>=12,u=t-(r?12:0);
          if(!!m.state.rot!==r)m.select(r?'xzv':'lv');
          const s=m.state;
          let angle=(r?-.79:.78)+(r?1:-1)*.142*u, mode='solid', flat=false, title,sub;
          if(u<3){
            title=r?'02   /   2146-XZV-708':'01   /   2135-LV-301';
            sub=r?'Диск перекрывает проход. Есть подтверждение ZSC.':'При 12 мА шток находится на середине шкалы.';
          }else if(u<6.5){
            title=r?'Поворот вала':'Подъём штока';mode='cut';s.input=r?1:20;
            sub=r?'Поршень перемещает кулису. Диск поворачивается на 90°.':'Задание 20 мА. Мембрана поднимает шток и сжимает пружины.';
          }else if(u<9.5){
            flat=true;title=r?'Обрыв ZSO':'Потеря воздуха';s.fault=r?'limit':'air';
            sub=r?'Диск открыт. В цепи подтверждения открытия нет сигнала.':'Ток остался 20 мА. Пружины возвращают плунжер на седло.';
          }else{
            mode=r?'xray':'explode';title=r?'Возврат пружиной':'Узлы привода';
            if(r){s.fault='ok';s.input=0;if(s.x===0)sub='Диск закрыт. Положение подтверждено сигналом ZSC.'}
            sub=r?'После сброса давления диск закрывается. Следите за ZSC.':'Крышка, пружины, мембрана и шток в разнесённом виде.';
          }
          m.advance(dt);
          if(flat!==document.getElementById('gl').hidden)m.changeView(!flat);
          if(!flat){m.lab.view(angle,.19,1.04);m.mode(mode)}else m.render(true);
          document.querySelector('#beat').innerHTML='<b>'+title+'</b>'+sub;
          document.querySelector('#bar').style.width=t/26*42+'%';
        }""",[t,1/fps])
        page.screenshot(path=str(Path(td)/f'{n:04}.jpg'),type='jpeg',quality=94)
        if n%fps==0:print(f'{n//fps}/26', flush=True)
    browser.close()
    subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate',str(fps),'-i',str(Path(td)/'%04d.jpg'),'-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',str(out)],check=True)
