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

def komoto(page, unit):
    tag={'komoto-lv':'lv','komoto-xzv':'xzv','esd-ball-rp':'esd'}[unit]
    assert not page.is_disabled('#three'), 'WebGL 2 required for 3D smoke test'
    page.click('#hold')
    before=page.inner_text('#actual')
    page.click('#two')
    assert page.is_visible('#scheme') and page.is_visible({'lv':'#rod','xzv':'#disc','esd':'#ball'}[tag])
    page.click('#three')
    assert page.is_visible('#gl') and before==page.inner_text('#actual')
    for mode in ('cut','xray','explode','solid'):
        page.click(f'[data-mode="{mode}"]')
    page.click('#hold')
    if tag=='esd':
        for part in ('fr','booster','lsb','angle'):
            page.click(f'[data-part="{part}"]')
        page.click('#pilot')
        page.wait_for_function("document.querySelector('#esdData').textContent.includes('закрыт')",timeout=8000)
        page.click('[data-part=""]')
        page.select_option('#seqSel','1')
        assert page.is_visible('#cap')
        for _ in range(3):
            page.click('#capNext')
        page.click('#capStop')
        assert page.is_hidden('#cap')
    page.click('#full')
    assert page.is_visible('#minimal')
    page.click('#full')
    page.click('#two')
    page.click('#practice')
    def send(v):
        page.click(f'[data-set="{v}"]')
    def wait(t):
        page.wait_for_function("t=>document.querySelector('#task').innerText.includes(t)",arg=t,timeout=16000)
    if tag=='esd':
        send(1)
        wait('2 / 4')
        page.click('#pst')
        wait('3 / 4')
        page.click('#paz')
        wait('4 / 4')
        assert 'ПАЗ сработала' in page.inner_text('#alarms')
        page.select_option('#fault','camShift')
        page.wait_for_function("document.querySelector('#finfo').textContent.includes('Признаки')")
        page.select_option('#fault','ok')
        send(0)
        page.click('#paz')
    elif tag=='xzv':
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
    page.click('#hold')
    t=page.inner_text('#clock')
    page.wait_for_timeout(300)
    assert t==page.inner_text('#clock')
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
        komoto(page, unit)
        print('✓ Офлайн и упражнение', unit,flush=True)
        page.click('.back')
        page.wait_for_url(url+'index.html')
    assert f'{len(UNITS)} из {len(UNITS)}' in page.inner_text('#progress')
    for unit in UNITS:
        page.goto(url+'units/'+unit+'/?offline')
        page.wait_for_selector('#stage')
        page.goto((ROOT/'dist'/(unit+'.html')).as_uri())
        page.wait_for_selector('#stage')
        assert page.locator('.back, script[src],link[rel=stylesheet]').count()==0
    assert not errors, errors
    print('✓ Сохранение прогресса, изоляция кэша, автономные сборки:',len(UNITS))
    ctx.close()

if __name__=='__main__':
    subprocess.run(['npm','run','build'],cwd=ROOT,check=True)
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT))) as server, sync_playwright() as p:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
        run(browser,f'http://127.0.0.1:{server.server_port}/')
        browser.close()
        server.shutdown()
