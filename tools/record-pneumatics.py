"""Record actual standalone scenes with a fixed simulation clock. Requires Chromium, Playwright and ffmpeg.
Run npm run build first. Set CHROMIUM_PATH for a system installation.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import os,subprocess,sys

root=Path(__file__).resolve().parents[1]
target=Path(sys.argv[1]) if len(sys.argv)>1 else root/'dist'/'Pneumatics.mp4'
def record(f,screen,d):
    frame=0
    def take(t,action='',headline='',detail=''):
        nonlocal frame
        f.evaluate("""([title,note,js])=>{
            if(title)$('beat').innerText=title;
            if(note)$('note').innerText=note;
            if(js)eval(js);
            refresh(true);
            if(failed)throw Error('WebGL unavailable');
            $('name').innerText=m[0];
            $('tag').innerText=m[1];
            $('timebar').style.width=Math.min(100,100*window.clock/630)+'%';
        }""",[headline,detail,action])
        path=d/f'{frame:04}.jpg'
        screen.screenshot(path=path,type='jpeg',quality=96,timeout=60000)
        for i in range(1,t):
            os.link(path,d/f'{frame+i:04}.jpg')
        frame+=t
        f.evaluate('value=>window.clock=value',frame)
        if headline: print(frame,headline,flush=True)
    f.evaluate("""()=>{
      window.clock=0;
      document.head.insertAdjacentHTML('beforeend',`<style>
        html,body{overflow:hidden}main{padding:0 16px;max-width:none}
        header,nav,#views,#options,#feedback,#presets,aside,#explainNow{display:none!important}
        #headline{margin:25px 4px 21px}
        #headline div{font:600 13px system-ui;color:var(--fluid);display:flex;justify-content:space-between;letter-spacing:.7px}
        h1#name{margin:10px 0 0;font:800 27px system-ui;letter-spacing:-.8px}
        #scene{padding:10px 12px;border-radius:20px;min-height:470px}
        #stage{height:390px}#minimal{gap:10px}
        #footer{position:fixed;left:21px;right:21px;bottom:8px;min-height:166px;background:var(--bg);padding-top:10px}
        #beat{font:750 20px system-ui;letter-spacing:-.5px;color:var(--fluid)}
        #note{font:500 17px/1.54 system-ui;color:var(--muted);margin:7px 0 0}
        #timebar{background:var(--fluid);height:4px;margin:14px 0;width:2%}
        #hmi{margin:8px 0}#hmi #guide{font-size:13px}
      </style>`);
      document.querySelector('main').insertAdjacentHTML('afterbegin','<div id="headline"><div>C&amp;I SIMULATOR <span id="tag"></span></div><h1 id="name"></h1></div>');
      document.body.insertAdjacentHTML('beforeend','<div id="footer"><div id="timebar"></div><div id="beat"></div><p id="note"></p></div>');
      window.use=(k,v,show=false)=>{
        id=k;valve=['plug','disc','ball'].includes(id);m=meta[id];s=initial();
        Object.assign($('drive'),{min:m[4],max:m[5],step:m[6],value:s.cmd});
        solve(s,0);labels=show;toView(v)
      }
    }""")
    take(34,"use('plug','solid')","01   /   Линейный ход","Под мембранным приводом расположен плунжер. Он перемещается вместе со штоком.")
    take(32,"use('disc','solid')","02   /   Поворот диска","Поршень и кулиса поворачивают вал дискового затвора.")
    take(31,"use('ball','solid')","03   /   Отсечной кран","Две рейки вращают шестерню. Через муфту вал поворачивает шар.")
    take(20,"toView('cut');labels=true;change(90);step(1.2)","04   /   Полное открытие","В разрезе виден сквозной канал. Пружины привода сжаты.")
    take(12,"toView('diagram');change(0)","05   /   Остановка потока","Проход сужается. Когда отверстия перестанут перекрываться, метки потока исчезнут.")
    for _ in range(20): take(4,'step(.039)')
    take(18,'step(2)')
    take(20,"use('plug','cut',true);change(30);step(.75)","06   /   Через седло","Перегородка разделяет две полости. Поток проходит под приподнятым плунжером.")
    for i in range(7):take(7,f"labels=false;lab.view({.32-.072*i},.06,{1.3+i*.19},{-.11-.022*i});step(.06)")
    take(36,"use('booster','cut',true);change(6);step(.15)","07   /   Усилитель расхода","Сигнал SIG выше давления OUT. Мембраны открывают впуск из линии SUP.")
    take(34,"step(2.2);change(0);step(.11);lab.view(.14,.07,1.2,-.013)","08   /   Сброс","Давление на выходе выше сигнала. Воздух проходит через полый толкатель к выхлопу EXH.")
    take(38,"use('asd','cut',true);change(20);step(.13)","09   /   Позиционер","Двигатель управляет пилотом. Магнитный датчик измеряет угол вала.")
    take(30,"labels=false;toView('explode')","10   /   Под крышкой","Разнесённый вид позволяет отдельно рассмотреть плату, датчик и пневмореле.")
    take(24,"toView('hmi');startJob('hart');H.safe=H.offline=true","11   /   Клавиатура ASD","На учебном стенде отключаем обмен HART и через меню меняем адрес с 05 на 00.")
    for key in 'MEEDEEUUE'+'D'*7+'E'+'D'*5+'E':
        take(5,"document.querySelectorAll('[data-key]').forEach(b=>b.classList.toggle('down',b.dataset.key==='"+key+"'));key('"+key+"')")
    take(44,"document.querySelectorAll('[data-key]').forEach(b=>b.classList.remove('down'));step(2);tickPanel();if(!H.done)throw Error('HART')","12   /   Адрес 00","Тренажёр проверил действия и подтвердил результат после перезапуска.")
    print('Frames',frame,flush=True)
with TemporaryDirectory() as folder, sync_playwright() as api:
    browser=api.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    screen=browser.new_page(viewport={'width':450,'height':800},is_mobile=True,has_touch=True)
    screen.add_init_script('window.requestAnimationFrame=()=>1')
    screen.goto((root/'dist'/'CI-Simulator.html').as_uri()+'#asd')
    f=screen.locator('iframe').element_handle().content_frame()
    f.wait_for_function("typeof toView==='function'&&typeof H==='object'",polling=100)
    record(f,screen,Path(folder))
    browser.close()
    subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate','24','-i',folder+'/%04d.jpg','-vf','scale=720:1280:flags=lanczos','-c:v','libx264','-threads','3','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart',str(target)],check=True)
