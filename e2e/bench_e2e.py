"""Проверка каталога, офлайн-режима, практики и автономных сборок."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess
import sys
import threading
import time
from playwright.sync_api import sync_playwright

FALLBACK = os.getenv('TEST_2D') == '1'
ROOT = Path(__file__).resolve().parents[1]
ITEMS = json.loads((ROOT / 'units/index.json').read_text())
# Каждый стенд проверяет отдельный процесс (E2E_TASK), их запускает main(). COMMON — каталог, баннер, автономные страницы.
COMMON='общее'
TASK=os.getenv('E2E_TASK')
# Наряд самый долгий, поэтому идёт тремя проверками: naryad:coil — заявка от начала до сдачи, naryad:quiet — неверные пути и связь с АСУ ТП, naryad:travel — вторая заявка на 10-FV-104 и переход между комплексами.
TODO=[x for x in ITEMS if x['id']==(TASK or '').split(':')[0]]
# У Trex 100 уроков, каждый идёт в темпе прибора: trex:base — сам стенд и разделы 1–6, trex:644 — экран урока и раздел 7, trex:clone — копирование настроек и ТЭКФЛЕКС, разделы 8 и 9, trex:tmass — расходомер, раздел 10, trex:a9 — уровнемеры ADL9 и AML9, разделы 11 и 12. Стенд расходомера: tmass:stand — всё, кроме уроков, tmass:lessons — 14 уроков.
PARTS={'naryad':['naryad:coil','naryad:quiet','naryad:travel'],'trex':['trex:base','trex:644','trex:clone','trex:tmass','trex:a9'],'tmass':['tmass:stand','tmass:lessons']}
CHECKS=[COMMON]+[k for x in ITEMS for k in PARTS.get(x['id'],[x['id']])]
# Примерная длительность в секундах: нужна только для порядка запуска.
SECONDS={'naryad:coil':340,'naryad:quiet':160,'naryad:travel':300,'3051CD':121,'dp-level':150,'trex':120,'5300':112,'esd-ball-rp':110,'globe-manual':90,'tekflex':86,'adl9':210,'aml9':200,'trex:base':180,'trex:a9':90,'tt644':120,'tmass:stand':110,'tmass:lessons':130,'3051CFP':84,'3051CFC':79,'atom':75,'общее':73,'dgs':66,'polytron':90,'3051CFA':64,'advant':63}
UNITS = ['komoto-lv','komoto-xzv','esd-ball-rp']

# Видеокарты в тестовом браузере нет: кадр 3D рисует процессор, 50–150 мс, и всё остальное ждёт его.
# Проверки пиксели экрана не читают, поэтому на экран рисуем не чаще раза в секунду и одного кадра из 30: на слабой машине кадр сам длится дольше секунды. Расчёт, анимация и камера идут
# каждый кадр, рисование в текстуру (по нему наряд узнаёт деталь под пальцем) не трогаем. E2E_FRAMES=all — рисовать всё.
SPARSE="""(()=>{
 const P=WebGL2RenderingContext.prototype,state=new WeakMap(),of=g=>{let s=state.get(g);if(!s)state.set(g,s={screen:true,frame:-1,draw:true,last:-1e9,skipped:1e9});return s};
 const bind=P.bindFramebuffer;
 P.bindFramebuffer=function(target,fb){if(target!==this.READ_FRAMEBUFFER)of(this).screen=!fb;return bind.call(this,target,fb)};
 const skip=g=>{
  const s=of(g);if(!s.screen)return false;
  const t=document.timeline.currentTime;
  if(t!==s.frame){s.frame=t;s.draw=t-s.last>=1000&&s.skipped>=30;if(s.draw){s.last=t;s.skipped=0}else s.skipped++}
  return !s.draw};
 for(const name of ['clear','drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements']){
  const own=P[name];P[name]=function(...a){if(!skip(this))return own.apply(this,a)}}
})()"""

QUIT='#lessonBar [aria-label="Закончить урок"]'
def lesson(page,job):
    """Урок открывается значком книги в шапке."""
    page.click('#bookBtn')
    page.click(f'[data-job="{job}"]')
    page.wait_for_selector('.courseList[open]',state='detached')

def tabs(page):
    """Единый экран (core/frame.js): click, select_option и fill сами открывают раздел, где лежит элемент, как это сделал бы человек.
    Кнопки разделов настоящими касаниями проверяет screen()."""
    def wrap(name):
        raw=getattr(page,name)
        def act(selector,*a,**k):
            e=page.query_selector(selector) if page.evaluate('!!document.body?.classList.contains("fr")') else None
            if e:
                e.evaluate('e=>e.offsetWidth>0||CIFrame.reveal(e)')
            return raw(selector,*a,**k)
        setattr(page,name,act)
    for name in ('click','select_option','fill'):
        wrap(name)

def openin(lab,selector):
    """То же внутри автономной страницы (frame_locator)."""
    e=lab.locator(selector).first
    e.evaluate('e=>window.CIFrame&&(e.offsetWidth>0||CIFrame.reveal(e))')
    return e

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def nested(page):
    # Полный стенд узла поверх сборки: сборка стоит, возврат в ту же точку, одна запись истории на все узлы.
    lab=page.frame_locator('#nest iframe')
    def ready(name):
        page.wait_for_selector('#nest iframe.ready')
        lab.locator('.modelPicker summary').wait_for()
        page.wait_for_function("t=>document.querySelector('#nest iframe').contentDocument.querySelector('#device').textContent===t",arg=name)
        assert page.evaluate("document.querySelector('#nest iframe').contentDocument.documentElement.scrollWidth<=innerWidth"),name
    address,before=page.url,page.text_content('#actual')
    for part,name in (('fr','Фильтр-редуктор'),('booster','Усилитель расхода'),('asd','Позиционер'),('sov','Соленоид 3/2 НЗ')):
        page.click(f'[data-part="{part}"]')
        ready(name)
        if part=='asd':
            assert lab.locator('#model').text_content()=='ASD-5000'
        if part=='fr':
            assert lab.locator('#out').text_content()=='4,5 бар'
            assert lab.locator('#gl').is_visible() != FALLBACK
            clock=page.evaluate("document.querySelector('#clock').textContent")
            page.wait_for_timeout(500)
            assert clock==page.evaluate("document.querySelector('#clock').textContent")
            lab.locator('.modelPicker summary').click()
            lab.locator('#tabs button',has_text='AVB').click()
            ready('Усилитель расхода')
            page.go_back()
        else:
            lab.locator('.back').click()
        page.wait_for_selector('#nest',state='detached')
        assert page.url==address and page.text_content('#actual')==before
        page.wait_for_function('!history.state')
    page.click('[data-q="two"]')
    for node,name in (('booster','Усилитель расхода'),('act','Шаровой кран')):
        x,y=page.evaluate("n=>{const r=document.querySelector('#scheme [data-stand='+n+']').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}",node)
        page.touchscreen.tap(x,y)
        ready(name)
        lab.locator('.back').click()
        page.wait_for_selector('#nest',state='detached')
    page.click('[data-q="solid"]')

def komoto(page, unit):
    tag={'komoto-lv':'lv','komoto-xzv':'xzv','esd-ball-rp':'esd'}[unit]
    assert page.is_disabled('#three') == FALLBACK
    page.click('#miniPause')
    before=page.text_content('#actual')
    page.click('[data-q="two"]')
    if tag=='esd':
        assert page.is_visible('#scheme')
        page.click('#kin')
        assert page.is_visible('#kinetic') and page.is_visible('#ball')
        page.click('#kin')
    else:
        assert page.is_visible('#scheme') and page.is_visible({'lv':'#rod','xzv':'#disc'}[tag])
    if not FALLBACK:
        page.click('[data-q="solid"]')
        assert page.is_visible('#gl') and before==page.text_content('#actual')
        for mode in ('cut','xray','explode','solid'):
            page.click(f'[data-q="{mode}"]')
        details(page,{'lv':'Шток с плунжером','xzv':'Диск с валом','esd':'Шар со штоком'}[tag])
        if tag=='esd':
            for part in ('Муфта с прорезью','Индикатор БКВ','Позиционер'):
                details(page,part)
        dismantle(page)
    page.click('#miniPause')
    if tag=='esd' and not FALLBACK:
        nested(page)
        for part in ('fr','booster','asd','sov','lsb'):
            page.select_option('#inChain',part)
            assert page.is_hidden('#nest')
        page.click('[data-part="angle"]')
        page.click('#pilot')
        page.wait_for_function("document.querySelector('#esdData').textContent.includes('закрыт')",timeout=45000)
        page.click('[data-part=""]')
        page.click('#bookBtn')
        page.click('[data-job="seq1"]')
        assert page.is_visible('#cap')
        for _ in range(3):
            page.click('#capNext')
        page.click(QUIT)
        assert page.is_hidden('#cap')
    if tag=='esd' and not FALLBACK:
        assert page.is_enabled('#three'),'3D отключилось по ходу проверки'
        esd_positioner(page)
    page.click('[data-q="two"]')
    lesson(page,'practice')
    def send(v):
        if tag=='esd':
            page.click('#increase' if v else '#decrease')
        elif tag=='lv':
            page.fill('#demand',str(v))
        else:
            page.click(f'[data-set="{v}"]')
    def wait(t):
        page.wait_for_function("t=>document.querySelector('#task').innerText.includes(t)",arg=t,timeout=45000)
    if tag=='esd':
        send(1)
        wait('2 / 4')
        page.click('#pst')
        wait('3 / 4')
        page.click('#paz')
        wait('4 / 4')
        assert 'ПАЗ сработала' in page.text_content('#alarms')
        page.select_option('#fault','camShift')
        page.wait_for_function("document.querySelector('#finfo').textContent.includes('Признаки')")
        page.select_option('#fault','ok')
        # Сброс ПАЗ снимает команду РСУ: кран закрыт до новой команды «Открыть».
        page.click('#paz')
        page.wait_for_function("document.querySelector('[data-set=\"0\"]').getAttribute('aria-pressed')==='true'&&document.querySelector('#requested').textContent==='Закрыть'")
        assert page.text_content('#pst')=='PST 15 %'
    elif tag=='xzv':
        send(1)
        wait('2 / 4')
        page.select_option('#fault','limit')
        wait('3 / 4')
        assert page.text_content('#actual')=='90,0' and page.text_content('#opened').endswith('0')
        page.select_option('#fault','ok')
        send(0)
        wait('4 / 4')
        page.select_option('#fault','sov')
        send(1)
    else:
        for i,v in enumerate([4,12,20]):
            send(v)
            wait(str(i+2)+' / 4')
        page.select_option('#fault','air')
    wait('пройдена')
    page.click('#miniPause')
    t=page.text_content('#clock')
    page.wait_for_timeout(300)
    assert t==page.text_content('#clock')
    with page.expect_download() as data:
        page.click('#csv')
    rows=data.value.path().read_text(encoding='utf-8-sig').splitlines()
    assert len(rows)>10 and all(len(row.split(';'))==6 for row in rows)
    page.click(QUIT)
    page.wait_for_selector('#lessonBar',state='hidden')
    assert page.is_hidden('#task')

def moved(page,to,sel='#actual'):
    page.wait_for_function("([q,a,b])=>{const v=parseFloat(document.querySelector(q).textContent.replace(',','.'));return v>=a&&v<=b}",arg=[sel,*to],timeout=60000)

def dock_fits(page):
    """Открытый позиционер: четыре кнопки под пальцем. В 3D это клавиши самой модели, без WebGL — панель под схемой."""
    was=page.viewport_size
    for w,h in [(360,640),(390,844),(412,915),(430,932),(844,390),(1280,800)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.wait_for_timeout(250)
        if FALLBACK:
            bad=page.evaluate("""()=>{const d=document.querySelector('#hmi').getBoundingClientRect(),bad=[];
              if(document.documentElement.scrollWidth>innerWidth)bad.push('прокрутка вбок');
              for(const e of document.querySelectorAll('#hmi [data-key],#hmi .fpLcd')){const r=e.getBoundingClientRect();
                if(r.left<d.left-1||r.right>d.right+1||r.top<d.top-1||r.bottom>d.bottom+1||r.bottom>innerHeight||r.right>innerWidth)bad.push('не помещается '+(e.dataset.key||'ЖК'));
                if(e.dataset.key&&(r.height<40||r.width<26))bad.push('мелкая кнопка '+e.dataset.key+' '+r.width+'×'+r.height)}
              return bad}""")
        else:
            page.evaluate('PosKeys.last.aim()')
            still(page)
            bad=page.evaluate("""()=>{const s=PosKeys.last.spots(),bad=[];
              if(document.documentElement.scrollWidth>innerWidth)bad.push('прокрутка вбок');
              if(s.length!==4)bad.push('кнопок '+s.length);
              for(const p of s)if(document.elementFromPoint(p.x,p.y)?.tagName!=='CANVAS')bad.push('закрыта '+p.k);
              for(let i=1;i<s.length;i++)if(Math.hypot(s[i].x-s[i-1].x,s[i].y-s[i-1].y)<(innerHeight<500?20:24))bad.push('тесно '+s[i].k+' '+(s[i].x-s[i-1].x));
              return bad}""")
        assert not bad,(w,h,bad)
    page.set_viewport_size(was)
    page.wait_for_timeout(250)
    if not FALLBACK:
        page.evaluate('PosKeys.last.aim()')
        still(page)

def still(page):
    """Камера долетела: клавиши стоят на месте."""
    was=None
    for _ in range(40):
        page.wait_for_timeout(250)
        seen=page.evaluate('JSON.stringify(PosKeys.last.spots().map(p=>[Math.round(p.x),Math.round(p.y)]))')
        if seen==was and seen!='[]':
            return
        was=seen
    raise AssertionError('камера не остановилась: '+str(was))

def steady(page):
    """Камера и холст стоят на месте: между замерами не меньше двух кадров, иначе касание уйдёт мимо детали."""
    page.evaluate("""async()=>{
      const frame=()=>new Promise(r=>requestAnimationFrame(r)),rest=()=>new Promise(r=>setTimeout(r,250));
      const seen=()=>{const b=document.querySelector('#view canvas,#gl').getBoundingClientRect();return JSON.stringify([b.x,b.y,b.width,b.height,MachineKit.viewer.rig.get()],(k,v)=>typeof v==='number'?+v.toFixed(3):v)};
      for(let was='',n=0,i=0;n<3&&i<160;i++){await rest();await frame();await frame();const now=seen();n=now===was?n+1:0;was=now}}""")

def poskey(page,key,delay=0):
    """Нажатие кнопки позиционера: касание клавиши на модели, без WebGL — кнопка панели."""
    if FALLBACK:
        page.click(f'#hmi [data-key="{key}"]',delay=delay)
        return
    at=page.evaluate('k=>PosKeys.last.spots().find(p=>p.k===k)',key)
    assert at,key
    page.mouse.click(at['x'],at['y'],delay=delay)

def poshold(page,key,ready):
    """Удержание кнопки, пока условие не выполнится: на медленной машине 3 с удержания засчитываются позже."""
    if FALLBACK:
        page.hover(f'#hmi [data-key="{key}"]')
    else:
        at=page.evaluate('k=>PosKeys.last.spots().find(p=>p.k===k)',key)
        assert at,key
        page.mouse.move(at['x'],at['y'])
    page.mouse.down()
    page.wait_for_function(ready)
    page.mouse.up()

def esd_positioner(page):
    """Крышка позиционера открыта: режим MANUAL ведёт кран с кнопок, ход виден на ЖК и в сцене."""
    # Прерванный сценарий мог оставить сработавшую ПАЗ.
    page.evaluate("document.querySelector('#reset').click()")
    page.evaluate("CIFrame.open('view')")
    page.click('#increase',force=True) if page.is_visible('#increase') else page.evaluate("document.querySelector('[data-set=\"1\"]').click()")
    moved(page,(89,90))
    # На схеме панель прибора стоит под ней.
    page.click('[data-q="two"]')
    page.click('#lid')
    page.wait_for_selector('#dock:not(.bare) #hmi.mini')
    page.click('#hmi .npBack')
    page.wait_for_selector('#dock',state='hidden')
    page.click('[data-q="solid"]')
    if not FALLBACK:
        open_lid(page,'asd')
    page.click('#lid')
    page.wait_for_selector('#dock:not([hidden])',state='attached')
    dock_fits(page)
    # Mo → LOCK → OFF, затем MANUAL.
    for k in 'MEEDEUUUE':
        poskey(page,k)
    page.wait_for_timeout(300)
    poskey(page,'D',2500)
    moved(page,(0,86))
    lcd,deg=page.evaluate("[parseFloat(document.querySelector('#hmi #digits').textContent),parseFloat(document.querySelector('#actual').textContent.replace(',','.'))]")
    assert abs(lcd-deg/.9)<8,(lcd,deg)
    if not FALLBACK:
        # Сдвиг пальца по клавише поворачивает камеру и ничего не нажимает.
        at,mode=page.evaluate("[PosKeys.last.spots()[0],document.querySelector('#legendLCD').textContent]")
        page.mouse.move(at['x'],at['y'])
        page.mouse.down()
        page.mouse.move(at['x']+90,at['y'],steps=6)
        page.mouse.up()
        page.wait_for_timeout(500)
        turned=page.evaluate("[PosKeys.last.spots()[0],document.querySelector('#legendLCD').textContent]")
        assert abs(turned[0]['x']-at['x'])>3 and turned[1]==mode,(at,turned,mode)
        assert page.is_visible('.fRead')
    page.click('#lid')
    page.wait_for_selector('#dock',state='hidden')
    page.click('#reset') if page.is_visible('#reset') else page.evaluate("document.querySelector('#reset').click()")
    page.evaluate("CIFrame.open('view')")

def double(page,x,y):
    """Двойное касание. Время касаний задаём сами: на медленной машине второе иначе опаздывает."""
    cdp=page.context.new_cdp_session(page)
    at=time.time()
    for shift,kind in ((0,'mousePressed'),(.05,'mouseReleased'),(.2,'mousePressed'),(.25,'mouseReleased')):
        cdp.send('Input.dispatchMouseEvent',{'type':kind,'x':x,'y':y,'button':'left','buttons':1 if kind=='mousePressed' else 0,'clickCount':1,'timestamp':at+shift})
    cdp.detach()

def twice_touch(page,x,y):
    """Двойное касание пальцем. Время касаний задаём сами: на медленной машине второе иначе опаздывает."""
    cdp=page.context.new_cdp_session(page)
    at=time.time()
    for shift,kind in ((0,'touchStart'),(.05,'touchEnd'),(.2,'touchStart'),(.25,'touchEnd')):
        cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y}] if kind=='touchStart' else [],'timestamp':at+shift})
    cdp.detach()

# Точка на ободе штурвала слева (−1) или справа (+1) от его середины, как её видит человек.
RIM="""([side,wheel,camera,canvas])=>{const T=THREE,w=eval(wheel),c=eval(camera),k=eval(canvas),b=k.getBoundingClientRect(),r=new T.Vector3().setFromMatrixColumn(c.matrixWorld,0);r.y=0;r.normalize();
 const p=w.localToWorld(new T.Vector3(0,676,0)).addScaledVector(r,.09*side).project(c);return [b.left+(p.x+1)*b.width/2,b.top+(1-p.y)*b.height/2]}"""

def wheel_turns(page):
    """Штурвал пальцем: 25 % за двойное касание, до 0 %, потом обратно до 100 %. Сторона и вид не важны, стрелок и надписей нет."""
    page.evaluate("document.querySelector('#reset').click();CIFrame.open('view');ManualStand.lab.home()")
    state="[ManualStand.s.wheel,ManualStand.lab.wheel().rotation.y,ManualStand.lab.wheel().position.y]"
    hint=lambda:page.evaluate("document.querySelector('.wheelHint').className.replace('wheelHint','').trim()")
    def turn(want,side=1):
        """Колесо сверху идёт по часовой, когда клапан закрывают, и опускается."""
        was=page.evaluate(state)
        twice_touch(page,*page.evaluate(RIM,[side,'ManualStand.lab.wheel()','ManualStand.lab.camera','ManualStand.lab.canvas']))
        page.wait_for_function('w=>ManualStand.s.wheelTo===w&&Math.abs(ManualStand.s.wheel-w)<.001',arg=want)
        page.wait_for_function('w=>Math.abs(ManualStand.lab.wheel().position.y-30*(w-1))<.05',arg=want)
        now=page.evaluate(state)
        way=1 if want>was[0] else -1
        assert (now[1]-was[1])*way>6 and (now[2]-was[2])*way>7,(want,was,now)
        page.wait_for_timeout(300)
    look=lambda *v:(page.evaluate('v=>ManualStand.lab.view(...v)',list(v)),page.wait_for_timeout(500))
    page.wait_for_timeout(600)
    assert hint()=='' and page.locator('.wheelHint b,.wheelHint i,.wheelHint small,#wheelBox').count()==0
    # Пока идёт — бледное число, остановился — погасло.
    twice_touch(page,*page.evaluate(RIM,[1,'ManualStand.lab.wheel()','ManualStand.lab.camera','ManualStand.lab.canvas']))
    page.wait_for_selector('.wheelHint.dim')
    page.wait_for_function("ManualStand.s.wheel===.75&&document.querySelector('.wheelHint').className.trim()==='wheelHint'")
    assert page.text_content('.wheelHint')=='Дублёр 75 %'
    for n,want in enumerate((.5,.25,0,.25,.5,.75,1)): turn(want,1 if n%2 else -1)
    marks=iter([.75,.5,.25,0,.25,.5,.75,1]*2)
    for mode in ('cut','xray','explode','solid'):
        page.evaluate("m=>document.querySelector(`[data-q=\"${m}\"]`).click()",mode)
        page.wait_for_timeout(1500)
        turn(next(marks));turn(next(marks))
    # Сбоку, сзади, сверху, вплотную.
    for view in ((1.57,.1,1),(3.1,.13,1),(-1.2,1.2,1),(.2,.35,2.4,.28)):
        look(*view)
        turn(next(marks));turn(next(marks))
    # После щипка экран чистый: первое касание возвращает кнопки и считается первым из двух.
    page.evaluate('ManualStand.lab.home()')
    page.wait_for_timeout(500)
    pinch(page,True)
    page.wait_for_function("document.body.classList.contains('fClean')")
    look(.2,.35,2,.28)
    turn(.75)
    # Штурвал выделен — положение видно, подсветка гаснет за секунду, название остаётся.
    page.evaluate("ManualStand.lab.home();ManualStand.lab.inspector.choose('Штурвал')")
    page.wait_for_selector('.wheelHint.on')
    assert page.text_content('.wheelHint')=='Дублёр 75 %'
    flash_fades(page,'ManualStand.lab.inspector')
    for w in (360,412,430,390):
        page.set_viewport_size(dict(width=w,height=844))
        page.wait_for_timeout(300)
        assert page.evaluate("(()=>{const r=document.querySelector('.wheelHint').getBoundingClientRect();return document.documentElement.scrollWidth<=innerWidth&&r.left>=0&&r.right<=innerWidth})()"),w
    page.evaluate("document.querySelector('#reset').click()")

def flash_fades(page,inspector):
    """Выделение: сразу ярко-синее, через секунду его нет, а плашка с названием осталась."""
    seen=page.evaluate("""async inspector=>{const it=eval(inspector),wait=ms=>new Promise(r=>setTimeout(r,ms)),list=[];
      it.choose(it.items()[0].name);const t=performance.now();while(it.flash>0&&performance.now()-t<8000){list.push(it.flash);await wait(50)}
      return [list[0],list.every((v,i)=>!i||v<=list[i-1]),performance.now()-t,!document.querySelector('.partPick').hidden]}""",inspector)
    assert seen[0]>.5 and seen[1] and 900<seen[2]<4000 and seen[3],seen

def open_lid(page,x):
    """Крышка позиционера снята в «Разрезе», «Рентгене» и «Разобрать»: больше ничего не снято, прибор и кнопки работают."""
    near="()=>{const s=PosKeys.last.spots();return s.length===4&&Math.hypot(s[1].x-s[0].x,s[1].y-s[0].y)>20}"
    def works():
        """Клавиша на модели нажимается: MODE у ASD и UP у TS800 меняют экран."""
        page.wait_for_selector('#dock:not([hidden])',state='attached')
        page.wait_for_function(near)
        still(page)
        was=page.evaluate("document.querySelector('#hmi').textContent")
        poskey(page,'M' if x=='asd' else 'U')
        page.wait_for_function("t=>document.querySelector('#hmi').textContent!==t",arg=was)
    def close():
        page.evaluate("document.querySelector('#lid').click()")
        page.wait_for_selector('#dock',state='hidden')
        page.evaluate("CIFrame.open('view')")
    # Порты по РЭ: питание у нижнего порта, выход выше.
    had=page.get_attribute('[data-q="labels"]','aria-pressed')=='true'
    if not had:
        page.evaluate("document.querySelector('[data-q=\"labels\"]').click()")
    page.wait_for_function("['SUP · питание','OUT · выход'].every(t=>[...document.querySelectorAll('#marks span')].some(e=>e.textContent===t&&e.offsetWidth))")
    if not had:
        page.evaluate("document.querySelector('[data-q=\"labels\"]').click()")
    for mode in ('cut','xray'):
        page.evaluate("m=>document.querySelector(`[data-q=\"${m}\"]`).click()",mode)
        page.click('#lid')
        works()
        assert page.get_attribute(f'[data-q="{mode}"]','aria-pressed')=='true'
        close()
    page.evaluate("document.querySelector('[data-q=\"solid\"]').click();CIFrame.open('take')")
    page.click('[data-q="dismantle"]')
    page.click('.dmPanel [data-d="next"]')
    works()
    assert page.evaluate("[...__dismantle.taken,__dismantle.cold].join()")=='cover,false'
    # У 10-FV-104 следом снимается крышка БКВ, прибор и тогда работает.
    if x=='ts800':
        page.click('.dmPanel [data-d="next"]')
        page.wait_for_function("[...__dismantle.taken,__dismantle.cold].join()==='cover,bkvLid,false'&&!__dismantle.active&&ManualStand.s.bkvLid===1")
    # Сняли ещё что-то: воздуха и питания нет, экран погас, кнопки не жмутся. Вернули — прибор снова работает.
    page.click('.dmPanel [data-d="next"]')
    page.wait_for_function('__dismantle.cold&&!__dismantle.active')
    page.wait_for_selector('#dock',state='hidden')
    assert page.evaluate('!PosKeys.last.spots().length')
    page.click('.dmPanel [data-d="back"]')
    page.wait_for_function('!__dismantle.cold&&!__dismantle.active')
    works()
    if x=='ts800':
        page.click('.dmPanel [data-d="back"]')
        page.wait_for_function("__dismantle.taken.join()==='cover'&&!__dismantle.active&&ManualStand.s.bkvLid===0")
    page.click('.dmPanel [data-d="back"]')
    page.wait_for_function('!__dismantle.taken.length&&!__dismantle.active')
    page.wait_for_selector('#dock',state='hidden')
    page.click('.dmPanel [data-d="close"]')
    page.evaluate("CIFrame.open('view')")

def bkv_lid(page):
    """Крышка БКВ снимается на месте: клапан ходит, контакты переключаются, детали под крышкой выбираются, остальное не снято."""
    # Три отказа БКВ подряд, пока крышка ещё едет: она всё равно открывается до конца, а сброс её закрывает.
    for fault in ('bkvC','bkvO','bkvWire'):
        page.evaluate("v=>{const f=document.querySelector('#fault');f.value=v;f.dispatchEvent(new Event('change'))}",fault)
        page.wait_for_timeout(350)
    page.wait_for_function('ManualStand.s.bkvLid===1')
    page.evaluate("document.querySelector('#reset').click();CIFrame.open('view')")
    assert page.evaluate('ManualStand.s.bkvLid')==0
    page.click('#lidBkv')
    page.wait_for_function("ManualStand.s.bkvLid===1&&!document.querySelector('#bkvRead').hidden")
    assert not page.evaluate('__dismantle.cold')
    on="[...document.querySelectorAll('#bkvRead .on')].map(e=>e.textContent.slice(0,3)).join()"
    for mA,want in ((20,'1–2,5–6'),(4,'2–3,4–5')):
        page.evaluate("v=>{const l=document.querySelector('#loop');l.value=v;l.dispatchEvent(new Event('input'))}",mA)
        page.wait_for_function(f"w=>{on}===w",arg=want)
    steady(page)
    # Касание попадает в деталь под крышкой.
    names=page.evaluate("""()=>{const c=document.querySelector('#gl'),b=c.getBoundingClientRect(),i=ManualStand.lab.inspector,out=new Set();
      for(let y=b.top+100;y<b.bottom-100;y+=14)for(let x=b.left+20;x<b.right-20;x+=14){if(document.elementFromPoint(x,y)!==c)continue;
        const o={clientX:x,clientY:y,pointerId:1,isPrimary:true,bubbles:true,button:0};c.dispatchEvent(new PointerEvent('pointerdown',o));c.dispatchEvent(new PointerEvent('pointerup',o));if(i.chosen)out.add(i.chosen.name)}
      i.clear();return [...out]}""")
    assert {'Вал БКВ','Кулачок «Открыто» БКВ','Клеммник БКВ','Выключатель «Открыто» БКВ'}<=set(names),names
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    # Начинка разбирается на месте: комплекс собран, клапан ходит, жилы и кабель снимаются отдельными шагами.
    page.evaluate("CIFrame.open('take')")
    page.click('[data-q="dismantle"]')
    assert page.evaluate('__dismantle.plan.id')=='manual-bkv'
    page.evaluate("__dismantle.take('b.board')")
    page.wait_for_function("__dismantle.off('b.board')&&!__dismantle.active",timeout=60000)
    page.evaluate("__dismantle.take('leads')")
    page.wait_for_function("__dismantle.off('leads')&&__dismantle.off('cores')&&!__dismantle.active",timeout=60000)
    page.evaluate("()=>{const l=document.querySelector('#loop');l.value=20;l.dispatchEvent(new Event('input'))}")
    moved(page,(99,100))
    assert not page.evaluate('ManualStand.s.bare')
    # Крышку закрыли: сначала всё вернулось в корпус, план снова у комплекса.
    page.evaluate("document.querySelector('#lidBkv').click()")
    page.wait_for_function("ManualStand.s.bkvLid===0&&!__dismantle.active&&__dismantle.plan.id==='manual'&&!__dismantle.taken.length",timeout=60000)
    page.click('.dmPanel [data-d="close"]')
    # Отказ под крышкой: стенд снял её сам, кулачок вернули — отказ снят.
    page.select_option('#fault','bkvO')
    page.wait_for_function("ManualStand.s.bkvLid===1")
    page.evaluate("()=>{const l=document.querySelector('#camO');l.value=86;l.dispatchEvent(new Event('input'))}")
    page.wait_for_function("ManualStand.s.fault==='ok'&&document.querySelector('#fault').value==='ok'")
    page.evaluate("document.querySelector('#lidBkv').click()")
    page.wait_for_function("ManualStand.s.bkvLid===0&&document.querySelector('#bkvRead').hidden")
    page.evaluate("document.querySelector('#reset').click();CIFrame.open('view')")

def root_valve(page):
    """Коренной вентиль перед ФР крутится двойным касанием: закрыт — клапан закрывается, открыт — возвращается."""
    page.evaluate("CIFrame.open('view')")
    page.evaluate("document.querySelector('#home').click()")
    page.wait_for_timeout(900)
    def twice():
        at=page.evaluate("""()=>{const c=document.querySelector('#gl'),b=c.getBoundingClientRect(),l=ManualStand.lab,hit=[];
          for(let y=b.top+50;y<b.bottom-10;y+=4)for(let x=b.left+4;x<b.right-4;x+=4)if(document.elementFromPoint(x,y)===c&&l.gripAt({clientX:x,clientY:y})==='air')hit.push([x,y]);
          return hit[hit.length>>1]}""")
        assert at,'вентиль не под пальцем'
        double(page,*at)
    twice()
    page.wait_for_function("document.querySelector('#status').textContent.includes('вентиль закрыт')")
    moved(page,(0,1))
    page.wait_for_timeout(900)
    twice()
    moved(page,(49,51))

def manual_complex(page):
    """Клапан с ручным дублёром: ФР, сигнал, штурвал только двойным касанием, позиционер с открытой крышкой."""
    assert page.is_disabled('#three')==FALLBACK
    page.evaluate("CIFrame.open('ctl')")
    page.fill('#loop','20')
    moved(page,(99,100))
    page.fill('#drive','4.4')
    moved(page,(0,70))
    page.wait_for_function("document.querySelector('#status').textContent.includes('Не хватает')")
    page.fill('#drive','5')
    moved(page,(99,100))
    page.evaluate("CIFrame.open('view')")
    if not FALLBACK:
        page.click('[data-q="solid"]')
        # Штурвала в разделах нет: крутится только касанием на клапане.
        find="""()=>{const c=document.querySelector('#gl'),b=c.getBoundingClientRect(),l=ManualStand.lab,hit=[];
          for(let y=b.top+50;y<b.top+b.height*.5;y+=5)for(let x=b.left+20;x<b.right-20;x+=5)if(document.elementFromPoint(x,y)===c&&l.gripAt({clientX:x,clientY:y})==='wheel')hit.push([x,y]);
          hit.sort((p,q)=>p[0]-q[0]);return hit[Math.floor(hit.length*.85)]}"""
        page.wait_for_timeout(600)
        def twice():
            x,y=page.evaluate(find)
            was=page.evaluate('ManualStand.s.wheelTo')
            double(page,x,y)
            page.wait_for_function('w=>ManualStand.s.wheelTo!==w',arg=was)
            page.wait_for_function('Math.abs(ManualStand.s.wheel-ManualStand.s.wheelTo)<.001')
            page.wait_for_timeout(300)
        twice()
        moved(page,(74,76))
        page.wait_for_function("document.querySelector('#status').textContent.includes('Прикрыт вручную')")
        # Ниже упора клапан ведёт бегунок 4–20 мА.
        page.evaluate("CIFrame.open('ctl')")
        page.fill('#loop','8')
        moved(page,(24,26))
        page.fill('#loop','20')
        page.evaluate("CIFrame.open('view')")
        for _ in range(7): twice()
        moved(page,(99,100))
        page.evaluate("document.querySelector('#fault').value='air';document.querySelector('#fault').dispatchEvent(new Event('change'))")
        moved(page,(0,1))
        page.evaluate("CIFrame.open('view')")
        page.evaluate('ManualStand.lab.home()')
        page.wait_for_timeout(900)
        for _ in range(6): twice()
        moved(page,(49,51))
        page.evaluate("document.querySelector('#fault').value='ok';document.querySelector('#fault').dispatchEvent(new Event('change'))")
        page.evaluate("document.querySelector('#reset').click()")
        root_valve(page)
        wheel_turns(page)
        bkv_lid(page)
        open_lid(page,'ts800')
        # В «Разобрать» без воздуха клапан стоит на пружине: открывает его только штурвал, от 0 % вверх.
        stem="ManualStand.lab.inspector.items().find(i=>i.name==='Шток с плунжером').objs[0].position.y"
        page.evaluate("CIFrame.open('take')")
        page.click('[data-q="dismantle"]')
        page.evaluate("__dismantle.take('tubes')")
        page.wait_for_function(f"__dismantle.off('tubes')&&!__dismantle.active&&{stem}<.1")
        page.evaluate('ManualStand.lab.home()')
        page.wait_for_timeout(500)
        for want in (.75,.5,.25,0,.25):
            twice_touch(page,*page.evaluate(RIM,[-1,'ManualStand.lab.wheel()','ManualStand.lab.camera','ManualStand.lab.canvas']))
            page.wait_for_function('w=>Math.abs(ManualStand.s.wheel-w)<.001',arg=want)
            page.wait_for_timeout(400)
        page.wait_for_function(f"Math.abs({stem}-7.5)<.1")
        page.evaluate("document.querySelector('#reset').click();__dismantle.assemble()")
        page.wait_for_function('!__dismantle.active&&!__dismantle.taken.length')
        page.evaluate("CIFrame.open('view')")
        for mode in ('cut','xray','explode','solid'):
            page.click(f'[data-q="{mode}"]')
        details(page,'Штурвал')
        dismantle(page)
    else:
        # Без 3D клапан остался открыт сигналом 20 мА: возвращаем на половину хода.
        page.evaluate("document.querySelector('#reset').click()")
    page.evaluate("CIFrame.open('view')")
    page.click('#lid')
    page.wait_for_selector('#dock:not([hidden])',state='attached')
    dock_fits(page)
    # TUNNING → VAL OPCL: клапан идёт за кнопками, тот же ход на экране прибора.
    poshold(page,'E',"document.querySelector('#hmi .tsText').textContent.includes('TUNNING')")
    text=lambda:page.text_content('#hmi .tsText').strip()
    # Экран прибора перерисовывается со следующим кадром, на медленной машине это не 80 мс.
    changed="t=>document.querySelector('#hmi .tsText').textContent.trim()!==t"
    for want in ('TUNNING','VAL OPCL'):
        for _ in range(16):
            if want in text(): break
            shown=text();poskey(page,'U')
            page.wait_for_function(changed,arg=shown)
        assert want in text(),text()
        shown=text();poskey(page,'E')
        # На VAL OPCL вход открывает значение, строка меню та же.
        page.wait_for_function(changed,arg=shown) if want=='TUNNING' else page.wait_for_timeout(400)
    was=page.evaluate('ManualStand.s.x')
    poshold(page,'U',f'ManualStand.s.x>{was}+.05')
    page.wait_for_timeout(1200)
    lcd,x=page.evaluate('[parseFloat(ManualStand.panel.screen.value),100*ManualStand.s.x]')
    assert abs(lcd-x)<3,(lcd,x)
    page.click('#lid')
    page.wait_for_selector('#dock',state='hidden')
    # Звук: выключатель запоминается.
    page.click('.soundBtn')
    assert page.evaluate("localStorage.getItem('cis.sound')")=='0' and page.get_attribute('.soundBtn','aria-pressed')=='false'
    page.click('.soundBtn')
    page.click('[data-q="two"]')
    assert page.is_visible('#scheme')
    lesson(page,'practice')
    assert page.is_visible('#task')
    page.click(QUIT)

def beside(page,*work):
    """Шаг урока на трёх телефонах: инструкция целиком и то, с чем работают, видны вместе и ничем не накрыты."""
    was=page.viewport_size
    for w,h in [(390,844),(390,780),(360,640)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.wait_for_timeout(250)
        # Раздел доезжает на место с анимацией, на медленной машине дольше: ждём покоя, но не больше 5 с.
        bad=page.evaluate("""async work=>{const look=()=>{
          const box=e=>e.getBoundingClientRect(),coach=document.querySelector('.coach:not([hidden])'),sheet=document.querySelector('.fSheet'),bad=[];
          const seen=(e,p)=>{const a=box(e),b=box(p),h=document.elementFromPoint(a.x+a.width/2,a.y+a.height/2);
            return a.width>0&&a.top>=Math.max(0,b.top)-1&&a.left>=Math.max(0,b.left)-1&&a.bottom<=Math.min(innerHeight,b.bottom)+1&&a.right<=Math.min(innerWidth,b.right)+1&&!!h&&(e.contains(h)||h.contains(e)||getComputedStyle(e).pointerEvents==='none'&&p.contains(h))};
          if(coach.scrollHeight>coach.clientHeight+1)bad.push('инструкция прокручивается');
          for(const e of coach.querySelectorAll('p,button,select'))if(e.offsetWidth&&!seen(e,coach))bad.push('инструкция: '+e.textContent.slice(0,40));
          for(const e of [...document.querySelectorAll('.courseHint'),...work.map(q=>document.querySelector(q))])if(!seen(e,sheet.contains(e)?sheet:e.closest('.fScene')||document.body))bad.push('не видно: '+(e.id||e.dataset.a||e.className));
          return bad};
          let bad=look();for(const end=performance.now()+5000;bad.length&&performance.now()<end;bad=look())await new Promise(r=>setTimeout(r,100));
          return bad}""",list(work))
        assert not bad,(w,h,page.inner_text('.coach'),bad)
    page.set_viewport_size(was)

def instrument(page,unit):
    page.wait_for_selector('#title')
    assert page.inner_text('#title') == 'Rosemount '+unit
    assert page.is_disabled('#three') == FALLBACK
    details(page,'Плата электроники')
    dismantle(page)
    for w,h in [(320,568),(360,780),(412,915),(430,932),(844,390),(1280,800),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(unit,w)
    if not FALLBACK:
        page.click('[data-q="labels"]')
        for mode in ('cut','xray','explode','solid'):
            page.click(f'[data-q="{mode}"]')
            if mode=='cut' and unit!='3051L':
                # Свои плоскости разреза у каждого прибора.
                cuts=page.locator('#cuts button')
                assert cuts.count()>=6,unit
                page.evaluate("CIFrame.open('ctl')")
                for i in range(cuts.count()):
                    if cuts.nth(i).get_attribute('aria-pressed')!='true':
                        cuts.nth(i).click()
                    assert cuts.nth(i).get_attribute('aria-pressed')=='true'
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(unit,'cuts')
                # Повторное нажатие плоскости выключает разрез.
                cuts.last.click()
                page.wait_for_function("document.querySelector('[data-q=solid]').ariaPressed==='true'&&document.querySelector('#cuts').hidden")
    # На весь экран открытый раздел с регулятором остаётся под рукой.
    page.evaluate("CIFrame.open('ctl')")
    page.click('.fFull')
    assert page.is_visible('#increase') and page.is_visible('#drive')
    page.click('.fFull')
    page.click('[data-q="two"]')
    assert page.is_visible('#scheme') and page.is_visible('#diagram')
    page.evaluate("CIFrame.open('ctl')")
    assert page.is_visible('#v0') == (unit!='3051L')
    assert page.is_visible('#b0') == (unit!='3051L')
    if unit!='3051L':
        # Касание вентиля на схеме переключает его.
        for v in ('eq','b0'):
            for on in ('true','false'):
                page.locator(f'#scheme [data-valve="{v}"]').click()
                assert page.locator('#'+v).get_attribute('aria-pressed')==on,(unit,v)
    if unit.startswith('3051CF'):
        lines=page.locator('#scheme [data-tracer]')
        lines.first.wait_for(state="attached",timeout=6000)
        first=lines.first.get_attribute('stroke-dashoffset')
        page.wait_for_function("v=>document.querySelector('#scheme [data-tracer]')?.getAttribute('stroke-dashoffset')!==v",arg=first)
        page.click('#miniPause')
        assert lines.count()==0,unit
        page.click('#miniPause')
        feed(page,0)
        page.wait_for_function("()=>document.querySelectorAll('#scheme [data-tracer]').length===0")
        feed(page,50)
        lines.first.wait_for(state='attached')
    page.select_option('#part','oil')
    assert 'силиконов' in page.inner_text('#description')
    page.click('#v1')
    page.wait_for_function("document.querySelector('#lp').innerText.startsWith('LP 33,33')")
    if not FALLBACK:
        page.click('[data-q="solid"]')
        page.click('[data-q="cell"]')
        assert page.locator('#v1').get_attribute('aria-pressed')=='true'
    page.click('#v1')
    page.click('[data-q="two"]')
    lesson(page,'practice')
    def task(n):
        page.wait_for_function("n=>document.querySelector('#task').innerText.includes(n)",arg=n,timeout=45000)
    share=lambda p: feed(page,100+.4*p if unit=='3051CD' else .03*p if unit=='3051L' else p)
    live=['#drive','#scheme']   # на схеме ток подписан вверху
    beside(page,*live)
    share(0)
    task('2 / 4')
    beside(page,*live)
    share(50)
    task('3 / 4')
    beside(page,'#fault',*live)
    page.select_option('#fault','hp')
    share(100)
    task('4 / 4')
    beside(page,'#fault',*live)
    page.select_option('#fault','ok')
    task('пройдена')
    if unit!='3051L':
        # Подстройка нуля под давлением: трёхвентильный блок.
        lesson(page,'zero')
        for step,button in [('1 / 5','#b1'),('2 / 5','#eq'),('3 / 5','#zero'),('4 / 5','#eq'),('5 / 5','#b1')]:
            task(step)
            beside(page,button,'#scheme')
            page.click(button)
        task('Ноль подстроен')
    page.click(QUIT)
    page.wait_for_selector('#lessonBar',state='hidden')
    page.select_option('#fault','open')
    page.wait_for_function("document.querySelector('#amps').innerText==='0,00'")
    with page.expect_download() as download:
        page.click('#csv')
    rows=download.value.path().read_text(encoding='utf-8-sig').splitlines()
    assert len(rows)>20 and all(len(r.split(';'))==7 for r in rows)
    page.select_option('#fault','ok')
    if unit!='3051L':
        manifolds(page,unit)
    page.click('#reset')
    assert page.is_hidden('#task')
    print('✓ Прибор',unit,flush=True)

def dplevel(page):
    """Уровень по перепаду: свой диапазон, перепутанные линии, обвязки, блок на схеме, поворот корпуса и все уроки по подсказкам."""
    assert page.inner_text('#title')=='Уровень по перепаду'
    details(page,'Плата электроники')
    dismantle(page)
    widths(page,'dp-level')
    if not FALLBACK:
        for mode in ('cut','xray','explode','solid'):
            page.click(f'[data-q="{mode}"]')
        page.click('[data-q="cut"]')
        page.evaluate("CIFrame.open('ctl')")
        cuts=page.locator('#cuts button')
        for i in range(cuts.count()):
            if cuts.nth(i).get_attribute('aria-pressed')!='true':
                cuts.nth(i).click()
            assert cuts.nth(i).get_attribute('aria-pressed')=='true'
        page.click('[data-q="solid"]')
    page.click('#reset')
    amps=lambda v:page.wait_for_function("v=>document.querySelector('#amps').textContent===v",arg=v,timeout=60000)
    amps('12,00')
    if page.get_attribute('[data-q="two"]','aria-pressed')!='true':
        page.click('[data-q="two"]')
    assert page.is_visible('#scheme') and page.is_hidden('#diagram')
    page.wait_for_selector('#tone',state='hidden')
    for v in ('eq','b0','b1','v0'):
        for on in ('true','false'):
            page.locator(f'#scheme [data-valve="{v}"]').click()
            page.wait_for_function("([v,on])=>document.querySelector('#'+v).ariaPressed===on",arg=[v,on])
    page.click('#reset')
    # Перепутали линии: упор. Сняли отказ: уровень снова верный.
    for opt,stop in [('dry','3,90'),('wet','20,80'),('rev','20,80')]:
        page.select_option('#opt',opt)
        page.click('#fitRange')
        amps('12,00')
        page.select_option('#fault','swap')
        amps(stop)
        page.select_option('#fault','ok')
        amps('12,00')
    page.click('#flipRange')
    page.wait_for_function("document.querySelector('#rangeState').textContent==='не по обвязке'")
    page.click('#turnHead')
    assert page.get_attribute('#turnHead','aria-pressed')=='true'
    page.click('#reset')
    page.click('#info')
    help=page.inner_text('#help')
    assert 'не заменяет РЭ' in page.text_content('#help') and page.evaluate("document.querySelector('#help').scrollWidth<=innerWidth"),help
    page.locator('#help button').first.click()
    for part in page.evaluate("[...document.querySelectorAll('#part option')].map(o=>o.value)"):
        page.select_option('#part',part)
        assert len(page.inner_text('#description'))>40,part
    course(page,'dp-level')
    page.locator('.coach [aria-label="Закончить урок"]').click()
    print('✓ Уровень по перепаду',flush=True)

def manifolds(page,unit):
    # Выбор вентильного блока: штатный первый, у каждого исполнения свои вентили на схеме и в 3D.
    ids=page.evaluate("[...document.querySelectorAll('#mf option')].map(o=>o.value)")
    assert ids==(['','t3','g5'] if unit=='3051CD' else ['','t3']),ids
    # Показ отказа включает 3D: возвращаемся к схеме. Отказ могли снять раньше показа, тогда схема уже открыта, и нажатие её закрыло бы.
    if page.get_attribute('[data-q="two"]','aria-pressed')!='true':
        page.click('[data-q="two"]')
    for id in ids[1:]:
        page.select_option('#mf',id)
        valves=['b0','b1','eq','v0','v1']+(['eq2','vm'] if id=='g5' else [])
        for v in valves:
            for _ in range(2):
                before=page.locator('#'+v).get_attribute('aria-pressed')
                page.locator(f'#scheme [data-valve="{v}"]').click()
                assert page.locator('#'+v).get_attribute('aria-pressed')!=before,(unit,id,v)
        page.evaluate("CIFrame.open('ctl')")
        assert page.is_visible('#gasRow')==(id=='g5')
        for w,h in [(360,780),(412,915),(430,932),(390,844)]:
            page.set_viewport_size(dict(width=w,height=h))
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(unit,id,w)
        if not FALLBACK:
            for mode in ('solid','xray','explode','cut'):
                page.click(f'[data-q="{mode}"]')
            cuts=page.locator('#cuts button')
            page.evaluate("CIFrame.open('ctl')")
            for i in range(cuts.count()):
                if cuts.nth(i).get_attribute('aria-pressed')!='true':
                    cuts.nth(i).click()
                assert cuts.nth(i).get_attribute('aria-pressed')=='true'
            page.click('[data-q="two"]')
    page.click('#reset')
    assert page.input_value('#mf')==ids[-1]
    page.select_option('#mf','')
    assert page.is_hidden('#gasRow')

def block306(page):
    # Rosemount 306 под датчиком: сброс камеры при давлении в трубе.
    ma=lambda: page.inner_text('#readout b')
    work=ma()
    for n in ('1','2'):
        page.select_option('#mf',n)
        page.click('#iso')
        page.click('#bleed')
        page.wait_for_function("parseFloat(document.querySelector('#readout b').innerText)===4",timeout=30000)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.click('#bleed')
        page.click('#iso')
        page.wait_for_function("v=>document.querySelector('#readout b').innerText===v",arg=work,timeout=30000)
    page.select_option('#mf','0')
    assert page.is_hidden('#iso')
    print('✓ Блок 306',flush=True)

def details(page,part=None):
    # Экран «Детали»: список, выбор детали, узел платы, возврат на стенд.
    if FALLBACK:
        return
    button='[data-q="parts"], #tools #details'
    page.click(button)
    page.wait_for_selector('.partView[open]')
    assert page.locator('.partView .parts button').count()>5
    if part:
        page.locator('.partView .parts button').get_by_text(part,exact=True).click()
        assert page.inner_text('.partView strong')==part
    if part and page.is_visible('.partView .chips'):
        page.locator('.partView .chips button').first.click()
        assert page.inner_text('.partView p')
    assert page.evaluate("document.querySelector('.partView').scrollWidth<=innerWidth")
    page.click('.partView [data-a="close"]')
    assert page.is_visible(button)

def dismantle(page):
    # «Разобрать»: три шага снять, закрытый шаг снимается по порядку, всё вернуть; панель помещается, прибор в исходном виде.
    if FALLBACK:
        return
    button='[data-q="dismantle"], #tools #dismantle'
    page.click(button)
    page.wait_for_selector('.dmPanel:not([hidden])')
    total=page.evaluate('__dismantle.steps.length')
    assert total>=3
    count=lambda n:page.wait_for_function("t=>document.querySelector('.dmPanel .n').textContent===t&&!__dismantle.active",arg=f'{n} из {total}',timeout=20000)
    count(0)
    for n in range(1,4):
        page.click('.dmPanel [data-d="next"]')
        count(n)
    page.click('.dmPanel [data-d="hide"]')
    assert page.evaluate('__dismantle.taken.every(id=>__dismantle.hidden(id))')
    page.click('.dmPanel [data-d="hide"]')
    page.click('.dmPanel [data-d="list"]')
    assert page.locator('.dmPanel li').count()==total and page.locator('.dmPanel li.off').count()==3
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.click('.dmPanel [data-d="list"]')
    page.click('.dmPanel [data-d="all"]')
    count(0)
    # Последний шаг тянет за собой всё, что мешает; вход в «Разнести» собирает прибор.
    page.evaluate('__dismantle.take(__dismantle.steps.at(-1).id)')
    page.wait_for_function("!__dismantle.active&&__dismantle.off(__dismantle.steps.at(-1).id)",timeout=60000)
    split=page.locator('[data-q="explode"], #tools #explode')
    if split.count():
        split.click()
        # Крышки, без которых прибор работает, «Разнести» не возвращает.
        assert page.evaluate('__dismantle.steps.filter(s=>!s.live&&__dismantle.off(s.id)).length')==0
        page.click('[data-q="solid"], #tools #solid')
    else:
        page.evaluate('__dismantle.reset()')
    page.click('.dmPanel [data-d="close"]')
    assert page.is_hidden('.dmPanel')
    reverse(page)

def reverse(page):
    """Повторное нажатие режима возвращает 3D, стрелка собирает разобранный прибор и ставит главный ракурс."""
    pick=lambda k: f'[data-q="{k}"], #tools #{k}'
    on=lambda k: page.locator(pick(k)).first.get_attribute('aria-pressed')=='true'
    solid=lambda: page.wait_for_function("s=>document.querySelector(s).ariaPressed==='true'",arg=pick('solid'))
    if not on('solid'):
        page.evaluate('s=>document.querySelector(s).click()',pick('solid'))
        solid()
    keys=[k for k in ('two','panel','cut','cell','xray','explode') if page.locator(pick(k)).count()]
    assert {'cut','xray','explode'}<=set(keys),keys
    for k in keys:
        for want in (True,False):
            page.evaluate('s=>document.querySelector(s).click()',pick(k))
            page.wait_for_function("([s,v])=>document.querySelector(s).ariaPressed===String(v)",arg=[pick(k),want])
        solid()
    assert page.locator('.viewBar [data-view="home"]').count()==0
    arrow=lambda: page.evaluate("document.querySelector('.viewBar [data-view=back]').click()")
    whole=lambda: page.wait_for_function("(()=>{const h=MachineKit.viewer,d=__dismantle,p=h.rig.get();return !d.active&&!d.open&&!d.taken.length&&!h.moving&&Math.abs(h.grown-1)<.02&&Math.abs(p.ro||0)<.01&&document.querySelector('.partPick').hidden})()")
    page.evaluate('s=>document.querySelector(s).click()',pick('dismantle'))
    page.evaluate('__dismantle.take(__dismantle.steps.at(-1).id)')
    page.wait_for_function('__dismantle.taken.length>1')
    page.evaluate('MachineKit.viewer.nudge(2)')
    arrow();whole();solid()
    # «Разобрать» повторно — тоже сборка.
    page.evaluate('s=>document.querySelector(s).click()',pick('dismantle'))
    page.evaluate('__dismantle.next()')
    page.wait_for_function('__dismantle.taken.length===1&&!__dismantle.active')
    page.evaluate('s=>document.querySelector(s).click()',pick('dismantle'))
    whole()
    page.evaluate('s=>document.querySelector(s).click()',pick('explode'))
    page.wait_for_timeout(300)
    arrow();solid();page.wait_for_timeout(1200);whole()

def sound(ctx,item,errors):
    """Звук на отдельной странице без 3D: воздух впускают или выпускают — голос громче нуля, заслонка стоит — тишина. Без касания и при выключенном звуке Web Audio не трогаем."""
    unit=item['id']
    # У приборов без пневматики звука и кнопки нет. Наряд проверяется отдельно.
    if unit=='naryad':
        return
    if unit!='trex' and item['kind'] not in ('valve','pneumatic','on-off','control'):
        page=ctx.new_page()
        page.goto(ctx.pages[0].url.split('/index.html')[0].rstrip('/')+'/'+item['path'])
        assert page.locator('.soundBtn').count()==0 and page.evaluate('typeof CISound')=='undefined'
        page.close()
        return
    page=ctx.new_page()
    page.on('pageerror',lambda e:errors.append('звук '+unit+': '+(e.stack or str(e))))
    page.add_init_script("{const own=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){return /webgl/.test(k)?null:own.call(this,k,...a)}}")
    page.goto(ctx.pages[0].url.split('/index.html')[0].rstrip('/')+'/'+item['path'])
    page.wait_for_selector('.soundBtn')
    tap=lambda q:page.evaluate("q=>document.querySelector(q).click()",q)
    put=lambda q,v:page.evaluate("([q,v])=>{const d=document.querySelector(q);d.value=v;d.dispatchEvent(new Event('input',{bubbles:true}))}",[q,v])
    hear=lambda *k:page.wait_for_function("k=>k.some(n=>CISound.levels[n]>0)",arg=list(k),timeout=30000)
    hush=lambda *k:page.wait_for_function("k=>(k.length?k:Object.keys(CISound.levels)).every(n=>!CISound.levels[n])",arg=list(k),timeout=60000)
    assert page.locator('.soundBtn').count()==1 and page.evaluate('CISound.state')=='none'
    for w in (360,390,412,430):
        page.set_viewport_size({'width':w,'height':844})
        box=page.locator('.soundBtn').bounding_box()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth') and box['x']>=0 and box['x']+box['width']<=w and box['width']>=38,(unit,w,box)
    page.click('.soundBtn')
    assert page.evaluate("localStorage.getItem('cis.sound')")=='0'
    hush()
    page.click('.soundBtn')
    page.wait_for_function("CISound.state==='running'")
    # Стенд успевает отдать новый снимок: сразу после включения громкости ещё нулевые.
    page.wait_for_timeout(300)
    if unit in ('komoto-lv','komoto-xzv','ball'):
        on,off=('posIn','pos') if unit=='komoto-lv' else ('feed','sov')
        # Стенд открывается на середине хода: сначала дождаться, что клапан поехал закрываться, иначе тишина — это ещё старый кадр.
        put('#drive',0);hear(off);hush();put('#drive',45);hear(on);hush();put('#drive',0);hear(off);hush()
        # Старая страница того же клапана.
        if unit in UNITS:
            page.goto(page.url.split('units/')[0]+'units/drives/'+unit+'/index.html')
            rot=unit=='komoto-xzv'
            act=(lambda on:tap(f'#commands [data-set="{on}"]')) if rot else (lambda on:put('#demand',20 if on else 4))
            act(0);page.wait_for_timeout(400);hush();act(1);hear(on);hush();act(0);hear(off);hush()
    elif unit=='fr':
        put('#drive',8);hear('feed');put('#drive',2);hear('relief');hush()
    elif unit=='booster':
        put('#drive',6);hear('feed');hush();put('#drive',0);hear('exhaust');hush()
    elif unit=='sov':
        put('#drive',24);hear('feed');hush();put('#drive',0);hear('sov');hush()
    elif item['category']=='Позиционеры':
        hush();put('#drive',20);hear('posIn');hush();put('#drive',4);hear('pos');hush()
    elif unit=='esd-ball-rp':
        hush();tap('#commands [data-set="1"]');hear('feed');hush();tap('#paz');hear('exhaust');hush()
        # Стенд узла поверх сборки: выключили звук там — значок на сборке тоже сменился.
        tap('[data-part="fr"]')
        inner=page.frame_locator('#nest iframe')
        inner.locator('.soundBtn').click()
        page.wait_for_selector('.soundBtn[aria-pressed="false"]',state='attached')
        inner.locator('.soundBtn').click()
        page.wait_for_selector('.soundBtn[aria-pressed="true"]',state='attached')
        inner.locator('.back').click()
        inner.locator('.back').wait_for(state='detached')
    elif unit=='globe-manual':
        hush();put('#loop',4);hear('pos');hush()
    elif unit=='trex':
        # Ползунок и вентили на телефоне открывает свёрнутый Trex
        tap('#fold');hush();page.select_option('#mf','2');tap('#bleed');page.wait_for_timeout(600);hush()
        tap('#models button');tap('.devList [data-a="pick1"]');put('#slider',4);hear('pos');hush()
    # Выключенный звук не создаёт контекст и после касания.
    page.evaluate("localStorage.setItem('cis.sound','0')")
    page.reload();page.wait_for_selector('.soundBtn');page.mouse.click(180,300)
    assert page.evaluate('CISound.state')=='none' and page.get_attribute('.soundBtn','aria-pressed')=='false'
    page.evaluate("localStorage.removeItem('cis.sound')")
    page.close()
    print('✓ Звук',unit,flush=True)

def feed(page,v):
    page.evaluate("v=>{const d=document.querySelector('#drive');d.value=v;d.dispatchEvent(new Event('input'))}",v)

def switchbox(page,item):
    """БКВ: сигналы на ходе, блокировка крышки, каждый отказ меняет сигнал, настройка кулачков и зазора его снимает."""
    unit=item['id']
    assert page.inner_text('#title')==item['title']
    assert page.is_disabled('#three')==FALLBACK
    if not FALLBACK:
        for mode in ('cut','xray','explode','solid'):
            page.click(f'[data-q="{mode}"]')
        details(page,'Клеммник')
    page.click('[data-q="two"]')
    assert page.is_visible('#scheme') and page.locator('#scheme text').count()>8
    feed(page,90)
    page.wait_for_function("document.querySelector('#state').textContent==='Сигнал: Открыто'")
    feed(page,0)
    page.wait_for_function("document.querySelector('#state').textContent==='Сигнал: Закрыто'")
    if not FALLBACK:
        page.click('[data-q="solid"]')
    page.click('#cover')
    assert 'питании' in page.inner_text('#msg') and page.is_hidden('#tune')
    keys=page.locator('#fault option').evaluate_all("x=>x.map(o=>o.value).filter(v=>v!='ok')")
    # Поиска неисправности и кнопок ремонта на стенде нет.
    assert page.locator('#practice,#task,#repairs,[data-fix]').count()==0
    # Что видно снаружи на полном ходе: сигнал, индикатор и показания каналов.
    look="(()=>{const s=structuredClone(__switchbox.state);return JSON.stringify([0,20,40,50,70,90].map(a=>{s.target=a;SwitchBox.step(s,4000);const o=SwitchBox.observe(s);return [o.state,o.disc,...o.ch.map(c=>c.fault||c.signal)]}))})()"
    good_look=page.evaluate(look)
    assert len(keys)==6
    good={'camC':24,'camO':66,'gap':2} if unit=='lsb3060' else {'camC':5,'camO':85,'gap':2}
    for k in keys:
        page.click('#reset')
        page.select_option('#fault',k)
        assert page.evaluate(look)!=good_look,(unit,k)
        page.click('#power')
        page.click('#cover')
        assert page.is_visible('#tune')
        if k in ('camC','camO','gap'):
            page.evaluate("([k,v])=>{const d=document.getElementById(k);d.value=v;d.dispatchEvent(new Event('input'));d.dispatchEvent(new Event('change'))}",[k,good[k]])
        else:
            page.select_option('#fault','ok')
        assert page.input_value('#fault')=='ok',(unit,k)
        # Со снятой крышкой питание не подать.
        page.click('#power')
        assert 'крышку' in page.inner_text('#msg')
        page.click('#cover')
        page.click('#power')
        assert page.evaluate(look)==good_look,(unit,k)
    widths(page,unit)
    print('✓ БКВ',unit,flush=True)

def gas(page,item):
    assert page.inner_text('#title') == item['title']
    assert page.is_disabled('#three') == FALLBACK
    if not FALLBACK:
        for mode in ('cut','xray','explode','solid'):
            page.click(f'[data-q="{mode}"]')
    details(page,'Основная плата')
    dismantle(page)
    page.click('[data-q="two"]')
    assert page.is_visible('#diagram2d')
    if item['id']=='advant':
        page.click('[data-channel="1"]')
        feed(page,60)
        page.click('[data-channel="0"]')
        page.click('[data-channel="1"]')
        assert page.input_value('#drive')=='60'
        # Отказ канала CO виден на EC-сенсоре, канала CH₄ — на IR-сенсоре.
        for ch,name in (('0','IR'),('1','EC')):
            page.click(f'[data-fault-of="{ch}"]')
            page.select_option('#fault','sensor')
            if not FALLBACK:
                page.wait_for_function("n=>document.querySelector('.faultTag:not([hidden])')?.textContent.includes(n+'-сенсор')",arg=name)
        if not FALLBACK:
            page.click('[data-fault-of="0"]')
            page.wait_for_function("document.querySelector('.faultTag:not([hidden])')?.textContent.includes('IR-сенсор')")
    page.click('#bookBtn')
    page.click('#practiceRow')
    feed(page,25 if item['id']=='polytron' else 15)
    page.wait_for_function("document.querySelector('#task').innerText.includes('50 %')")
    feed(page,50)
    page.wait_for_function("document.querySelector('#task').innerText.includes('Отключите')")
    page.select_option('#fault','sensor')
    assert page.inner_text('#amps')==('1,20' if item['id']=='polytron' else '1,50')
    page.select_option('#fault','loop')
    page.wait_for_function("document.querySelector('#task').innerText.includes('пройдена')")
    assert page.inner_text('#amps')=='0,00'
    page.click(QUIT)
    page.wait_for_selector('#lessonBar',state='hidden')
    assert page.inner_text('#amps')=='4,00'
    gas_panel(page,item)

def show_step(page):
    """«Показать». Между проверкой и нажатием урок мог закончиться сам: «Следующий урок» не нажимаем."""
    page.evaluate("()=>{if(document.querySelector('#guideText').textContent!=='Урок пройден.')document.querySelector('#guideNext').click()}")

def gas_panel(page,item):
    page.click('[data-q="panel"]')
    for w,h in [(360,780),(412,915),(430,932),(844,390),(1280,800),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert page.is_visible('#face')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(item['id'],w)
    # На весь экран лицевая панель тоже видна.
    page.click('.fFull')
    assert page.is_visible('#face') and page.is_hidden('.fTabs')
    page.click('.fFull')
    if item['id']=='polytron':
        # Ключ у ▼M дольше 3 с — запрос пароля.
        page.wait_for_function("document.querySelector('#faceInk').ariaLabel.length>0")
        page.click('[data-key="D"]',delay=3400)
        page.wait_for_function("document.querySelector('#faceInk').ariaLabel.startsWith('Enter password')")
    elif item['id']!='dgs':
        # Ключ у зоны ✓ дольше 5 с открывает меню.
        page.wait_for_function("document.querySelector('#faceInk').ariaLabel.length>0")
        page.click('[data-key="E"]',delay=5600)
        page.wait_for_function("document.querySelector('#faceInk').ariaLabel.includes(':')&&document.querySelector('#faceInk').ariaLabel.toUpperCase().startsWith('МЕНЮ')")
    # Уроки — за значком книги, на экране остаются прибор и шаг.
    page.click('#bookBtn')
    if item['id']=='dgs':
        page.click('#signals summary')
        assert page.locator('#signalList button').count()==16
        page.click('[data-signal="lost"]')
        page.wait_for_function("document.querySelector('#now').textContent.includes('нет связи')")
        lamp_lessons(page)
        page.click('#bookBtn')
    page.click('[data-lesson="start"]')
    assert page.is_hidden('.fRail') and page.is_visible('#face')
    for _ in range(80):
        if 'Урок пройден' in page.inner_text('#guideText'):
            break
        show_step(page)
        page.wait_for_timeout(700)
    assert 'Урок пройден' in page.inner_text('#guideText'),(item['id'],page.inner_text('#guideText'))
    for job in dict(atom=['span'],advant=['both'],dgs=['mfull','pcspan'],polytron=['zero','alarm','magnet'])[item['id']]:
        long_lesson(page,item['id'],job)
    page.click('#guideStop')
    gas_ops(page,item)

# Шаг урока на панели: инструкция, экран прибора и нужные клавиши видны вместе, без прокрутки и наложений. null — урок пройден.
STEP=r"""()=>{
 const q=s=>document.querySelector(s),on=e=>e&&e.offsetWidth>0,box=e=>e.getBoundingClientRect(),bad=[];
 const scene=box(q('.fScene')),panel=q('#gasPanel'),guide=q('#guide'),text=q('#guideText').textContent;
 if(text==='Урок пройден.')return null;
 const name=e=>e.id||e.dataset.act||e.dataset.key||e.dataset.pc||e.dataset.set||e.dataset.fault||e.tagName;
 const inside=(e,r)=>{const b=box(e);return b.top>=r.top-1&&b.bottom<=r.bottom+1&&b.left>=r.left-1&&b.right<=r.right+1};
 const screen={top:0,left:0,right:innerWidth,bottom:innerHeight},tool=on(q('#face'))?q('#face'):q('#pc');
 if(panel.scrollTop>0)bad.push('панель прокручена');
 if(document.documentElement.scrollWidth>innerWidth)bad.push('прокрутка вбок');
 if(!on(guide))bad.push('нет шага');if(!on(tool))bad.push('нет экрана прибора');
 // Шаг, экран прибора и всё, что шаг просит нажать, — целиком в сцене.
 const next=[...panel.querySelectorAll('.next')].filter(on),blocks=[guide,tool,q('#supply'),q('#faultRow')].filter(on);
 for(const e of [...blocks,q('#guideText'),...next])if(!inside(e,scene))bad.push('не видно '+name(e));
 if(guide.scrollHeight>guide.clientHeight+1)bad.push('шаг обрезан');
 if(on(q('#face'))&&box(q('#face')).width<148)bad.push('экран мелкий');
 if(q('#minimal').offsetWidth&&!inside(q('#minimal'),screen))bad.push('не видно ползунка');
 for(let i=0;i<blocks.length;i++)for(let j=i+1;j<blocks.length;j++){const a=box(blocks[i]),b=box(blocks[j]);if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)bad.push(name(blocks[i])+' накрывает '+name(blocks[j]))}
 // Ничего постороннего не лежит поверх текста шага, экрана и нужных клавиш.
 for(const e of [q('#guideText'),tool,...next]){const b=box(e),t=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);if(t&&!e.contains(t)&&!t.contains(e))bad.push(name(e)+' закрыт: '+name(t))}
 return {step:q('#guideCount').textContent,text,bad};
}"""
PHONES=[(390,844),(390,780),(360,640)]

def step_seen(page,unit):
    """Текущий шаг на трёх телефонах. False — урок пройден."""
    for w,h in PHONES:
        page.set_viewport_size(dict(width=w,height=h))
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        seen=page.evaluate(STEP)
        if not seen:
            break
        assert not seen['bad'],(unit,w,h,seen)
    page.set_viewport_size(dict(width=390,height=844))
    return bool(seen)

def long_lesson(page,unit,job):
    """Длинный урок целиком кнопкой «Показать», каждый шаг проверен."""
    page.click('#bookBtn')
    page.click(f'[data-lesson="{job}"]')
    steps=set()
    for _ in range(120):
        page.wait_for_function("!document.querySelector('#face .held,#zeroKey.held')")
        if not step_seen(page,unit):
            break
        steps.add(page.inner_text('#guideCount'))
        show_step(page)
        page.wait_for_timeout(250)
    assert page.inner_text('#guideText')=='Урок пройден.',(unit,job,page.inner_text('#guideText'))
    assert len(steps)>=(5 if job=='magnet' else 6),(unit,job,steps)
    print('✓ Шаг и экран прибора видны вместе:',unit,job,len(steps),flush=True)

def lamp_lessons(page):
    """ДГС ЭРИС-210: проверка по лампе и нуль ключом руками, без «Показать»."""
    page.click('#bookBtn')
    page.click('[data-lesson="quiz"]')
    page.locator('#guideAsk [data-answer="no"]').first.click()
    assert page.inner_text('#guideWhy').startswith('Нет.')
    for _ in range(9):
        page.click('#guideAsk [data-answer="yes"]')
    page.wait_for_function("document.querySelector('#guideText').textContent==='Урок пройден.'")
    page.click('#bookBtn')
    page.click('[data-lesson="gas"]')
    assert page.is_visible('#minimal')
    assert step_seen(page,'dgs')
    page.click('#bookBtn')
    page.click('[data-lesson="mzero"]')
    step=lambda n:page.wait_for_function("n=>document.querySelector('#guideCount').textContent.startsWith(n+' ')",arg=n)
    assert step_seen(page,'dgs')
    page.click('[data-key="D"]',delay=2300)
    step(2)
    page.click('[data-act="png"]')
    step(3)
    for _ in range(3):
        page.click('[data-act="skip"]')
    step(4)
    page.click('[data-key="D"]')
    step(5)
    page.click('[data-act="png"]')
    step(6)
    page.wait_for_function("document.querySelector('#now').textContent.includes('калибровка нуля')")
    page.click('[data-key="E"]')
    page.wait_for_function("document.querySelector('#guideText').textContent==='Урок пройден.'")

def gas_ops(page,item):
    """Учебник: вставка текста, файл с названием от автора, ручные шаги, правка, удаление, возврат урока."""
    page.click('#bookBtn')
    rows=page.locator('.lessonRow')
    total=rows.count()
    page.click('#opAdd')
    page.click('#opSave')
    assert page.is_visible('.ciOps') and 'шаги' in page.inner_text('#opMsg')
    page.fill('#opText','Проверка от друга\n1. Подайте 0.5 л/мин ПНГ\n2. Дождитесь зелёного светодиода «Статус»')
    assert 'шагов: 2' in page.inner_text('#opMsg')
    for w,h in [(360,780),(412,915),(430,932),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert page.evaluate("document.querySelector('.ciOps').scrollWidth<=document.querySelector('.ciOps').clientWidth&&document.documentElement.scrollWidth<=innerWidth"),('ops',w)
    page.click('#opSave')
    page.wait_for_selector('.ciOps',state='detached')
    page.click('#opAdd')
    page.set_input_files('#opFile',[dict(name='Нуль по новому.txt',mimeType='text/plain',buffer='1. Первый шаг\n2. Второй шаг'.encode())])
    page.wait_for_selector('.ciOps',state='detached')
    assert rows.count()==total+2 and page.locator('.own b').all_inner_texts()==['Нуль по новому','Проверка от друга']
    # Шаги отмечает обучаемый; шаг и прибор видны вместе.
    page.locator('.own [data-lesson]').nth(1).click()
    page.wait_for_function("document.querySelector('#guideCount').textContent==='1 / 2'")
    assert page.is_hidden('#guidePrev') and page.is_visible('#guideAfter')
    assert step_seen(page,item['id'])
    page.click('#guideNext')
    page.wait_for_function("document.querySelector('#guideCount').textContent==='2 / 2'")
    page.click('#guidePrev')
    page.wait_for_function("document.querySelector('#guideCount').textContent==='1 / 2'")
    page.click('#guideNext');page.click('#guideNext')
    page.wait_for_function("document.querySelector('#guideText').textContent==='Урок пройден.'")
    page.click('#guideStop')
    page.click('#bookBtn')
    def act(title,text):
        page.locator('.lessonRow',has=page.get_by_text(title,exact=True)).locator('.more').click()
        page.locator('.ciMenu[open] button',has_text=text).click()
        page.wait_for_selector('.ciMenu',state='detached')
    act('Проверка от друга','Изменить')
    assert '1. Подайте 0.5' in page.input_value('#opText')
    page.fill('#opName','Проверка 2')
    page.click('#opSave')
    page.wait_for_selector('.ciOps',state='detached')
    for title in ['Проверка 2','Нуль по новому','Включение' if item['id']=='dgs' else 'Включение и индикация']:
        act(title,'Удалить')
        page.click('.ciForm[open] .bad')
        page.wait_for_selector('.ciForm',state='detached')
        assert page.locator('#lessonList').get_by_text(title,exact=True).count()==0
    assert rows.count()==total-1
    page.click('#opBack')
    assert rows.count()==total and page.is_hidden('#opBack')
    page.click('.courseList[open] [aria-label="Закрыть"]')

def folder(item):
    return '[data-dir="'+{'Наряды':'naryad','Позиционеры':'positioners','Клапаны':'valves','Приводы':'drives','Приборы':'instruments','Уровнемеры':'level','Температура':'temperature','Газоанализаторы':'gas','Коммуникаторы':'communicators'}[item['category']]+'"]'

def sov_parts(page):
    """Соленоид по узлам: кнопки ведут ту же разборку, штекер рвёт цепь катушки, снятая катушка — уже разобранный клапан."""
    page.click('[data-q="cut"]')
    page.fill('#drive','24')
    page.wait_for_function("document.querySelector('#phase').textContent.includes('P → A')")
    page.click('[data-node="head"]')
    assert page.inner_text('#splitText')
    page.click('[data-apart="plug"]')
    page.wait_for_function("document.querySelector('#explainNow').textContent.includes('Штекер')")
    page.click('[data-node="mag"]')
    page.click('[data-apart="coil"]')
    page.wait_for_function("document.querySelector('#phase').textContent==='Разобран'")
    assert page.locator('#swapBtn').count()==0
    for w in (320,360,390,412,430):
        page.set_viewport_size(dict(width=w,height=844))
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
    page.set_viewport_size(dict(width=390,height=844))
    for node,name in (('head','Клеммная коробка · узел'),('mag','Электромагнитный узел'),('body','Золотниковый узел')):
        page.click(f'[data-node="{node}"]')
        page.click('#splitOpen')
        assert page.inner_text('.partView strong')==name
        page.click('.partView [data-a="close"]')
    page.wait_for_function('!__dismantle.active')
    assert page.evaluate("['plug','jacket','coil'].every(id=>__dismantle.off(id))")
    page.click('#splitAll')
    page.wait_for_function("document.querySelector('#splitAll').textContent==='Разобрать'",timeout=60000)
    page.wait_for_function("document.querySelector('#phase').textContent.includes('P → A')")
    page.click('[data-q="two"]')
    assert page.is_hidden('#split')
    page.click('#reset')

def mechanism(page,item):
    unit=item['id']
    page.wait_for_selector('#minimal',state='attached')
    for w,h in [(320,568),(390,844),(844,390),(1280,800),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(unit,w)
    if not FALLBACK:
        page.click('#pause')
        for mode in ('solid','cut','xray','explode'):
            page.click(f'[data-q="{mode}"]')
            assert page.is_visible('#gl')
        page.click('[data-q="cut"]')
        details(page)
        dismantle(page)
        page.click('[data-q="focus"]')
        page.click('.viewBar [data-view="back"]')
        page.wait_for_function("document.querySelector('[data-q=solid]').ariaPressed==='true'&&document.querySelector('[data-q=focus]').ariaPressed!=='true'")
        page.click('#pause')
    page.click('[data-q="two"]')
    page.fill('#drive',page.get_attribute('#drive','max'))
    page.wait_for_timeout(320)
    page.click('#pause')
    assert page.locator('#scheme [data-tracer]').count()==0
    page.click('#pause')
    page.select_option('#fault','fail')
    page.wait_for_function("document.querySelector('#faultMsg').textContent.length>0")
    if not FALLBACK:
        # Раздел сменили, пока холст скрыт схемой, а камера приближена к отказу: 3D возвращается, кадр не портится.
        page.click('[data-q="solid"]')
        page.wait_for_function("document.querySelector('#gl').ciHand.grown>1.15",timeout=60000)
        page.click('[data-q="two"]')
        page.wait_for_selector('#gl',state='hidden')
        page.click('.fTabs [data-t="see"]')
        page.click('.fTabs [data-t="view"]')
        page.click('[data-q="solid"]')
        page.wait_for_selector('#gl',state='visible')
        page.wait_for_timeout(1200)
        assert page.is_visible('#gl') and page.is_enabled('[data-q="solid"]'),unit
        assert page.evaluate("Number.isFinite(document.querySelector('#gl').ciHand.grown)"),unit
    page.click('#reset')
    if unit=='sov' and not FALLBACK:
        sov_parts(page)
    if unit in POS:
        positioner(page,unit)
    print('✓ Механизм',unit,flush=True)

POS={'asd':('hart',4),'ts800':('inv',4),'samson':('inv',5),'maxonic':('inv',3)}
POS_PANEL=set(POS)-{'asd'}

def face_fits(page):
    page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
    bad=page.evaluate("""()=>{const r=e=>document.querySelector(e).getBoundingClientRect(),s=r('.fScene'),c=r('#hmi .case'),f=r('.fFull'),j=r('#restart'),
      over=a=>a.width&&Math.min(a.right,f.right)-Math.max(a.left,f.left)>1&&Math.min(a.bottom,f.bottom)-Math.max(a.top,f.top)>1;
      return [c.top<s.top-1||c.bottom>s.bottom+1||c.left<s.left||c.right>s.right?'рисунок вышел из сцены':'',over(c)?'кнопка на рисунке':'',over(j)?'кнопка на заданиях':'',c.width<90?'рисунок мелкий':''].filter(Boolean)}""")
    assert not bad,(page.viewport_size,bad)

def positioner(page,unit):
    """Панель, учебник и журнал позиционера. Для Maxonic — урок целиком через кнопки."""
    job,keys=POS[unit]
    if unit=='asd':
        page.click('[data-q="panel"]')
    else:
        assert page.is_hidden('#views') and page.is_hidden('#stage') and page.is_visible('#hmi')
    assert page.is_hidden('#tutor')
    assert page.locator('#tabs button').all_text_contents()[-4:]==['PG','Tissin','Samson','Maxonic'],page.locator('#tabs button').all_text_contents()
    # Рисунок целиком в сцене, рядом ход и давление; кнопка «На весь экран» не лежит ни на строке заданий, ни на рисунке.
    page.evaluate("CIFrame.open('ctl')")
    face_fits(page)
    assert page.is_visible('#faceRead') and page.is_visible('#recBtn') and page.is_visible('#pause')
    page.evaluate("CIFrame.open('see')")
    assert page.is_visible('#meter') and page.is_visible('#crumb')
    assert page.locator('#presets').count()==0
    page.fill('#drive','12')
    assert page.input_value('#drive')=='12'
    page.click('.fFull')
    assert page.is_visible('#hmi .case') and page.is_visible('#increase') and page.is_visible('#faceRead')
    face_fits(page)
    page.fill('#drive','4')
    assert page.input_value('#drive')=='4'
    if unit!='asd':
        assert page.locator('.quickHide').count()==0
    page.click('.fFull')
    lesson(page,job)
    assert page.is_hidden('aside') and page.is_visible('#safe')
    assert page.locator('#hmi [data-key]').count()==keys and page.is_visible('#tutor')
    assert page.locator('#tSteps li').count()>2 and page.inner_text('#tProg').startswith('0 /')
    for w,h in [(320,568),(360,640),(360,780),(430,932),(844,390),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(unit,w)
        # Шаг урока, рисунок с клавишами, ток и разрешение хода видны одновременно.
        face_fits(page)
        assert all(page.is_visible(x) for x in ('#tSteps .now','#drive','#safe')),(unit,w,h)
    if unit=='asd':
        assert page.is_visible('#lcd')
        page.click('[data-key="M"]')
    if unit=='maxonic':
        before=page.locator('#ops li:not(.empty)').count()
        page.click('#safe')
        for key,hold in [('M',3300),('M',0),('U',0),('M',0),('U',0),('M',0),('M',3300)]:
            page.click(f'#hmi [data-key="{key}"]',delay=hold)
        page.wait_for_function("document.querySelector('#tProg').textContent.startsWith('7 / 7')")
        page.fill('#drive','20')
        page.wait_for_function("parseFloat(document.querySelector('#actual').textContent.replace(',','.'))>98",timeout=20000)
        page.click('#tConfirm')
        page.wait_for_selector('#tDone',state='visible')
        assert page.locator('#ops li:not(.empty)').count()==before+1
        page.evaluate("CIFrame.open('plot')")
        assert 'Инверсия Maxonic' in page.inner_text('#ops')
        lesson(page,'cal')
        page.click('#safe')
        # Ошибка обучаемого: группа P2 и чужой параметр. Шаг не засчитан, учебник ведёт обратно.
        for key,hold in [('M',3300),('M',0),('U',0),('M',0)]:
            page.click(f'#hmi [data-key="{key}"]',delay=hold)
        assert page.inner_text('#tProg').startswith('1 /'),page.inner_text('#tProg')
        for w,h in [(320,568),(360,640),(412,915),(430,932),(390,844)]:
            page.set_viewport_size(dict(width=w,height=h))
            assert 'A/M' in page.inner_text('#guide'),page.inner_text('#guide')
            g=page.evaluate("(()=>{const e=document.getElementById('guide');return [e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]})()")
            assert max(g)<=1,('подсказка обрезана',w,g)
        # Дальше только по подсветке кнопки: из любого места до запуска калибровки.
        for _ in range(20):
            a=page.evaluate("Tutor.action()")
            if not a or not a.get('k'): break
            page.click(f'#hmi [data-key="{a["k"]}"]',delay=3300 if a.get('code','')[:1]=='L' and len(a['code'])==2 else 0)
        assert 'STEP1' in page.get_attribute('#hmi .mxLcd','aria-label')
        page.wait_for_function("document.querySelector('#tProg').textContent.startsWith('6 / 7')",timeout=60000)
        page.click('#hmi [data-key="M"]')
        page.wait_for_function("document.querySelector('#tProg').textContent.startsWith('7 / 7')")
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        own_operation(page)
    if page.is_visible(QUIT):
        page.click(QUIT)
    page.click('#jKeys')
    assert page.evaluate("!document.getElementById('log').hidden") and page.is_hidden('#jOpsBox')
    page.click('#jOps')
    page.click('#jFull')
    assert page.evaluate("document.getElementById('journal').classList.contains('open')")
    # Журнал закрывает весь экран и не просвечивает.
    page.wait_for_function("(()=>{const j=document.getElementById('journal'),r=j.getBoundingClientRect();return r.top<=0&&r.left<=0&&r.bottom>=innerHeight&&getComputedStyle(j).backgroundColor!=='rgba(0, 0, 0, 0)'})()")
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.keyboard.press('Escape')
    assert not page.evaluate("document.getElementById('journal').classList.contains('open')")
    if unit=='asd':
        page.click('[data-q="two"]')

MX=[('M',3300),('M',0),('U',0),('M',0),('U',0),('M',0),('M',3300)]
def own_operation(page):
    """Своя операция: запись нажатий, название, пункт в списке заданий, прохождение, журнал, удаление."""
    page.click(QUIT)
    page.click('#recBtn')
    assert page.get_attribute('#recBtn','aria-pressed')=='true' and page.is_visible('#recAbort')
    page.click('#safe')
    for key,hold in MX:
        page.click(f'#hmi [data-key="{key}"]',delay=hold)
    assert page.locator('#tSteps li').count()==8,page.locator('#tSteps li').all_inner_texts()
    page.click('#recBtn')
    assert page.is_visible('#recInput') and page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.click('#recSave')
    assert page.is_visible('#tMsg') and 'название' in page.inner_text('#tMsg')
    page.fill('#recInput','Инверсия по записи')
    page.press('#recInput','Enter')
    assert page.input_value('#mission').startswith('u:')
    assert page.locator('#mission optgroup[label="Мои операции"] option').all_inner_texts()==['Инверсия по записи']
    assert page.inner_text('#tTitle')=='Инверсия по записи' and page.inner_text('#tProg')=='0 / 8'
    before=page.locator('#ops li:not(.empty)').count()
    page.click('#safe')
    for key,hold in MX:
        page.click(f'#hmi [data-key="{key}"]',delay=hold)
    page.wait_for_function("document.querySelector('#tProg').textContent.startsWith('8 / 8')")
    page.wait_for_function("parseFloat(document.querySelector('#actual').textContent.replace(',','.'))>98",timeout=20000)
    page.click('#tConfirm')
    page.wait_for_selector('#tDone',state='visible')
    assert page.locator('#ops li:not(.empty)').count()==before+1 and 'Инверсия по записи' in page.inner_text('#ops')
    page.click('#recRen')
    page.fill('#recInput','Инверсия FV-217B')
    page.click('#recSave')
    assert page.locator('#mission optgroup option').all_inner_texts()==['Инверсия FV-217B']
    # Запись уходит текстом и возвращается под своим названием; текст с шагами проходится вручную.
    shared=page.evaluate("CIOps.toText({...JSON.parse(localStorage.getItem('cis.ops'))[0],recorded:true})")
    page.click('#recDel');page.click('#recDel')
    assert page.locator('#mission optgroup').count()==0 and page.input_value('#mission')=='free'
    for text in [shared,'Осмотр\n1. Проверьте линейку\n2. Проверьте воздух']:
        page.click('#opAdd')
        page.fill('#opText',text)
        page.click('#opSave')
        page.wait_for_selector('.ciOps',state='detached')
    assert page.locator('#mission optgroup option').all_inner_texts()==['Осмотр','Инверсия FV-217B']
    page.select_option('#mission',label='Инверсия FV-217B')
    assert page.inner_text('#tProg')=='0 / 8' and page.is_hidden('#tStep')
    page.click('#recDel');page.click('#recDel')
    page.select_option('#mission',label='Осмотр')
    page.click('#tStep');page.click('#tStep')
    page.click('#tConfirm')
    page.wait_for_selector('#tDone',state='visible')
    page.click('#recDel');page.click('#recDel')
    assert page.locator('#mission optgroup').count()==0 and page.evaluate('document.documentElement.scrollWidth<=innerWidth')

STUDY="""()=>{
  // Шаг целиком и рабочий экран видны вместе, ничего не прокручено и не накрыто.
  const box=e=>document.querySelector(e).getBoundingClientRect(),c=box('#coach,.coach'),s=box('#rig,#screen'),r=[];
  if(c.top<0||c.bottom>innerHeight+1)r.push('шаг '+[c.top,c.bottom].map(Math.round));
  if(s.top<c.bottom-1)r.push('экран под шагом');
  if(document.querySelector('#rig')?s.bottom>innerHeight+1:innerHeight-s.top<200)r.push('экран '+[s.top,s.bottom].map(Math.round));
  if(document.querySelector('#rig')&&s.height<240)r.push('прибор мелкий');
  return r.length?innerWidth+'×'+innerHeight+' '+r.join('; '):''}"""
PHONES=[(360,640),(390,780),(390,844)]
def together(lab):
    """Инструкция и экран видны вместе на телефонах. Во вложенной автономной странице размер окна не меняем."""
    if not hasattr(lab,'set_viewport_size'):
        return
    for w,h in PHONES:
        lab.set_viewport_size(dict(width=w,height=h))
        lab.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        bad=lab.evaluate(STUDY)
        assert not bad,(bad,lab.locator('#coach').inner_text())

def calibrator(lab):
    """SG-004A: первый урок по подсказкам на кнопках прибора, ток в цепи и обрыв."""
    lab.locator('#face').wait_for()
    for n in range(17):
        if n%4==0:
            together(lab)
        lab.locator('#pad .hint').click()
    together(lab)
    assert lab.locator('#pad .hint').count()==0 and 'done' in lab.locator('#coach').get_attribute('class')
    assert lab.locator('#read').inner_text().startswith('12,00')
    lab.locator('#fault').click()
    assert not lab.locator('#read').inner_text().startswith('12,00')
    lab.locator('#expand').click()
    assert lab.locator('#expand').get_attribute('aria-label')=='Свернуть'
    lab.locator('#expand').click()
    lab.locator('#free').click()
    assert lab.locator('#pad .hint').count()==0

def handheld(lab,unit):
    """РЗУ-420 и SIC-H375: урок по подсказкам на панели, итог, обрыв, полный экран и практика."""
    lab.locator('#face').wait_for()
    lesson,start,end=(6,'12,00','0,00') if unit=='rzu420' else (9,'9,000','0,000')
    if hasattr(lab,'set_viewport_size'):
        lab.locator('#book').click()
        ids=lab.locator('[data-i]').evaluate_all('x=>x.map(b=>b.dataset.i)')
        lab.locator('#shut').click()
        for i in ids:
            lab.locator('#book').click()
            lab.locator(f'[data-i="{i}"]').click()
            together(lab)
    lab.locator('#book').click()
    lab.locator(f'[data-i="{lesson}"]').click()
    while lab.locator('#pad .hint').count():
        lab.locator('#pad .hint').click()
    lab.locator('#coach.done').wait_for()
    lab.locator('#read',has_text=start).wait_for()
    lab.locator('[data-t="fault"]').click()
    lab.locator('#read',has_text=end).wait_for()
    lab.locator('#expand').click()
    assert lab.locator('#expand').get_attribute('aria-label')=='Свернуть'
    lab.locator('[data-k="PWR"]').click(delay=1300)
    assert 'выключен' in lab.locator('#face').get_attribute('aria-label')
    lab.locator('#expand').click()
    lab.locator('#free').click()
    assert lab.locator('.hint').count()==0
    lab.locator('#info').click()
    assert 'не заменяет РЭ' in lab.locator('#content').inner_text()
    lab.locator('#shut').click()

def hart_or_loop(lab,unit):
    if unit in ('rzu420','h375'): handheld(lab,unit)
    elif unit=='sg004a': calibrator(lab)
    else: communicator(lab)

def communicator(lab):
    def tap(key):
        lab.locator(f'[data-a="{key}"]').first.click()
    lab.locator('#num2').wait_for()
    assert lab.locator('#num2').inner_text()=='12.00'
    assert lab.locator('#view canvas').count()==int(not FALLBACK)
    for key in ('analog','range','upper20','send'):
        tap(key)
    assert lab.locator('#num2').inner_text()=='8.00'
    tap('devices')
    assert lab.locator('.devList button').count()==8 and lab.locator('.devList .on').count()==1
    tap('pick1')
    lab.locator('#dialog').wait_for(state='hidden')
    tap('rootmenu')
    tap('exercise')
    assert lab.locator('#num2').inner_text()=='32.0'
    lab.locator('#health.bad').wait_for(timeout=20000)
    tap('alerts')
    assert 'Travel Deviation Alert' in lab.locator('#content').inner_text()
    lab.locator('#fold').click()
    assert not lab.locator('#screen').is_visible()
    lab.locator('#fold').click()
    tap('devices')
    tap('pick0')
    assert lab.locator('#num2').inner_text()=='8.00'


def widths(page,unit):
    for w,h in [(320,568),(360,780),(390,844),(412,915),(430,932),(844,390),(1280,800),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(unit,w)

def level(lab,item):
    """Уровнемер: модель следует за продуктом, отказ меняет ток. У ТЭКФЛЕКС работает меню."""
    lab.locator('#vLevel',has_text='1,400').wait_for(state='attached')
    assert lab.locator('#title').inner_text()==item['title']
    assert lab.locator('#view canvas').count()==int(not FALLBACK)
    openin(lab,'#slider').fill('2')
    lab.locator('#vLevel',has_text='2,000').wait_for(state='attached')
    openin(lab,'#failure').select_option('probe')
    tek=item['id']=='tekflex'
    lab.locator('#vAmp',has_text='22,50' if tek else '21,75').wait_for(state='attached')
    # Показания читаются в своём разделе и в углу сцены.
    openin(lab,'#vAmp')
    assert lab.locator('#vAmp').is_visible()
    lab.locator('.fRead b',has_text='22,50' if tek else '21,75').wait_for(state='attached')
    openin(lab,'#failure').select_option('ok')
    if tek:
        # Экран, клавиши и ползунок уровня стоят в одном разделе.
        openin(lab,'[data-a="keyP"]')
        assert lab.locator('#slider').is_visible() and lab.locator('#lcd').is_visible()
        for key,text in [('P',''),('M','Уровень'),('ENT','Индикация'),('M','Настройка'),('ENT','L ЧЭ'),('ESC','Настройка'),('ESC','Уровень')]:
            lab.locator(f'[data-a="key{key}"]').click()
            lab.locator('#lcd',has_text=text).wait_for()
    else:
        for key,note in [('chamber','UNZ 350'),('rope','Гибкий'),('coax','HTHP'),('rod','Жёсткий')]:
            openin(lab,f'[data-a="mount:{key}"]').click()
            lab.locator('#mountNote',has_text=note).wait_for()
            lab.locator(f'[data-a="mount:{key}"][aria-pressed="true"]').wait_for()
            assert lab.locator('#valves').is_visible()==(key=='chamber')
        openin(lab,'#sThr').wait_for()
    # Режимы просмотра и полный экран сцены.
    if not FALLBACK:
        # Отказ мог оставить свой вид, повторное нажатие его выключит: начинаем с «3D».
        for key in ('solid','cut','xray','explode','solid'):
            openin(lab,'#tools #'+key).click()
            assert lab.locator('#tools [aria-pressed="true"]').evaluate_all('x=>x.map(b=>b.id)')==[key]
        openin(lab,'#slider')
        before=lab.locator('#scene').evaluate('x=>x.offsetHeight')
        lab.locator('.fFull').click()
        assert lab.locator('#scene').evaluate('x=>x.offsetHeight')>before+60 and lab.locator('#slider').is_visible()
        lab.locator('.fFull').click()
    openin(lab,'#reset').click()
    lab.locator('#vLevel',has_text='1,400').wait_for(state='attached')

def column(lab,item):
    """Уровнемер на колонке: вентили отсекают колонку, отказ меняет ток. ADL9 проверяют грузами, у AML9 работают клавиши M, S, Z."""
    mag=item['id']=='aml9'
    here='400,0 мм' if mag else '300,0 мм'
    amp=lambda v:lab.locator('#vAmp',has_text=v).wait_for(state='attached')
    lab.locator('#vLevel',has_text=here).wait_for(state='attached')
    assert lab.locator('#title').inner_text()==item['title']
    assert lab.locator('#view canvas').count()==int(not FALLBACK)
    openin(lab,'#slider').fill('600')
    amp('16,00' if mag else '20,00')
    openin(lab,'#failure').select_option('sunk' if mag else 'chain')
    amp('3,80' if mag else '20,50')
    lab.locator('.fRead b',has_text='3,80' if mag else '20,50').wait_for(state='attached')
    openin(lab,'#failure').select_option('ok')
    amp('16,00' if mag else '20,00')
    # Закрытый нижний вентиль запирает уровень в колонке.
    openin(lab,'#bLow').click()
    lab.locator('#bLow',has_text='закрыт').wait_for()
    lab.locator('body').evaluate('()=>new Promise(r=>setTimeout(r,2500))')
    openin(lab,'#slider').fill('200')
    lab.locator('body').evaluate('()=>new Promise(r=>setTimeout(r,1500))')
    assert lab.locator('#vAmp').text_content().startswith('16,00' if mag else '20,00')
    if mag:
        openin(lab,'[data-a="keyM"]')
        assert lab.locator('#lcd').is_visible()
        before=lab.locator('#lcd').get_attribute('aria-label')
        lab.locator('[data-a="keyM"]').click()
        lab.locator('body').evaluate("(_,was)=>new Promise((ok,no)=>{const end=performance.now()+5000;(function f(){document.getElementById('lcd').getAttribute('aria-label')!==was?ok():performance.now()>end?no(Error('экран не сменился')):setTimeout(f,50)})()})",before)
        for key in ('mlt','mst'):
            openin(lab,f'[data-a="probe:{key}"]').click()
            lab.locator(f'[data-a="probe:{key}"][aria-pressed="true"]').wait_for()
    else:
        # Под продуктом буёк не снимают: стенд называет причину и оставляет ток прежним.
        openin(lab,'[data-a="bench:0"]').click()
        assert lab.locator('[data-a="bench:0"][aria-pressed="true"]').count()==0 and lab.locator('#toast').text_content()
        openin(lab,'#bDrain').click()
        lab.locator('#bDrain',has_text='открыт').wait_for()
        openin(lab,'#bUp').click()
        # Колонка сливается не сразу: груз встаёт, когда она пуста.
        openin(lab,'[data-a="bench:0.5"]').evaluate("b=>new Promise((ok,no)=>{const end=performance.now()+60000;(function f(){if(b.getAttribute('aria-pressed')==='true')return ok();if(performance.now()>end)return no(Error('груз не встал'));b.click();setTimeout(f,400)})()})")
        amp('12,00')
    if not FALLBACK:
        # Перед экраном только стекло: ничего из внутренностей сквозь него не торчит. Провода датчика доходят до платы.
        found=lab.locator('#view canvas').evaluate('''c=>{
          const T=THREE,I=c.ciInspector.items(),of=n=>I.filter(i=>i.name===n).flatMap(i=>i.objs),s=of('Экран')[0],bad=[];
          s.updateWorldMatrix(true,false);
          const all=I.filter(i=>!/^(Стекло окна|Крышка с окном)$/.test(i.name)).flatMap(i=>i.objs).filter(o=>o.visible);
          const dir=new T.Vector3(0,0,-1).transformDirection(s.matrixWorld),box=new T.Box3().setFromBufferAttribute(s.geometry.attributes.position);
          for(const x of [-.9,-.45,0,.45,.9])for(const y of [-.9,0,.9]){
            const p=s.localToWorld(new T.Vector3(x*box.max.x,y*box.max.y,0)).addScaledVector(dir,-.1),h=new T.Raycaster(p,dir).intersectObjects(all,true)[0];
            if(h?.object!==s)bad.push([x,y,h?.object.name||h?.object.parent?.name]);
          }
          const at=o=>new T.Box3().setFromObject(o),board=at(of('Плата электроники')[0]),wires=['Провода тензорезисторов','Провода катушки','Провода герконов'].flatMap(of).filter(o=>o.visible);
          return [bad,wires.length,wires.every(w=>at(w).intersectsBox(board))]}''')
        assert found==[[],1,True],found
        for key in ('solid','cut','xray','explode','solid'):
            openin(lab,'#tools #'+key).click()
            assert key in lab.locator('#tools [aria-pressed="true"]').evaluate_all('x=>x.map(b=>b.id)')
    openin(lab,'#reset').click()
    lab.locator('#vLevel',has_text=here).wait_for(state='attached')

def temperature(lab,item):
    """Температура: модель следует за процессом, крышка, переключатель аварии, омметр, отказ с откатом."""
    pressed=lambda key,on='true':lab.locator(f'#{key}[aria-pressed="{on}"]').wait_for(state='attached')
    lab.locator('#vAmp',has_text='12,00').wait_for(state='attached')
    assert lab.locator('#title').inner_text()==item['title']
    assert lab.locator('#view canvas').count()==int(not FALLBACK) and lab.locator('#view .tScheme').count()==int(FALLBACK)
    # По умолчанию прибор закрыт крышкой: омметр и переключатель недоступны.
    pressed('lid2','false')
    openin(lab,'#dip').click()
    lab.locator('#toast',has_text='крышкой').wait_for()
    pressed('dip')
    lab.locator('#ohm',has_text='Снимите крышку').wait_for()
    lab.locator('#lid2').click()
    pressed('lid2')
    lab.locator('#dip').click()
    lab.locator('#toast',has_text='Снимите питание').wait_for()
    lab.locator('#power').click()
    lab.locator('#vAmp',has_text='0,00').wait_for(state='attached')
    lab.locator('#dip').click()
    pressed('dip','false')
    lab.locator('[data-a="ohm:2-3"]').click()
    lab.locator('#ohm',has_text='157,').wait_for()
    # Отказ открывает нужное место и возвращается целиком.
    openin(lab,'#failure').select_option('open1')
    openin(lab,'#ohm')
    lab.locator('#ohm',has_text='обрыв').wait_for()
    lab.locator('#power').click()
    lab.locator('#state',has_text='Авария').wait_for(state='attached')
    lab.locator('#vAmp',has_text='3,60').wait_for(state='attached')
    openin(lab,'#failure').select_option('ok')
    # Шкала пишется в прибор, неверная — нет.
    openin(lab,'#sUrv').fill('200')
    lab.locator('#sUrv').blur()
    lab.locator('#vAmp',has_text='16,00').wait_for(state='attached')
    lab.locator('#sUrv').fill('0')
    lab.locator('#sUrv').blur()
    lab.locator('#err').filter(has_text=re.compile('.')).wait_for()
    # Схема с живыми числами и режимы 3D.
    if not FALLBACK:
        openin(lab,'#two').click()
        lab.locator('#scheme .tScheme').wait_for()
        for key in ('cut','xray','explode','solid'):
            openin(lab,'#tools #'+key).click()
            assert not lab.locator('#scheme').is_visible()
            assert lab.locator('#tools [aria-pressed="true"]').evaluate_all('x=>x.map(b=>b.id).filter(x=>x!=="lid")')==[key]
        lab.locator('.viewBar [data-view="back"]').first.evaluate('b=>b.click()')
        pressed('lid2','false')
    openin(lab,'#reset').click()
    lab.locator('#vAmp',has_text='12,00').wait_for(state='attached')
    pressed('lid2','false')

def flowmeter(lab,item):
    """Расходомер: модель, меню дисплея кнопками, крышка, защита записи, отказ с откатом, настройка."""
    lab.locator('#vAmp',has_text='12,00').wait_for(state='attached')
    assert lab.locator('#title').inner_text()==item['title']
    assert lab.locator('#view canvas').count()==int(not FALLBACK) and lab.locator('#view .tScheme').count()==int(FALLBACK)
    # Меню на дисплее: вход, «Управление», выход удержанием двух кнопок.
    says=lambda t:lab.locator(f'#lcd[aria-label*="{t}"]').wait_for(state='attached')
    says('2000')
    openin(lab,'[data-a="key:E"]').click()
    says('Главное меню')
    lab.locator('[data-a="key:ESC2"]').click()
    says('10-FT-106')
    # WP под дисплеем: сначала крышка, затем запись закрыта.
    openin(lab,'#wpB').click()
    lab.locator('#toast',has_text='снимите крышку').wait_for()
    lab.locator('#lid2').click()
    lab.locator('#lid2[aria-pressed="true"]').wait_for()
    lab.locator('#wpB').click()
    lab.locator('#wpB[aria-pressed="true"]').wait_for()
    openin(lab,'#c-dia').fill('200')
    lab.locator('#c-dia').blur()
    lab.locator('#err',has_text='WP').wait_for()
    openin(lab,'#wpB').click()
    openin(lab,'#c-dia').fill('200')
    lab.locator('#c-dia').blur()
    lab.locator('#vAmp',has_text='18,22').wait_for(state='attached')
    lab.locator('#c-dia').fill('150')
    lab.locator('#c-dia').blur()
    lab.locator('#vAmp',has_text='12,00').wait_for(state='attached')
    # Отказ виден и возвращается целиком.
    openin(lab,'#failure').select_option('sensor')
    lab.locator('#vAmp',has_text='22,50').wait_for(state='attached')
    lab.locator('#alerts',has_text='F004').wait_for(state='attached')
    openin(lab,'#failure').select_option('ok')
    lab.locator('#vAmp',has_text='12,00').wait_for(state='attached')
    if not FALLBACK:
        openin(lab,'#two').click()
        lab.locator('#scheme .tScheme').wait_for()
        for key in ('cut','xray','explode','solid'):
            openin(lab,'#tools #'+key).click()
            assert not lab.locator('#scheme').is_visible()
            assert lab.locator('#tools [aria-pressed="true"]').evaluate_all('x=>x.map(b=>b.id).filter(x=>x!=="lid")')==[key]
    openin(lab,'#reset').click()
    lab.locator('#lid2[aria-pressed="false"]').wait_for(state='attached')
    lab.locator('#vAmp',has_text='12,00').wait_for(state='attached')

def loop_app(page):
    """Приложение петли: ток на клеммах мА и отказ подать питание в запитанную петлю."""
    def tap(key):
        page.locator(f'[data-a="{key}"]').first.click()
    tap('devices')
    tap('pick0')
    for key in ('rootmenu','app','lwma'):
        tap(key)
    # В петле 5 bar из 20: диапазон изменён в communicator()
    page.wait_for_function("document.querySelector('.gauges').innerText.includes('8,00')")
    for key in ('lwpwr','lpower'):
        tap(key)
    page.wait_for_function("document.querySelector('#content').innerText.includes('уже')")
    tap('lwhart')

def steps(page,unit):
    """Урок уровнемера по шагам: на каждом видны инструкция и подсвеченный элемент, у ТЭКФЛЕКС — экран с клавишами."""
    lcd=['#lcd']+[f'[data-a="key{k}"]' for k in ('ESC','P','M','ENT')]
    while not page.locator('.coach.ok').count():
        name=page.inner_text('.coach .coachHead b')
        page.wait_for_timeout(200)
        hint=page.evaluate("(e=>e?e.dataset.a||e.id:'')(document.querySelector('.courseHint'))")
        # Шаг с ползунком или списком отказа делают на стенде, а не клавишами прибора. Эхограмма и «Показания» сами показывают нужное, угол сцены там не проверяем.
        # Без WebGL показания температурника стоят на схеме.
        beside(page,*(['#lcd'] if unit=='tmass' and hint.startswith('key') else ['#view .tScheme'] if unit in ('tt644','tmass') and FALLBACK else ['#view .a9Scheme'] if unit in ('adl9','aml9') and FALLBACK else ['#view svg'] if unit=='5300' and FALLBACK else ['#scheme .tScheme'] if unit=='tmass' and page.locator('#scheme .tScheme').is_visible() else (['#scheme'] if page.is_visible('#scheme') else ['.fRead b']) if unit=='dp-level' else lcd if unit=='tekflex' and (not hint or hint.startswith('key')) else [] if unit=='tekflex' or hint in ('echo','state') else ['.fRead b']))
        page.evaluate("""async name=>{
          for(const end=performance.now()+60000;performance.now()<end;await new Promise(r=>setTimeout(r,60))){
            const c=document.querySelector('.coach');
            if(c.querySelector('.coachHead b').innerText!==name)return;
            (c.querySelector('[data-answer=yes]')||c.querySelector('.coachGo button'))?.click();
          }
          throw Error('шаг не пройден: '+name)}""",name)

TREX=[(360,640),(390,844),(844,390),(412,915),(430,932),(390,780)]

# Полоса шага, прибор и Trex не накрывают друг друга и помещаются в окно без прокрутки.
APART='''()=>{
 const box=q=>{const e=document.querySelector(q),r=e?.getBoundingClientRect();return r?.width&&r.height?r:null};
 const over=(a,b)=>a&&b&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;
 const k=box('.coach'),t=box('#trex'),q=box('#screen'),sc=box('#scene'),nav=box('#nav'),go=[...document.querySelectorAll('.coachGo button')].map(b=>b.getBoundingClientRect()),bad=[];
 if(!k||k.top<0||k.bottom>innerHeight)bad.push('полоса вне экрана');
 for(const [n,x,y] of [['полоса и Trex',k,t],['полоса и прибор',k,sc],['прибор и Trex',sc,t]])if(over(x,y))bad.push('накрывают: '+n);
 for(const x of [t,nav])if(x&&(x.top<0||x.bottom>innerHeight+1||x.right>innerWidth+1))bad.push('Trex вне экрана');
 if(q&&q.height<120)bad.push('экран Trex низкий '+q.height);
 for(const g of go)if(g.top<k.top||g.bottom>k.bottom+1||g.right>k.right)bad.push('кнопка шага не видна');
 if(document.documentElement.scrollWidth>innerWidth)bad.push('ширина');
 return bad.length?bad.join('; ')+' '+[k,t,sc].map(r=>r&&[r.left,r.top,r.right,r.bottom].map(Math.round)):''}'''

def coachroom(page):
    """Экран урока Trex: на всех размерах, рядом с прибором и развёрнутым, обычным и крупным шрифтом."""
    page.click('#models button');page.click('.devList [data-a="pick3"]')
    for size in TREX+[(740,360),(1280,800)]:
        page.set_viewport_size(dict(zip(('width','height'),size)))
        for font in ('','20px'):
            page.evaluate("f=>{document.documentElement.style.fontSize=f;document.getElementById('bigFont')?.remove();if(f){const s=document.createElement('style');s.id='bigFont';s.textContent=`body,.coachText,.coachWhy,.coach button{font-size:${f}!important}`;document.head.append(s)}}",font)
            for key,n in (('t-hook',1),('t-on',1)):
                page.evaluate("k=>{document.querySelector('#lessons').click();document.querySelector(`[data-lesson=\"${k}\"]`).click()}",key)
                name=lambda: page.inner_text('.coachHead b')
                for _ in range(n):
                    was=name()
                    page.locator('.coachGo button').last.click()
                    page.wait_for_function("w=>document.querySelector('.coachHead b').innerText!==w",arg=was)
                page.wait_for_timeout(150)
                assert page.evaluate(APART)=='',(size,font,key,page.evaluate(APART))
                if key=='t-hook':
                    # Щупы ставят на приборе: разворот Trex откладывается, стенд остаётся
                    if size==(390,844):
                        page.locator('#big').click()
                        assert not page.evaluate("document.body.classList.contains('big')") and page.is_visible('#hook')
                    continue
                page.locator('#big').click()
                for _ in range(2):
                    page.wait_for_timeout(100)
                    assert page.evaluate("document.body.classList.contains('big')") and page.evaluate(APART)=='',(size,font,'big',page.evaluate(APART))
                    page.locator('.coachTip').click()
                page.locator('#big').click()
            page.locator('.coach [aria-label="Закончить урок"]').click()
    page.evaluate("document.documentElement.style.fontSize='';document.getElementById('bigFont')?.remove();localStorage.removeItem('cis.coach.why')")
    print('✓ Экран урока Trex',flush=True)

def folded(page):
    """Рядом с Trex только прибор. Свёрнутый Trex — одна строка внизу: ползунок и виды открыты, ничего не накрыто, «Показать» и нажатие на строку возвращают экран."""
    fits='''()=>{
     const box=q=>document.querySelector(q).getBoundingClientRect(),t=box('#trex'),bad=[];let y=0;
     for(const q of ['.coach','#scene','#tools','#panel','#trex']){const r=box(q);if(!r.height)continue;
      if(r.right>innerWidth+1||r.bottom>innerHeight+1)bad.push('вне экрана '+q);
      if(q!=='.coach'&&q!=='#trex'&&r.right>t.left&&r.left<t.right&&r.bottom>t.top+1)bad.push('Trex накрыл '+q)}
     if(t.height>70)bad.push('строка Trex '+t.height);if(box('#scene').height<90)bad.push('сцена '+box('#scene').height);
     if(document.documentElement.scrollWidth>innerWidth)bad.push('ширина');
     const a=box('#readout');for(const b of document.querySelectorAll('.viewBar button')){const r=b.getBoundingClientRect();if(r.width&&r.left<a.right-1&&a.left<r.right-1&&r.top<a.bottom-1&&a.top<r.bottom-1)bad.push('ток под кнопкой')}
     return bad.join('; ')}'''
    page.click('#models button')
    page.click('.devList [data-a="pick5"]')
    for size in TREX+[(740,360),(1280,800)]:
        page.set_viewport_size(dict(zip(('width','height'),size)))
        portrait=size[0]<=820 and size[1]>size[0]
        for key in (False,True):
            if key:
                page.evaluate("()=>{document.querySelector('#lessons').click();[...document.querySelectorAll('[data-lesson]')].find(b=>/Измеренные/.test(b.textContent)).click()}")
                # До первого шага, который делают на экране Trex
                page.wait_for_function("()=>{const h=document.querySelector('.courseHint');if(h?.closest('#trex')&&h.closest('#screen'))return true;(document.querySelector('.coach [data-answer=yes]')||document.querySelector('.coachGo button'))?.click();return false}",polling=150)
            if portrait:
                assert page.is_hidden('#panel') and page.is_hidden('#tools') and page.is_hidden('.viewBar [data-view="light"]') and page.is_visible('#wide'),(size,key)
            page.click('#fold');page.wait_for_timeout(200)
            assert page.is_hidden('#screen') and page.is_visible('#slider') and page.is_visible('#tools') and page.is_visible('.viewBar [data-view="light"]'),(size,key)
            assert page.evaluate(fits)=='',(size,key,page.evaluate(fits))
            if key:
                page.wait_for_selector('#fold.courseHint')
                page.click('.coachGo button')
            else:
                page.click('#mini')
            assert page.is_visible('#screen') and page.locator('#fold.courseHint').count()==0,(size,key)
        page.locator('.coach [aria-label="Закончить урок"]').click()
    print('✓ Свёрнутый Trex',flush=True)

def course(page,unit=None):
    """Каждый урок проходится до конца кнопкой «Показать», «Дальше» и верными ответами. Уроки Trex идут на разных экранах, через один — с развёрнутым Trex."""
    if unit:
        page.click('#lessons,#bookBtn')
        ids=page.locator('[data-lesson]').evaluate_all('x=>x.map(b=>b.dataset.lesson)')
        page.locator('.courseList [aria-label="Закрыть"]').click()
    if unit:
        ids=[x for x in ids if unit in ('tt644','tmass','dp-level') or x[0]=={'tekflex':'t','adl9':'d','aml9':'m'}.get(unit,'r')]
    else:
        group,about=page.evaluate("()=>[Object.fromEntries(TrexLessons.map(l=>[l.id,parseInt(l.g)])),Object.fromEntries(TrexLessons.map(l=>[l.id,l.on??null]))]")
        ids=list(group);own=[x for x in ids if about[x] is None]
        assert len(ids)>=80 and len(own)>=6
        # Книжка: уроки самого Trex, за ними только выбранный прибор. Вместе по всем приборам — каждый урок
        seen=set(own)
        for j in range(8):
            page.click('#models button');page.click(f'.devList [data-a="pick{j}"]');page.click('#lessons')
            got=page.locator('[data-lesson]').evaluate_all('x=>x.map(b=>b.dataset.lesson)')
            mine=[x for x in ids if about[x]==j]
            assert mine and got==own+mine and page.locator('.coursePart').count()==2,(j,got)
            page.locator('.courseJump button').nth(1).click()
            seen|=set(mine);page.locator('.courseList [aria-label="Закрыть"]').click()
        assert seen==set(ids)
        ids=[x for x in ids if {'trex:base':group[x]<7,'trex:644':group[x]==7,'trex:clone':7<group[x]<10,'trex:tmass':group[x]==10,'trex:a9':group[x]>10}[TASK]]
    assert len(ids)>=4
    for n,key in enumerate(ids):
        t0=time.time()
        if not unit:
            page.set_viewport_size(dict(zip(('width','height'),TREX[n%len(TREX)])))
        if not unit and about[key] is not None:
            page.click('#models button');page.click(f'.devList [data-a="pick{about[key]}"]')
        page.click('#lessons,#bookBtn')
        page.click(f'[data-lesson="{key}"]')
        if unit:
            steps(page,unit)
        elif n%2:
            page.evaluate("document.querySelector('#big').click()")
        passed=page.evaluate("""async apart=>{
          const trex=document.querySelector('#trex'),check=trex&&eval(apart);
          let shown='';
          for(const end=performance.now()+90000;performance.now()<end;await new Promise(r=>setTimeout(r,60))){
            const c=document.querySelector('.coach');
            if(c.classList.contains('ok'))return true;
            if(document.documentElement.scrollWidth>innerWidth)return 'ширина: '+c.innerText;
            // Trex: шаг, экран и подсвеченная кнопка видны вместе, без прокрутки страницы.
            if(trex){
              const bad=check();
              if(bad)return bad+' '+c.innerText;
              // Кнопку проверяем, когда шаг только появился: после нажатия список экрана может уйти.
              const k=c.getBoundingClientRect(),h=document.querySelector('.courseHint')?.getBoundingClientRect(),step=c.querySelector('.coachHead')?.innerText;
              if(h&&h.height&&step!==shown){shown=step;if(h.top<k.bottom-1&&h.bottom>k.top+1&&h.left<k.right-1&&h.right>k.left+1||h.top>innerHeight-20)return 'кнопка вне экрана: '+c.innerText}}
            (c.querySelector('[data-answer=yes]')||c.querySelector('.coachGo button'))?.click();
          }
          return document.querySelector('.coach').innerText;
        }""",APART)
        assert passed is True,(key,passed)
        if os.getenv('E2E_TIMES'):
            print(key,round(time.time()-t0,1),flush=True)
        if not unit:
            page.locator('.coach [aria-label="Закончить урок"]').click()
            if page.evaluate("document.body.classList.contains('big')"):
                page.locator('#big').click()
    print('✓ Уроки',unit or TASK,len(ids),flush=True)

def banner(page,url):
    """Баннер заявок: листание, точки, свёрнутый вид, где виден и где нет."""
    page.evaluate("localStorage.removeItem('cis.naryad')")
    page.goto(url+'index.html')
    page.click('[data-dir="all"]')
    wide=lambda: page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    card=lambda: page.evaluate("Math.round(document.querySelector('.adTrack').scrollLeft/document.querySelector('.adTrack').clientWidth)")
    assert page.is_visible('#ad') and page.is_hidden('#adMini')
    n=page.locator('.adCard').count()
    assert n>=1 and page.locator('.adDots button').count()==(n if n>1 else 0) and page.locator('.adUrg').count()>=1
    assert page.evaluate("[...document.querySelectorAll('.adPic img')].every(i=>i.complete&&i.naturalWidth>0)")
    if n>1:
        box=page.locator('.adTrack').bounding_box()
        y=box['y']+60
        cdp=page.context.new_cdp_session(page)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':300,'y':y}]})
        for x in range(280,60,-20):
            cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y}]})
            page.wait_for_timeout(16)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        cdp.detach()
        page.wait_for_function("document.querySelectorAll('.adDots button')[1].getAttribute('aria-current')==='true'")
        page.wait_for_timeout(600)
        assert card()==1
        page.locator('.adDots button').first.click()
        page.wait_for_function("document.querySelector('.adTrack').scrollLeft<2")
    for w,h in [(320,568),(360,780),(390,844),(412,915),(430,932),(844,390),(1280,800),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert wide(),('banner',w)
        assert page.evaluate("[...document.querySelectorAll('.adCard')].every(c=>{const b=c.querySelector('.adGo').getBoundingClientRect(),r=c.getBoundingClientRect(),p=c.querySelector('p').getBoundingClientRect();return b.height>=44&&b.bottom<=r.bottom&&p.bottom<=b.top+1})"),('banner',w)
    page.click('.adFold')
    assert page.is_hidden('#ad') and page.is_visible('#adMini')
    page.reload()
    assert page.is_hidden('#ad') and page.is_visible('#adMini')
    page.click('#adMini')
    page.click('[data-dir="valves"]')
    assert page.is_hidden('#ad') and page.is_hidden('#adMini')
    page.click('[data-dir="naryad"]')
    assert page.is_visible('#ad') and page.locator('.unit:visible').count()==1
    page.click('#find')
    page.fill('#query','клапан')
    assert page.is_hidden('#ad')
    page.click('#find')
    page.click('[data-dir="all"]')
    page.evaluate("localStorage.setItem('cis.naryad',JSON.stringify({coil:{date:'05.12.2026',time:300,remarks:0}}))")
    page.reload()
    done=page.locator('.adCard[data-job="coil"]')
    assert '05.12.2026' in done.locator('.adStamp').inner_text() and done.locator('.adGo').inner_text()=='Повторить'
    done.locator('.adGo').click()
    page.wait_for_url('**/units/naryad/index.html#coil')
    page.click('.back')
    page.wait_for_url(url+'index.html')
    page.evaluate("localStorage.removeItem('cis.naryad')")
    page.reload()
    print('✓ Баннер заявок',flush=True)

SPOT='''([node,part])=>{
 // Деталь ищем лучами от центра свободной части сцены к краям, затем сдвигаемся к середине пятна.
 const top=document.querySelector('#n-bar').getBoundingClientRect().bottom,low=document.querySelector('#n-sheet').getBoundingClientRect().top,sc=NaryadUI.scene,stage=sc.stage;
 stage.scene.updateMatrixWorld();
 const is=(x,y)=>{if(x<6||y<top+4||x>innerWidth-6||y>low-4||document.elementFromPoint(x,y)?.closest('.viewBar')||globalThis.PosKeys?.last?.hit({clientX:x,clientY:y}))return false;const h=stage.pick(x,y);return !!h&&h.node===node&&(!part||h.part===part)};
 const a=sc.anchor(node),cx=NaryadUI.node?innerWidth/2:a.x,cy=NaryadUI.node?(top+low)/2:a.y,grid=[];
 for(let y=top+6;y<low-4;y+=11)for(let x=8;x<innerWidth-6;x+=11)grid.push([x,y]);
 grid.sort((p,q)=>Math.hypot(p[0]-cx,p[1]-cy)-Math.hypot(q[0]-cx,q[1]-cy));
 const hit=grid.find(p=>is(...p));if(!hit)return null;
 let [x,y]=hit;
 for(const [dx,dy] of [[1,0],[0,1]]){let l=0,r=0;while(l<24&&is(x-dx*(l+4),y-dy*(l+4)))l+=4;while(r<24&&is(x+dx*(r+4),y+dy*(r+4)))r+=4;x+=dx*(r-l)/2;y+=dy*(r-l)/2}
 return {x,y}}'''

class Order:
    """Наряд целиком: касания 3D (без WebGL — список узлов), АРМ, прибор, панель, сдача."""
    def __init__(self,page):
        self.page=page
    def state(self,js):
        return self.page.evaluate('NaryadUI.'+js)
    def idle(self):
        self.page.wait_for_function('!NaryadUI.busy')
    def tap(self,x,y):
        self.page.touchscreen.tap(x,y)
    def start(self,job,seed,full=True):
        page=self.page
        page.goto(re.sub(r'(index\.html)?([?#].*)?$','',page.url)+f'index.html?seed={seed}#{job}')
        page.wait_for_selector('#n-go')
        assert 'Допуск' in page.inner_text('.nPaper') and 'seed' not in page.inner_text('main')
        # Размер окна в полном экране не меняется, поэтому ширины проверяем без него.
        if not full:
            page.evaluate("Element.prototype.requestFullscreen=null")
        page.click('#n-go')
        page.wait_for_selector('#n-scene.on')
        self.idle()
        page.wait_for_function('v=>!!document.fullscreenElement===v',arg=full)
    def spot(self,node,part=None):
        """Где на экране деталь. Кадр после касания может ещё подвинуться под лист — ждём, пока встанет."""
        view=lambda: self.page.evaluate('JSON.stringify([Object.values(NaryadUI.scene.stage.now),NaryadUI.scene.stage.camera.view?.offsetY])')
        was=None
        for _ in range(30):
            self.page.wait_for_timeout(600)
            seen=view()
            if seen==was:
                break
            was=seen
        p=self.page.evaluate(SPOT,[node,part])
        assert p,(node,part)
        return p
    def node(self,node):
        page=self.page
        if self.state('node')==node:
            return
        if self.state('node'):
            page.click('.nBack')
            page.wait_for_function('!NaryadUI.node')
        if FALLBACK:
            page.click(f'#n-nogl [data-node="{node}"]')
        else:
            self.idle()
            p=self.spot(node)
            self.tap(p['x'],p['y'])
        page.wait_for_function('n=>NaryadUI.node===n',arg=node)
        self.idle()
    def part(self,node,part):
        """Касание детали. Без WebGL деталь выбирают кнопкой."""
        page=self.page
        self.node(node)
        self.idle()
        if FALLBACK:
            page.click(f'#n-sheet [data-part="{part}"]')
        else:
            p=self.spot(node,part)
            self.tap(p['x'],p['y'])
        page.wait_for_function('n=>NaryadUI.part===n',arg=part)
    def screw(self,i,out):
        """Двойное касание винта."""
        page=self.page
        self.node('pos')
        self.idle()
        if FALLBACK:
            self.part('pos',f'screw{i}')
            self.act(f'pos.screw.{i}')
        else:
            p=self.spot('pos',f'screw{i}')
            twice_touch(page,p['x'],p['y'])
        page.wait_for_function('([i,out])=>NaryadUI.job.view.screws[i]===out',arg=[i,out])
        self.idle()
    def act(self,ident):
        self.page.click(f'#n-sheet [data-act="{ident}"]:not([disabled])')
        self.idle()
    def measure(self,point,mode,text):
        page=self.page
        page.click(f'[data-point="{point}"]:not([disabled])')
        self.idle()
        page.click('.nmZones button[aria-label^="'+{'V':'Постоянное','ohm':'Сопротивление','mA':'Постоянный ток'}[mode]+'"]')
        page.wait_for_function('t=>document.querySelector("#n-meter").textContent.includes(t)',arg=text)
    def unprobe(self):
        self.page.click('[aria-label="Убрать прибор"]')
        self.page.wait_for_function("!NaryadUI.layers.includes('meter')")
        self.idle()
    def arm(self):
        self.page.click('#n-armBtn')
        self.page.wait_for_selector('#n-arm.on')
        self.page.wait_for_timeout(350)
    def off(self):
        self.page.click('#n-aClose')
        self.page.wait_for_selector('#n-arm',state='hidden')
    def asu(self,*asks):
        """Просьбы к АСУ ТП: (просьба, начало ответа). Последний ответ ждём."""
        page=self.page
        page.click('#n-asuBtn')
        page.wait_for_selector('#n-asu.on')
        for ask,answer in asks:
            page.click(f'#n-sAsk [data-act="{ask}"]:not([disabled])')
            page.wait_for_function("t=>document.querySelector('#n-sLog li:last-child').textContent.startsWith(t)",arg=answer,timeout=600000)
        page.click('#n-sClose')
        page.wait_for_selector('#n-asu',state='hidden')
    def widths(self):
        for w,h in [(360,780),(412,915),(430,932),(844,390),(390,844)]:
            self.page.set_viewport_size(dict(width=w,height=h))
            assert self.page.evaluate('document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll("#n-arm.on .aBody,#n-asu.on,#n-sLog,#n-sheet,#n-bar")].every(e=>e.scrollWidth<=e.clientWidth)'),('naryad',w,self.state('layers'))
    def slide(self,ident,value):
        """Ползунок листа: винт редуктора, штурвал."""
        self.page.locator(f'#n-sheet .nRange[data-act="{ident}"] input').fill(str(value))
    def finish(self,remarks,*asks):
        page=self.page
        # Время модели идёт по кадрам: на медленной машине без видеокарты ремонт длится минуты.
        self.asu(*(asks or (('asu.steps','Пороги пройдены'),('asu.pst','PST 15 % пройден'))))
        page.wait_for_selector('#n-hand',timeout=600000)
        page.click('#n-hand')
        page.wait_for_selector('.nStamp')
        assert 'Неисправность устранена' in page.inner_text('.nVerdict')
        assert (page.locator('.nReport .warn li').count()==0)==(not remarks),page.inner_text('.nReport')
        self.page.wait_for_timeout(1100)
        self.widths()
        page.click('#n-toList')
        page.wait_for_selector('.nLog li')

def naryad(page,url):
    job=Order(page)
    page.wait_for_selector('.nTicket')
    n=page.locator('.nTicket').count()
    assert n>=1 and page.is_visible('.nEmpty')
    def silent():
        # Ни окон, ни сообщений: о неисправности говорит только прибор и клапан.
        page.wait_for_timeout(2500)
        assert page.locator('[role=alertdialog]').count()==0 and page.evaluate("!document.querySelector('#n-news.on,#n-toast.on')")
        assert not re.search('сгор|возможно',page.inner_text('#n-scene'),re.I)
    def swap(side,measured=True):
        """Снять, замерить снятую и новую, поставить новую."""
        job.part(side,'coil')
        assert page.locator('#n-sheet [data-act]').all_inner_texts()==['Проверить катушку']
        job.act(side+'.coil.check')
        page.wait_for_function("[...document.querySelectorAll('#n-sheet [data-act]')].map(b=>b.innerText).join()==='Заменить катушку,Вернуть на место'")
        job.measure(side+'.old','ohm','OL')
        if measured:
            job.measure(side+'.new','ohm','169')
        job.unprobe()
        job.act(side+'.coil.fit')
    side_of="['sovR','sovP'].find(k=>NaryadUI.job.view.cfg[k].coilBurnt)"
    if TASK=='naryad:quiet':
        # Старая ссылка открывает ту же заявку. АРМ, ПАЗ, негодная новая катушка, замер под напряжением.
        job.start('hart',3,False)
        assert 'Н-0413' in page.inner_text('#n-no')
        side=page.evaluate(side_of)
        viewer_tools(page,'job')
        assert 'call' in page.get_attribute('#n-asuBtn','class')
        job.arm()
        page.click('#n-aDev')
        assert re.search(r'Адрес опроса\s+00',page.inner_text('#n-aInfo'))
        # Каждые 4 с АРМ на 0,4 с пишет «Опрос…».
        page.wait_for_function("document.querySelector('#n-aLink').textContent==='Нет ответа'")
        assert page.text_content('#n-aPv')=='—' and page.get_attribute('#n-aSteps','aria-disabled')=='true' and page.is_hidden('#n-aPoints')
        job.widths()
        # ПАЗ: после сброса клапан ждёт новой команды.
        for act in ('arm.trip','arm.reset'):
            page.click(f'[data-act="{act}"]')
            page.click('#n-aYes')
        page.wait_for_function("document.querySelector('#n-aCmd').textContent==='ЗАКРЫТЬ'")
        job.off()
        # Без замера новая катушка негодная: хода нет, АСУ ТП отвечает фактами, причину не называет.
        job.part(side,'coil')
        job.act(side+'.coil.check')
        job.act(side+'.coil.back')
        swap(side,False)
        silent()
        job.asu(('asu.open','Команда подана, ход не подтверждён'),('asu.fuse','Предохранители целы'),('asu.steps','Прибор не отвечает по HART'))
        assert page.evaluate("NaryadUI.job.view.arm.di.closed&&NaryadUI.job.view.asu.unread===0&&!document.querySelector('#n-asuBtn').matches('.call')")
        swap(side)
        # На второй, исправной: омметр под напряжением жжёт катушку молча, 24 В остаётся.
        other='sovP' if side=='sovR' else 'sovR'
        job.part(other,'body')
        assert page.locator('#n-sheet [data-act]').count()==0
        job.part(other,'head')
        job.act(other+'.box.open')
        page.click(f'[data-point="{other}.term"]:not([disabled])')
        job.idle()
        page.click('.nmZones [data-mode="ohm"]')
        page.wait_for_function(f"NaryadUI.job.view.fuse.{other}==='coil'")
        silent()
        page.click('.nmZones button[aria-label^="Постоянное"]')
        page.wait_for_function('document.querySelector("#n-meter").textContent.includes("24")')
        job.unprobe()
        page.click('#n-asuBtn')
        page.wait_for_selector('#n-asu.on')
        job.widths()
        page.go_back()
        page.wait_for_selector('#n-asu',state='hidden')
        print('✓ Наряд: без подсказок',side,flush=True)
        page.goto(url+'units/naryad/index.html')
        page.wait_for_selector('.nTicket')
        return
    if TASK=='naryad:travel':
        travel(page,job,silent)
        return
    # Заявка целиком: катушка, предохранитель, адрес HART, проверка хода по просьбе.
    # Сначала открываем во весь экран, затем без него: ниже меняется размер окна.
    job.start('coil',5,True)
    job.start('coil',7,False)
    side=page.evaluate(side_of)
    job.part(side,'head')
    job.act(side+'.box.open')
    job.measure(side+'.term','V','24')
    job.unprobe()
    swap(side)
    job.asu(('asu.open','Команда подана, ход не подтверждён'))
    assert page.evaluate(f"NaryadUI.job.view.o.deg===0&&NaryadUI.job.view.fuse.{side}==='blown'")
    job.asu(('asu.fuse','Предохранитель цепи'),('asu.close','ЗАКР пришёл'),('asu.open','ОТКР пришёл'))
    assert page.evaluate("NaryadUI.job.view.arm.link==='none'&&!NaryadUI.job.view.done")
    # Одним действием: винты, крышка, кнопки прибора. И так же обратно.
    job.part('pos','cover')
    job.act('lid.open')
    page.wait_for_function("NaryadUI.layers.includes('panel')")
    dock_fits(page)
    page.click('#hmi .npBack')
    page.wait_for_function("!NaryadUI.layers.includes('panel')")
    job.act('lid.close')
    page.wait_for_function("!NaryadUI.job.view.open.cover&&NaryadUI.job.view.screws.every(x=>!x)&&!NaryadUI.job.view.pending.length")
    job.idle()
    for i in range(4):
        job.screw(i,True)
    job.part('pos','cover')
    job.act('pos.cover.off')
    job.measure('pos.loop','mA','20')
    page.go_back()
    page.wait_for_function("!NaryadUI.layers.includes('meter')")
    job.idle()
    job.part('pos','lcd')
    if not FALLBACK:
        page.wait_for_function("NaryadUI.layers.includes('panel')")
    else:
        job.act('pos.panel')
    page.wait_for_timeout(300)
    dock_fits(page)
    page.wait_for_timeout(1500)
    number=job.state('job.address')
    assert number>0
    for key in 'MEE'+'D'+'EE'+'D'*8+'E'+'D'*7+'E'+'D'*number+'E':
        poskey(page,key,20)
    page.wait_for_function("NaryadUI.job.view.arm.link==='ok'")
    # Связь вернулась, но сам АРМ ничего не запускает и об успехе не сообщает.
    silent()
    assert page.evaluate("!NaryadUI.job.view.arm.program&&!NaryadUI.job.view.done")
    page.click('#hmi .npBack')
    page.wait_for_function("!NaryadUI.layers.includes('panel')")
    job.part('pos','cover')
    job.act('pos.cover.on')
    for i in range(4):
        job.screw(i,False)
    page.click('.nBack')
    # Коробка соленоида осталась открытой — замечание.
    job.finish(True)
    print('✓ Наряд Н-0413',side,flush=True)
    assert page.locator('.nTicket.done').count()==1 and page.locator('.nLog li').count()==1

def travel(page,job,silent):
    """Н-0414 на 10-FV-104: вентиль, ФР, калибровка при вкрученном штурвале не помогает, штурвал, ещё одна калибровка, пороги, сдача. Затем переход между комплексами."""
    facts=lambda: job.state('job.view.arm.results.points.map(p=>p.fact)')
    def steps(ok=False):
        """Прогон порогов по просьбе: факт на 25, 50, 75 и 100 %."""
        job.asu(('asu.steps','Пороги: '))
        assert (job.state('job.view.arm.results.steps')=='ok')==ok,facts()
        return facts()
    def calibrate(*keys):
        """Калибровка кнопками прибора: клавиша и сколько её держать."""
        for key,hold in keys:
            poskey(page,key,hold)
        step="document.querySelector('#hmi .tsText').textContent.startsWith('STEP')"
        page.wait_for_function(step)
        page.wait_for_function('!'+step,timeout=600000)
    job.start('travel',1,False)
    assert 'Н-0414' in page.inner_text('#n-no') and page.inner_text('#n-tag')=='10-FV-104'
    viewer_tools(page,'job')
    job.arm()
    assert page.is_hidden('#n-aDev') and page.locator('#n-aPst').count()==0 and page.text_content('#n-aPv')=='0 %'
    job.widths()
    job.off()
    job.asu(('asu.open','Ход не подтверждён, положение 0 %'))
    silent()
    assert page.locator('#n-scene>.soundBtn').is_visible() and not page.evaluate('Object.values(CISound.levels).some(Boolean)')
    job.node('air')
    job.act('air.toggle')
    # Открыли вентиль — слышно, как воздух наполняет ФР и привод, до этого было тихо.
    page.wait_for_function('CISound.levels.feed>0||CISound.levels.posIn>0')
    low=steps()
    assert low[1]>20 and 58<low[4]<71,low
    job.node('fr')
    job.slide('fr.set',4.5)
    page.wait_for_function("document.querySelector('.nRange output').textContent==='4,5 бар'")
    job.widths()
    stop=steps()
    assert 78<stop[4]<84,stop
    # Калибровка при вкрученном штурвале: 18 мА и UP 3 с. Прибор запоминает неполный ход.
    job.asu(('asu.ma18','Задание'))
    job.part('pos','cover')
    job.act('lid.open')
    page.wait_for_function("NaryadUI.layers.includes('panel')")
    page.wait_for_timeout(1500)
    dock_fits(page)
    page.wait_for_timeout(1500)
    calibrate(('U',3400))
    page.click('#hmi .npBack')
    page.wait_for_function("!NaryadUI.layers.includes('panel')")
    if not FALLBACK:
        # Прямо от комплекса, не подходя: первое двойное касание открывает до 100 %, следующие закрывают по 25 %.
        if job.state('node'):
            page.click('.nBack')
            page.wait_for_function('!NaryadUI.node')
        job.spot('wheel')
        for want in (1,.75,.5,.25,0,.25,.5,.75):
            twice_touch(page,*page.evaluate(RIM,[1,'NaryadUI.scene.stage.bits.wheel','NaryadUI.scene.stage.camera','NaryadUI.scene.canvas']))
            page.wait_for_function('w=>Math.abs(NaryadUI.job.view.wheel-w)<.001',arg=want)
            job.spot('wheel')
        assert page.text_content('.wheelHint.on')=='Дублёр 75 %' and page.locator('.wheelHint *').count()==0
        assert page.evaluate("NaryadUI.scene.stage.now.node==='wheel'")
        # БКВ стоит между позиционером и приводом с зазором и своим кадром.
        gap=page.evaluate("""()=>{const T=THREE,b=NaryadUI.scene.stage.bits,box=o=>new T.Box3().expandByObject(o),k=box(b.bkvG);let low=1e9;
          b.head.traverse(m=>{if(m.isMesh&&!m.isInstancedMesh){const q=box(m);if(q.max.x-q.min.x>.25)low=Math.min(low,q.min.y)}});return [k.min.y-box(b.posG).max.y,low-k.max.y].map(v=>v*1000)}""")
        assert min(gap)>6,gap
        # Крышка БКВ: клапан стоит на полпути, оба контакта разомкнуты, на них 24 В.
        job.part('bkv','cover')
        job.act('bkv.open')
        job.measure('bkv.1','V','24,0')
        job.unprobe()
        job.act('bkv.close')
        assert not job.state('job.view.open.bkv')
        page.click('.nBack')
        page.wait_for_function('!NaryadUI.node')
    job.node('wheel')
    assert page.inner_text('.nRange output').endswith('%')
    job.slide('wheel.turn',100)
    page.wait_for_function("document.querySelector('.nRange output').textContent.startsWith('100')")
    bad=steps()
    assert 78<bad[4]<84 and bad[1]<24,bad
    silent()
    # Механика исправна: ENTER 3 с, TUNNING, AUTO RN1.
    job.part('pos','lcd')
    if FALLBACK:
        job.act('pos.panel')
    page.wait_for_function("NaryadUI.layers.includes('panel')")
    page.wait_for_timeout(1500)
    calibrate(('E',3400),('E',30),('E',30))
    for _ in range(3):
        poskey(page,'X',30)
    page.click('#hmi .npBack')
    page.wait_for_function("!NaryadUI.layers.includes('panel')")
    page.click('.nBack')
    # Крышка осталась снятой, калибровку делали при вкрученном штурвале — два замечания.
    job.finish(True,('asu.steps','Пороги: '))
    assert page.locator('.nTicket.done').count()==1
    print('✓ Наряд Н-0414',low[4],stop[4],bad[4],flush=True)
    # Другой комплекс и обратно: у каждого своя сцена и панель, прежняя видеопамять свободна.
    for name,tag in (('coil','10-XZV-103'),('travel','10-FV-104'),('coil','10-XZV-103')):
        old=None if FALLBACK else page.evaluate_handle('NaryadUI.scene?.stage.renderer')
        page.click(f'.nTicket[data-job="{name}"]')
        page.click('#n-go')
        page.wait_for_selector('#n-scene.on')
        job.idle()
        assert page.inner_text('#n-tag')==tag
        if FALLBACK:
            assert page.is_visible('#n-nogl') and page.locator('#n-nogl [data-node="wheel"]').count()==(1 if name=='travel' else 0)
        else:
            assert page.locator('#n-stage canvas').count()==1 and page.locator('#n-stage .viewBar').count()==1
            assert page.evaluate("()=>!NaryadUI.scene.stage.renderer.getContext().isContextLost()")
            assert old.evaluate("r=>r===NaryadUI.scene.stage.renderer||r.getContext().isContextLost()")
            job.spot('air')
        assert page.locator('#hmi').count()==1 and page.locator('#hmi .tsLcd').count()==(1 if name=='travel' else 0)
        page.click('#n-exit')
        page.wait_for_selector('#n-scene:not(.on)',state='attached')
        page.go_back()
        page.wait_for_selector('.nTicket')
    print('✓ Наряд: переход между комплексами',flush=True)

def catalog(page,url):
    """Своя папка, перенос, название и тег карточки, переименование и удаление."""
    page.click('[data-dir="all"]')
    page.click('#find')
    page.fill('#query','maxonic')
    assert page.locator('.unit:visible').count()==1
    page.click('#find')
    page.click('#prefs')
    page.click('#editCat')
    assert page.is_visible('#folderTools') and page.is_disabled('#delDir')
    page.click('#addDir')
    page.fill('#f_name','Установка 4150')
    page.click('#catOk')
    new=page.evaluate("Cat.state().dirs[0].id")
    assert page.locator('#folders [data-dir]').count()==11 and page.is_visible(f'#{new} .empty')
    assert page.evaluate("document.getElementById('folders').scrollWidth > document.getElementById('folders').clientWidth")
    page.click('[data-dir="positioners"]')
    page.click('a[data-id="ts800"]')
    page.fill('#f_title','Позиционер FV-217B')
    page.fill('#f_tag','FV-217B')
    page.select_option('#f_dir',label='Установка 4150')
    page.click('#catOk')
    assert page.is_visible(f'#{new} a[data-id="ts800"]') and page.inner_text('a[data-id="ts800"] .tag')=='FV-217B'
    assert page.inner_text('[data-dir="positioners"] span')=='3' and page.inner_text(f'[data-dir="{new}"] span')=='1'
    page.click('[data-dir="valves"]')
    page.click('#renDir')
    page.fill('#f_name','Арматура')
    page.click('#catOk')
    assert page.inner_text('[data-dir="valves"]').startswith('Арматура')
    for w,h in [(360,780),(430,932),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),('catalog',w)
    page.click('#editCat')
    page.reload()
    page.click(f'[data-dir="{new}"]')
    page.click('a[data-id="ts800"]')
    page.wait_for_selector('#minimal',state='attached')
    assert page.inner_text('.modelPicker summary').startswith('FV-217B')
    assert page.inner_text('#model').startswith('FV-217B') and page.inner_text('#device')=='Позиционер FV-217B'
    page.click('.back')
    page.wait_for_url(url+'index.html')
    assert page.get_attribute(f'[data-dir="{new}"]','aria-pressed')=='true'
    page.click('#prefs')
    page.click('#editCat')
    page.click('#delDir')
    page.click('#catOk')
    assert page.locator(f'#{new}').count()==0 and page.locator('#positioners a[data-id="ts800"]').count()==1
    page.click('[data-dir="positioners"]')
    page.click('a[data-id="ts800"]')
    page.click('#catReset')
    page.click('[data-dir="valves"]')
    page.click('#renDir')
    page.click('#catReset')
    page.click('#editCat')
    assert page.evaluate("JSON.stringify(Cat.state())")=='{"dirs":[],"names":{},"items":{}}'
    assert page.locator('a[data-id="ts800"] .tag').count()==0 and page.inner_text('[data-dir="valves"]').startswith('Клапаны')
    print('✓ Каталог: папки, теги, названия',flush=True)

def hold(page,target):
    """Долгое нажатие пальцем: настоящие касания, затем меню."""
    box=page.locator(target).first
    box.scroll_into_view_if_needed()
    # Во время перехода между страницами касания достаются слою анимации.
    page.wait_for_timeout(300)
    r=box.bounding_box()
    cdp=page.context.new_cdp_session(page)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':r['x']+r['width']/2,'y':r['y']+r['height']/2}]})
    page.wait_for_selector('.ciMenu[open]')
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    cdp.detach()

def pick(page,text):
    page.locator('.ciMenu[open] button',has_text=text).first.click()

def fill(page,value,everywhere=False):
    page.fill('.ciForm[open] input:not([type=checkbox])',value)
    if everywhere:
        page.check('.ciForm[open] input[type=checkbox]')
    page.click('.ciForm[open] .main')
    page.wait_for_selector('.ciForm',state='detached')

def names(page,url):
    """Удержание: карточка, раздел, заголовок, подпись; названия переживают перезагрузку."""
    page.click('[data-dir="all"]')
    hold(page,'[data-dir="valves"]')
    pick(page,'Переименовать раздел')
    page.fill('#f_name','Арматура')
    page.click('#catOk')
    assert page.inner_text('[data-dir="valves"]').startswith('Арматура')
    page.click('[data-dir="all"]')
    for item,field,value,where in [('Изменить тип','type','Регулятор','.type'),('Изменить описание','desc','Стоит на площадке 3','.copy p'),('Изменить тег','tag','PV-12','.tag')]:
        hold(page,'a[data-id="ts800"]')
        assert page.url.startswith(url) and 'units/' not in page.url
        pick(page,item)
        page.fill('#f_'+field,value)
        page.click('#catOk')
        assert page.text_content('a[data-id="ts800"] '+where)==value
    # Подпись внутри раздела меняется отдельно от типа на вкладке «Все».
    page.click('[data-dir="valves"]')
    hold(page,'a[data-id="komoto-lv"] .lbl')
    pick(page,'Изменить подпись')
    assert page.input_value('#f_kind')=='01 · Седельный'
    page.fill('#f_kind','07 · Регулирующий')
    page.click('#catOk')
    page.reload()
    page.click('[data-dir="valves"]')
    assert page.inner_text('a[data-id="komoto-lv"] .lbl').upper()=='07 · РЕГУЛИРУЮЩИЙ'
    assert page.text_content('a[data-id="komoto-lv"] .type')=='Клапан'
    hold(page,'a[data-id="komoto-lv"] .lbl')
    pick(page,'Изменить подпись')
    page.click('#catReset')
    assert page.inner_text('a[data-id="komoto-lv"] .lbl').upper()=='01 · СЕДЕЛЬНЫЙ'
    page.click('[data-dir="all"]')
    page.click('a[data-id="ts800"]')
    page.wait_for_load_state('load')
    assert page.locator('#commandsBtn').count()==0
    hold(page,'.modelPicker summary')
    pick(page,'Изменить название прибора')
    fill(page,'Позиционер печи')
    assert page.text_content('#model')=='PV-12 · Позиционер печи'
    page.evaluate("CIFrame.open('plot')")
    hold(page,'.fSub [data-t=plot]')
    pick(page,'Изменить название')
    fill(page,'Тренд',True)
    page.goto('about:blank')
    page.goto(url+'units/lab/index.html#samson')
    page.wait_for_load_state('load')
    assert page.locator('#commandsBtn').count()==0
    assert page.locator('.fSub button',has_text='Тренд').count()==1
    for w,h in [(360,780),(412,915),(430,932),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),('names',w)
    page.evaluate("CIFrame.open('plot')")
    hold(page,'.fSub [data-t=plot]')
    pick(page,'Сбросить все подписи')
    page.click('.ciForm[open] .bad')
    page.wait_for_selector('.ciForm',state='detached')
    assert page.locator('.fSub button',has_text='Тренд').count()==0
    page.goto(url+'index.html')
    page.click('[data-dir="all"]')
    hold(page,'a[data-id="ts800"]')
    assert 'Позиционер печи' in page.inner_text('.ciMenu[open]')
    pick(page,'Вернуть исходную карточку')
    hold(page,'[data-dir="valves"]')
    pick(page,'Переименовать раздел')
    page.click('#catReset')
    assert page.evaluate("JSON.stringify(Cat.state())")=='{"dirs":[],"names":{},"items":{}}'
    print('✓ Удержание: названия, теги, типы, подписи',flush=True)

def pinch(page,out):
    """Настоящий щипок двумя пальцами по середине сцены."""
    b=page.locator('canvas:visible').first.bounding_box()
    x,y=b['x']+b['width']/2,b['y']+b['height']/2
    cdp=page.context.new_cdp_session(page)
    way=[25,40,60,80] if out else [80,60,40,25]
    at=lambda d:[{'x':x-d,'y':y,'id':0},{'x':x+d,'y':y,'id':1}]
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':at(way[0])})
    for d in way[1:]:
        cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':at(d)})
        page.wait_for_timeout(60)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    cdp.detach()

def screen(page,panel=False):
    """Единый экран: стенд открыт в 3D, прибор занимает больше половины экрана, разделы открываются и закрываются, ничего не вылезает."""
    page.wait_for_selector('.fTabs')
    if not FALLBACK and not panel:
        page.wait_for_function("document.querySelector('.fRail [aria-pressed=true]')?.textContent.trim()==='3D'")
    share=lambda: page.evaluate("document.querySelector('.fScene').offsetHeight/innerHeight")
    assert share()>.6 or panel and share()>.5,share()
    names=page.locator('.fTabs button').all_inner_texts()
    assert names==(['Управление','Показания','Ещё'] if panel else ['Вид','Разбор','Управление','Показания','Ещё']),names
    no_overlap(page,'.fTabs button')
    # Одна строка кнопок вида.
    assert panel or page.evaluate("new Set([...document.querySelectorAll('.fRail button')].filter(b=>b.offsetWidth).map(b=>b.offsetTop)).size")==1
    for w,h in [(320,568),(360,780),(430,932),(844,390),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        for key in (() if panel else ('view','take'))+('ctl','see','set','bad','plot'):
            page.evaluate('k=>CIFrame.open(k)',key)
            page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
            bad=page.evaluate("""()=>{
              const s=document.querySelector('.fScene').getBoundingClientRect(),r=[];
              if(document.documentElement.scrollWidth>innerWidth)r.push('прокрутка вбок');
              if(s.height<innerHeight*(innerHeight<innerWidth?.45:.3))r.push('сцена '+Math.round(s.height));
              // Показание стоит над холстом и на прибор не ложится.
              const v=document.querySelector('.fRead'),c=document.querySelector('.fScene canvas');if(v?.offsetWidth&&c?.checkVisibility()&&v.getBoundingClientRect().bottom>c.getBoundingClientRect().top+1)r.push('показание на приборе');
              const p=document.querySelector('.fSheet');if(!p.hidden&&p.scrollWidth>p.clientWidth+1)r.push('раздел шире экрана');
              for(const b of document.querySelectorAll('.fTabs button,.fSub button')){const q=b.getBoundingClientRect();if(b.offsetWidth&&(q.left<0||q.right>innerWidth+1||q.bottom>innerHeight+1&&!b.closest('.fSub')))r.push('кнопка '+b.textContent)}
              return r}""")
            assert not bad,(w,h,key,bad)
    # Настоящие нажатия: раздел открылся, повторное нажатие его закрывает и отдаёт место прибору.
    for name in names:
        tab=page.locator('.fTabs button',has_text=name)
        tab.click()
        if tab.get_attribute('aria-expanded')=='false':
            tab.click()
        assert tab.get_attribute('aria-expanded')=='true',name
    page.locator('.fTabs button',has_text='Ещё').click()
    assert page.is_hidden('.fSheet') and share()>.7
    page.locator('.fTabs button',has_text='Управление').click()
    more,less=('#add','#sub') if page.query_selector('#add') else ('#increase','#decrease')
    if page.is_visible(more) and page.is_enabled(more):
        page.click(more)
        assert page.is_enabled(less)
        page.click(less)
    # На весь экран открытый раздел остаётся под рукой, закрытый отдаёт место прибору.
    page.click('.fFull')
    assert page.is_hidden('.fTabs') and page.is_visible('.fDrive')
    page.keyboard.press('Escape')
    page.locator('.fTabs button',has_text='Управление').click()
    page.click('.fFull')
    assert page.is_hidden('.fTabs') and share()>.95
    page.keyboard.press('Escape')
    assert page.is_visible('.fTabs')
    if FALLBACK or panel:
        return
    page.locator('.fTabs button',has_text='Вид').click()
    # Щипок убирает кнопки, «Выровнять» остаётся, одно касание возвращает.
    pinch(page,True)
    page.wait_for_function("document.body.classList.contains('fClean')")
    assert page.is_hidden('.fTabs') and page.is_hidden('.fRail') and page.is_visible('.fLevel')
    # Кадр подгоняется под новую сцену: меряем после этого.
    page.wait_for_timeout(1200)
    page.evaluate("(()=>{const h=MachineKit.viewer,p=h.rig.get();h.rig.set({...p,ro:.5})})()")
    zoom=page.evaluate('MachineKit.viewer.grown')
    page.click('.fLevel')
    page.wait_for_function('!MachineKit.viewer.moving&&!MachineKit.viewer.held&&Math.abs(MachineKit.viewer.rig.get().ro)<.001')
    assert abs(page.evaluate('MachineKit.viewer.grown')/zoom-1)<.02
    b=page.locator('canvas:visible').first.bounding_box()
    page.touchscreen.tap(b['x']+b['width']/2,b['y']+b['height']/2)
    page.wait_for_function("!document.body.classList.contains('fClean')")
    assert page.is_visible('.fTabs') and page.is_hidden('.partPick')
    page.evaluate('MachineKit.viewer.home()')

def faults(page,panel=False):
    """Каждый отказ виден на самом приборе: метка с текстом в кадре, красная деталь; «исправно» всё снимает."""
    if FALLBACK:
        return
    box='#fault' if page.query_selector('#fault') else '#failure'
    keys=page.locator(box+' option').evaluate_all('x=>x.slice(1).filter(o=>!o.hidden).map(o=>o.value)')
    ok=page.locator(box+' option').first.get_attribute('value')
    assert keys
    for k in keys:
        page.select_option(box,ok)
        page.wait_for_selector('.faultTag',state='hidden')
        page.select_option(box,k)
        if panel:
            page.wait_for_selector('.fBad:not(:empty)')
            continue
        page.wait_for_function("""()=>{const t=document.querySelector('.faultTag:not([hidden])'),s=document.querySelector('.fScene').getBoundingClientRect();
          if(!t||t.style.visibility==='hidden'||MachineKit.viewer.moving||MachineKit.viewer.held)return false;
          const r=t.querySelector('span').getBoundingClientRect();return r.width>20&&r.left>=s.left-1&&r.right<=s.right+1&&r.top>=s.top-1&&r.bottom<=s.bottom+1}""",timeout=20000)
    page.select_option(box,ok)
    page.wait_for_selector('.faultTag',state='hidden')
    print('✓ Отказы на приборе:',len(keys),flush=True)

def no_overlap(page,selector):
    # Соседние вкладки не накладываются, текст не выходит за свою кнопку. Проверка и при крупном шрифте.
    for zoom in ['100%','150%']:
        page.evaluate("z=>document.documentElement.style.setProperty('-webkit-text-size-adjust',z)",zoom)
        bad=page.evaluate('''s=>{const b=[...document.querySelectorAll(s)].filter(e=>e.checkVisibility()).map(e=>[e.innerText.trim(),e.getBoundingClientRect(),e]),r=[];
          for(let i=0;i<b.length;i++){if(b[i][2].scrollWidth>b[i][2].clientWidth+1)r.push('текст '+b[i][0]);
           for(let j=i+1;j<b.length;j++){const p=b[i][1],q=b[j][1];if(Math.min(p.right,q.right)-Math.max(p.left,q.left)>1&&Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)>1)r.push(b[i][0]+' × '+b[j][0])}}
          return r}''',selector)
        assert not bad,(selector,zoom,bad)
    page.evaluate("document.documentElement.style.removeProperty('-webkit-text-size-adjust')")

def viewer_tools(page,kind):
    # Камера на одном стенде каждого типа: свет, фиксация, «+», стрелка «Собрать и показать целиком».
    if FALLBACK or not os.getenv('E2E_CAMERA'):
        return
    rail=page.locator('[data-q="solid"]')
    if page.query_selector('.fCam'):
        page.evaluate("CIFrame.open('view')")
    was=page.get_attribute('.fRail [aria-pressed="true"]:not([data-q="labels"])','data-q') if rail.count() else None
    if rail.count():
        rail.click()
    # Кнопки камеры спрятаны под значком, на плоской схеме значка нет.
    if page.query_selector('.fCam'):
        if page.get_attribute('.fCam','aria-pressed')=='false':
            page.click('.fCam')
    tool=lambda k: page.click(f'.viewBar [data-view="{k}"]')
    pose=lambda: page.evaluate('(()=>{const h=MachineKit.viewer,p=h.rig.get();return {...p,grown:h.grown}})()')
    # Покой: нет перелёта и масштаб не меняется несколько кадров подряд. На медленной машине «+» доезжает уже после нажатия.
    still=lambda: page.evaluate("""async()=>{const h=MachineKit.viewer;let was=0,n=0;
      for(const end=performance.now()+20000;performance.now()<end&&n<8;await new Promise(r=>requestAnimationFrame(r))){
        const g=h.grown;n=!h.moving&&!h.held&&Math.abs(g-was)<1e-5?n+1:0;was=g}}""")
    page.wait_for_function('!!MachineKit.viewer&&MachineKit.viewer.grown>0')
    page.wait_for_timeout(1300);still()
    # Trex в портрете: на низкой сцене фиксации и масштаба нет, они доступны на весь экран.
    wide=not page.is_visible('.viewBar [data-view="lock"]')
    if wide:
        page.click('#wide');page.wait_for_timeout(700)
    level=page.get_attribute('.viewBar [data-view="light"]','data-level')
    tool('light')
    assert page.get_attribute('.viewBar [data-view="light"]','data-level')!=level and page.evaluate("localStorage.getItem('cis.light')")!=level
    tool('light');tool('light')
    tool('plus')
    page.wait_for_function('MachineKit.viewer.grown>1.25');still()
    tool('lock')
    a=pose()
    box=page.locator('canvas:visible').first.bounding_box()
    x,y=box['x']+box['width']*.6,box['y']+box['height']*.5
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+30,y+20,steps=4);page.mouse.up()
    still()
    b=pose()
    assert abs(a['az']-b['az'])<1e-9 and abs(a['el']-b['el'])<1e-9 and abs(a['x']-b['x'])+abs(a['z']-b['z'])>0
    tool('lock')
    assert page.locator('.viewBar [data-view="home"]').count()==0
    tool('back');page.wait_for_timeout(900);still()
    c=pose()
    assert abs(c['grown']-1)<.02,(kind,c)
    if wide:
        page.click('#wide');page.wait_for_function("!document.body.classList.contains('wide')")
    if page.query_selector('.fCam[aria-pressed="true"]'):
        page.click('.fCam')
    if was and was!='solid':
        page.click(f'[data-q="{was}"]')
    print('✓ Камера',kind,flush=True)

def run(browser, url):
    ctx = browser.new_context(device_scale_factor=float(os.getenv('TEST_DPR','1')),viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
    if os.getenv('E2E_FRAMES')!='all' and not FALLBACK:
        ctx.add_init_script(SPARSE)
    page = ctx.new_page()
    page.set_default_timeout(int(os.getenv('E2E_TIMEOUT','90000')))
    tabs(page)
    page.on('console',lambda v: print('Script warning', v.text[:160],flush=True) if v.type=='error' and not FALLBACK else None)
    errors = []
    # Тест меняет размер окна во время перехода между страницами, и браузер отменяет анимацию (@view-transition).
    resized='Transition was aborted because of invalid state. Viewport size changed'
    page.on('pageerror',lambda e:None if resized in str(e) else errors.append(e.stack or str(e)))
    page.goto(url+'units/index.json')
    page.evaluate("async()=>{await caches.open('other-app');await caches.open('ci-simulator:/:older')}")
    page.goto(url)
    page.wait_for_function('navigator.serviceWorker.controller !== null')
    assert page.evaluate("caches.has('other-app')") and not page.evaluate("caches.has('ci-simulator:/:older')")
    assert page.locator('.unit:visible').count()==len(ITEMS)
    assert page.get_attribute('[data-dir="all"]','aria-pressed')=='true'
    assert page.evaluate("new Set([...document.querySelectorAll('#folders button')].map(b=>b.offsetTop)).size===2")
    no_overlap(page,'#folders button')
    ctx.set_offline(True)
    page.reload()
    for item in TODO:
        print('Стенд',item['id'],flush=True)
        unit=item['id']
        sound(ctx,item,errors)
        page.click(folder(item))
        page.click(f'a[data-id="{unit}"]')
        if item['kind']=='job':
            naryad(page,url)
            page.click('.back')
            page.wait_for_url(url+'index.html')
            assert page.get_attribute(folder(item),'aria-pressed')=='true' and page.locator('.adStamp').count()==(0 if TASK=='naryad:quiet' else 1)
            continue
        if item['kind']=='communicator':
            if TASK in ('trex:644','trex:clone','trex:tmass','trex:a9'):
                page.locator('#num2').wait_for()
            else:
                hart_or_loop(page,item['id'])
            if item['id'] in ('rzu420','h375'):
                for w,h in [(320,568),(360,780),(390,844),(412,915),(430,932),(844,390),(1280,800),(390,844)]:
                    page.set_viewport_size({'width':w,'height':h})
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), (unit,w)
            if TASK=='trex:base':
                page.click('#models button')
                page.click('.devList [data-a="pick0"]')
                page.click('#fold')
                block306(page)
                details(page,'Плата электроники')
                page.click('#fold')
                viewer_tools(page,item['kind'])
                widths(page,unit)
                loop_app(page)
            if TASK=='trex:644':
                coachroom(page)
                folded(page)
            if item['id']=='trex':
                course(page)
            page.click('.back')
            page.wait_for_url(url+'index.html')
            assert page.get_attribute(folder(item),'aria-pressed')=='true'
            continue
        if item['kind'] in ('level','temperature','flow'):
            if TASK=='tmass:lessons':
                course(page,item['id'])
                page.click('.back')
                page.wait_for_url(url+'index.html')
                continue
            screen(page)
            dict(level=column if unit in ('adl9','aml9') else level,temperature=temperature,flow=flowmeter)[item['kind']](page,item)
            if unit=='tt644' and not FALLBACK:
                # Крышка отворачивается и заворачивается двойным касанием по ней.
                page.evaluate("CIFrame.open('view')")
                steady(page)
                r=page.locator('#view canvas').bounding_box()
                double(page,r['x']+r['width']*.66,r['y']+r['height']*.28)
                page.wait_for_selector('#lid[aria-pressed="true"]')
                assert page.evaluate('TempStand.state.lid')
                page.click('#lid')
                page.wait_for_selector('#lid[aria-pressed="false"]')
                page.wait_for_timeout(1500)
            faults(page)
            details(page)
            dismantle(page)
            viewer_tools(page,item['kind'])
            widths(page,unit)
            if TASK!='tmass:stand':
                course(page,item['id'])
            widths(page,unit)
            page.click('.back')
            page.wait_for_url(url+'index.html')
            continue
        page.wait_for_selector('#stage',state='attached')
        page.wait_for_selector('#minimal',state='attached')
        screen(page,unit in POS_PANEL)
        faults(page,unit in POS_PANEL)
        if unit in POS and unit!='asd':
            positioner(page,unit)
            print('✓ Панель',unit,flush=True)
            page.click('.back')
            page.wait_for_url(url+'index.html')
            continue
        if item['kind'] in ('valve','pneumatic'):
            page.click('[data-q="two"]')
        viewer_tools(page,item['kind'])
        print('✓ Экран',unit,flush=True)
        if item['kind'] in ('valve','pneumatic'):
            mechanism(page,item)
            page.click('.back')
            page.wait_for_url(url+'index.html')
            continue
        if item['kind']=='gas':
            gas(page,item)
            page.click('.back')
            page.wait_for_url(url+'index.html')
            continue
        if item['kind']=='switchbox':
            switchbox(page,item)
            page.click('.back')
            page.wait_for_url(url+'index.html')
            continue
        if unit not in UNITS+['globe-manual']:
            dplevel(page) if unit=='dp-level' else instrument(page,unit)
            page.click('.back')
            page.wait_for_url(url+'index.html')
            continue
        page.wait_for_url('**/'+unit+'/index.html')
        for w,h in [(320,568),(360,780),(390,844),(844,390),(1280,800),(390,844)]:
            page.set_viewport_size({'width':w,'height':h})
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), (unit,w)
        if unit=='globe-manual':
            manual_complex(page)
        else:
            komoto(page, unit)
        print('✓ Офлайн и упражнение', unit,flush=True)
        page.click('.back')
        page.wait_for_url(url+'index.html')
    # Открытые из сборки стенды узлов тоже считаются просмотренными, поэтому в части списка их может быть больше.
    if TODO:
        seen,total=re.search(r'(\d+) из (\d+)',page.inner_text('#progress')).groups()
        assert int(total)==len(ITEMS) and len(TODO)<=int(seen)<=len(ITEMS)
    if TASK==COMMON:
        banner(page,url)
        catalog(page,url)
        names(page,url)
        for unit in UNITS+['drives/globe-manual','instruments','gas','communicators','level','temperature','flow','switchbox','naryad']:
            page.goto(url+'units/'+unit+'/?offline')
            target='#view' if unit in ('communicators','level','temperature','flow') else '#n-list' if unit=='naryad' else '#stage'
            page.wait_for_selector(target)
            page.goto((ROOT/'dist'/(unit.split('/')[-1]+'.html')).as_uri())
            page.wait_for_selector(target)
            assert page.locator('.back, script[src],link[rel=stylesheet]').count()==0
    page.goto((ROOT/'dist'/'CI-Simulator.html').as_uri())
    for item in TODO:
        print('Стенд',item['id'],flush=True)
        page.click(folder(item))
        page.click(f'a[data-id="{item["id"]}"]')
        lab=page.frame_locator('iframe')
        if item['kind']=='communicator':
            hart_or_loop(lab,item['id'])
        elif item['kind']=='level':
            (column if item['id'] in ('adl9','aml9') else level)(lab,item)
        elif item['kind']=='temperature':
            temperature(lab,item)
        elif item['kind']=='flow':
            flowmeter(lab,item)
        elif item['kind']=='job':
            lab.locator('[data-job="coil"]').click()
            lab.locator('#n-go').click()
            lab.locator('#n-armBtn').click()
            lab.locator('#n-aAlarms .bad').first.wait_for()
            lab.locator('#n-aClose').click()
            lab.locator('#n-exit').click()
            lab.locator('.back').click()
            page.wait_for_selector('iframe',state='detached')
            # Кнопка баннера открывает сразу нужную заявку.
            page.locator('.adGo').first.click()
            lab.locator('#n-go').wait_for()
        else:
            lab.locator('#stage').wait_for(state='attached')
        if item['kind'] in ('gas','switchbox'):
            assert item['title']==lab.locator('#title').inner_text()
        if item['kind']=='dp':
            assert item['title']==lab.locator('#title').inner_text()
            if item['id'] in ('3051L','dp-level'):
                assert lab.locator('[data-k]').count()==1
            else:
                lab.locator('.modelPicker summary').click()
                assert lab.locator('[data-k="L"]').count()==0
                lab.locator('[data-k="CFA"]').click()
                assert lab.locator('#title').inner_text()=='Rosemount 3051CFA'
        if item['id']=='esd-ball-rp':
            openin(lab,'[data-part="fr"]').click()
            inner=lab.frame_locator('#nest iframe')
            inner.locator('#device',has_text='Фильтр-редуктор').wait_for(state='attached')
            inner.locator('.modelPicker summary').click()
            inner.locator('#tabs button',has_text='Samson').click()
            inner.locator('#model',has_text='SAMSON 3730-3').wait_for(state='attached')
            inner.locator('.back').click()
            lab.locator('#nest').wait_for(state='detached')
        lab.locator('.back').click()
        page.wait_for_selector('iframe',state='detached')
    assert not errors, errors
    print('✓ Сохранение прогресса, изоляция кэша, автономная сборка',flush=True)
    ctx.close()

def check():
    """Одна проверка: стенд TASK или общая часть."""
    shell=Path('/opt/pw-browsers/chromium_headless_shell')
    path=os.getenv('CHROMIUM_PATH') or (str(shell) if shell.exists() else None)
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT))) as server, sync_playwright() as p:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser=p.chromium.launch(executable_path=path,args=['--disable-webgl'] if FALLBACK else ['--enable-unsafe-swiftshader'])
        run(browser,f'http://127.0.0.1:{server.server_port}/')
        browser.close()
        server.shutdown()

def page_files(path,seen=None):
    """Файлы, которые подключает страница. Комплекс открывает стенды узлов поверх себя, поэтому берём и их."""
    seen=set() if seen is None else seen
    page=(ROOT/path.split('#')[0]).resolve()
    if page in seen:
        return seen
    seen.add(page)
    for name in re.findall(r'(?:src|href)="([^"#?:]+\.(?:js|css))"',page.read_text()):
        seen.add((page.parent/name).resolve())
    if any(f.name=='nest.js' for f in seen) and page.parent.name!='lab':
        page_files('units/lab/index.html',seen)
    return seen

def touched():
    """Проверки, которых касаются правки ветки относительно main и ещё не закоммиченные."""
    git=lambda *a:subprocess.run(['git','-c','core.quotePath=false',*a],cwd=ROOT,capture_output=True,text=True)
    base=git('merge-base','HEAD','origin/main').stdout.strip() or 'HEAD'
    diff=git('diff','--name-only','--no-renames',base)
    if diff.returncode:
        sys.exit('E2E_ONLY=changed: '+diff.stderr)
    files=set(diff.stdout.split('\n')+git('ls-files','-o','--exclude-standard').stdout.split('\n'))-{''}
    # Переезд со старых ссылок: сама страница стенда лежит в units/drives.
    pages={x['id']:page_files(x['path'])|(page_files('units/drives/'+x['id']+'/index.html') if x['id'] in UNITS else set()) for x in ITEMS}
    found=set()
    for name in files:
        if re.match(r'(docs|test|android|\.github|tools)/|[^/]*\.(md|apk)$|\.git',name):
            continue
        # Версию и каталог меняет каждая правка: их проверяет общая часть.
        found.add(COMMON)
        if name in ('sw.js','package.json','index.html','units/index.json','manifest.webmanifest') or name.startswith('icons/'):
            continue
        hit=[k for k,v in pages.items() if (ROOT/name).resolve() in v]
        if not hit:
            print('Не знаю, чей файл, проверяю всё:',name,flush=True)
            return CHECKS[:]
        found.update(hit)
    return [k for k in CHECKS if k.split(':')[0] in found]

def plan():
    only=os.getenv('E2E_ONLY')
    want=None if not only or only=='changed' else [x.strip() for x in only.split(',')]
    wrong=[x for x in want or [] if x not in CHECKS and x not in [c.split(':')[0] for c in CHECKS]]
    if wrong:
        sys.exit(f'Нет такой проверки: {", ".join(wrong)}. Есть: {", ".join(CHECKS)}')
    todo=touched() if only=='changed' else [c for c in CHECKS if not want or c in want or c.split(':')[0] in want]
    # Долгие вперёд: иначе самая длинная останется последней и будет идти одна.
    todo.sort(key=lambda k:-SECONDS.get(k,40))
    part,parts=[int(x) for x in os.getenv('E2E_PART','1/1').split('/')]
    return todo,todo[part-1::parts]

def main():
    every,todo=plan()
    if not todo:
        print('Проверять нечего: правки не касаются стендов.')
        return
    if not os.getenv('E2E_NOBUILD'):
        subprocess.run(['npm','run','build'],cwd=ROOT,check=True,stdout=subprocess.DEVNULL)
    # Камеру проверяем на одном стенде каждого типа. У позиционеров с одной панелью её нет.
    camera={}
    for x in ITEMS:
        if any(k.split(':')[0]==x['id'] for k in every) and x['id'] not in POS_PANEL:
            camera.setdefault(x['kind'],{'naryad':'naryad:quiet','trex':'trex:base','tmass':'tmass:stand'}.get(x['id'],x['id']))
    runs=int(os.getenv('E2E_RUNS','1'))
    jobs=int(os.getenv('E2E_JOBS') or min(4,os.cpu_count() or 2))
    print(f'Проверок: {len(todo)}, прогонов: {runs}, одновременно: {jobs}',flush=True)
    start=time.time()
    def one(job):
        n,name=job
        t=time.time()
        env={**os.environ,'E2E_TASK':name,'E2E_CAMERA':'1' if name in camera.values() else '','PYTHONUNBUFFERED':'1'}
        r=subprocess.run([sys.executable,__file__],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
        mark='✓' if r.returncode==0 else '✗'
        print(f'{mark} {name}'+(f' ({n}/{runs})' if runs>1 else '')+f' · {time.time()-t:.0f} с\n'+''.join('    '+l+'\n' for l in r.stdout.splitlines()),end='',flush=True)
        return None if r.returncode==0 else name
    with ThreadPoolExecutor(jobs) as pool:
        failed=[x for x in pool.map(one,[(n,k) for n in range(1,runs+1) for k in todo]) if x]
    print(f'Всего {time.time()-start:.0f} с')
    if failed:
        sys.exit('Не прошли: '+', '.join(failed)+'\nПовторить: E2E_ONLY='+','.join(sorted(set(failed)))+' npm run e2e')

if __name__=='__main__':
    check() if TASK else main()
