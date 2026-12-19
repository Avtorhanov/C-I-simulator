"""Проверка каталога, офлайн-режима, практики и автономных сборок."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import subprocess
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
UNITS = [item['id'] for item in json.loads((ROOT / 'units/index.json').read_text())]

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def exercise(page, unit):
    page.click('#practice')
    assert page.is_visible('#task')
    if unit == 'esd-ball-rp':
        commands = ['#bOpen','#bPst','#bPaz','#bClose']
    else:
        commands = [f'[data-ma="{v}"]' for v in [4,12,20,3.5]]
    for n, command in enumerate(commands):
        page.click(command)
        if command == '#bClose':
            page.wait_for_function('!__ci.sim.state.cmdOpen')
            page.click('#bPaz')
        goal = f'{n + 2} / 4' if n < 3 else 'пройдена'
        page.wait_for_function("txt=>document.querySelector('#goal').textContent.includes(txt)", arg=goal, timeout=16000)
    page.click('#hold')
    t = page.evaluate('__ci.sim.state.t')
    page.wait_for_timeout(300)
    assert t == page.evaluate('__ci.sim.state.t')
    with page.expect_download() as data:
        page.click('#csv')
    rows = data.value.path().read_text(encoding='utf-8-sig').splitlines()
    assert len(rows) > 10 and all(len(row.split(';')) == 4 for row in rows)
    page.click('#reset')
    assert page.get_attribute('#hold','aria-pressed') == 'false'
    assert page.is_hidden('#task')

def vibration(page):
    for _ in range(5):
        page.click('#next')
    assert page.is_disabled('#prev') and page.is_disabled('#input')
    assert page.is_hidden('#key') and page.is_visible('#sensor')
    assert page.inner_text('#velocity') == '14,067'
    for hz in (2, 10000, 80):
        page.fill('#freq',str(hz))
        page.press('#freq','Enter')
        page.wait_for_function(r"ms=>document.querySelector('#timebase').textContent.replace(/\s/g,'')===ms",arg={2:'2000мс',10000:'0,4мс',80:'50мс'}[hz],timeout=2500)
    page.click('#full')
    assert page.get_attribute('#full','aria-pressed') == 'true'
    page.click('#full')
    page.click('#next')
    assert 'завершена' in page.inner_text('#title')
    page.click('#prev')
    assert page.is_enabled('#input')
    page.click('#reset')
    assert page.is_hidden('#sensor') and page.is_hidden('#cable')

def komoto(page, unit):
    rot=unit.endswith('xzv')
    assert not page.is_disabled('#three'), 'WebGL 2 required for 3D smoke test'
    page.click('#hold')
    before=page.inner_text('#actual')
    page.click('#two')
    assert page.is_visible('#scheme') and page.is_visible('#disc' if rot else '#rod')
    page.click('#three')
    assert page.is_visible('#gl') and before==page.inner_text('#actual')
    for mode in ('cut','xray','explode','solid'):
        page.click(f'[data-mode="{mode}"]')
    page.click('#full')
    assert page.is_visible('#minimal')
    page.click('#full')
    page.click('#two')
    page.click('#practice')
    def send(v):
        page.click(f'[data-set="{v}"]')
    def wait(t):
        page.wait_for_function("t=>document.querySelector('#task').innerText.includes(t)",arg=t,timeout=16000)
    if rot:
        send(1)
        wait('2 / 4')
        page.select_option('#fault','limit')
        wait('3 / 4')
        assert page.inner_text('#actual')=='90,0' and page.inner_text('#opened').endswith('0')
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
    with page.expect_download() as data:
        page.click('#csv')
    rows=data.value.path().read_text(encoding='utf-8-sig').splitlines()
    assert len(rows)>10 and all(len(row.split(';'))==6 for row in rows)
    page.click('#reset')
    assert page.is_hidden('#task')

def run(browser, url):
    ctx = browser.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url+'units/index.json')
    page.evaluate("async()=>{await caches.open('other-app');await caches.open('ci-simulator:/:older')}")
    page.goto(url)
    page.wait_for_function('navigator.serviceWorker.controller !== null')
    assert page.evaluate("caches.has('other-app')") and not page.evaluate("caches.has('ci-simulator:/:older')")
    assert page.locator('.unit').count()==len(UNITS)
    ctx.set_offline(True)
    page.reload()
    for unit in UNITS:
        page.click(f'a[href="units/{unit}/index.html"]')
        page.wait_for_url('**/'+unit+'/index.html')
        for w,h in [(320,568),(360,780),(390,844),(844,390),(1280,800),(390,844)]:
            page.set_viewport_size({'width':w,'height':h})
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), (unit,w)
        if unit.startswith('komoto-'):
            komoto(page, unit)
        elif unit=='tik-vv':
            vibration(page)
        else:
            exercise(page,unit)
        print('✓ Офлайн и упражнение', unit,flush=True)
        page.click('.back')
        page.wait_for_url(url+'index.html')
    assert '5 из 5' in page.inner_text('#progress')
    for unit in UNITS:
        page.goto(url+'units/'+unit+'/?offline')
        page.wait_for_selector('#stage, #plot')
        page.goto((ROOT/'dist'/(unit+'.html')).as_uri())
        page.wait_for_selector('#stage, #plot')
        assert page.locator('.back, script[src],link[rel=stylesheet]').count()==0
    assert not errors, errors
    print('✓ Сохранение прогресса, изоляция кэша, пять автономных сборок')
    ctx.close()

if __name__=='__main__':
    subprocess.run(['npm','run','build'],cwd=ROOT,check=True)
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT))) as server, sync_playwright() as p:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
        run(browser,f'http://127.0.0.1:{server.server_port}/')
        browser.close()
        server.shutdown()
