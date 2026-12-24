# Gambar untuk aplikasi Android: sampul halaman dan ikon, difoto dari model Rona yang sebenarnya
import time, io, base64, sys
import numpy as np
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
OUT = '/home/claude/work/android/res/'
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    if 'sampul' in sys.argv:
        w, h = 1000, 540; pg = b.new_page(viewport={'width': w, 'height': h + 56}, device_scale_factor=2, timezone_id='Asia/Jakarta'); pg.add_init_script("for(const C of [WebGLRenderingContext,WebGL2RenderingContext]){const f=C.prototype.getExtension;C.prototype.getExtension=function(n){return n==='WEBGL_debug_renderer_info'?null:f.call(this,n)}}"); pg.goto('http://127.0.0.1:8123/index.html'); time.sleep(2)
        pg.add_style_tag(content='.win,#bar,#grip{display:none!important}')
        pg.evaluate("()=>{const b=window.rona;b.mode='floor';b.setGround();b.fx=[];b.queue=[];b.setAct('diam',{react:1});b.act.dur=99;b.x=b.px=530;b.resize(1.55);b.scaleT.snap(1.55);b.u=b.baseH/4.1*b.scale;b.side=-1;b.dog.on=true;b.dogFix();b.dog.x=b.x+2.2*b.u;b.dogAct('duduk',{react:1});b.dog.act.dur=99;const S=()=>{b.reactCd=9;b.side=-1;b.blinkT=9;b.step(1/60);b.dog.x=b.x+2.2*b.u};for(let i=0;i<90;i++)S();b.setAct('lambai',{react:1});for(let i=0;i<70;i++)S();b.bubble=null;b.fx=[];b.dog.bubble=null;b.bubbleD=null;b.step=()=>{}}"); time.sleep(4)
        print(pg.evaluate("()=>[rona.act.n,rona.dog.act.n,rona.dog.x-rona.x,rona.u]")); d = pg.screenshot(clip={'x': 0, 'y': 0, 'width': w, 'height': h + 40}); im = Image.open(io.BytesIO(d)).convert('RGB'); im = im.crop((160, 306, 1840, 1146)); im = im.resize((1240, 620), Image.LANCZOS); im.save('/tmp/sampul.png'); im.save(OUT + 'drawable-nodpi/sampul.webp', quality=88, method=6); print(im.size); pg.close()
    if 'ikon' in sys.argv:
        pg = b.new_page(); pg.goto('file:///home/claude/work/rona/dev.html'); pg.evaluate('boot(1600)'); pg.evaluate("()=>{r.pose.yaw=0.1;r.pose.head=[0.02,0.05,-0.08];r.faceSt.mouth='au';r.faceSt.mc=1;r.faceSt.mo=0.5;r.show.doll=0;settle({},90)}")
        d = pg.evaluate("()=>{const s=shot()[0],h=r.mats.hc,v=r.vp;const f=(q)=>{const w=v[3]*q[0]+v[7]*q[1]+v[11]*q[2]+v[15];return[(v[0]*q[0]+v[4]*q[1]+v[8]*q[2]+v[12])/w,(v[1]*q[0]+v[5]*q[1]+v[9]*q[2]+v[13])/w]};return [s,f(h)]}")
        im = Image.open(io.BytesIO(base64.b64decode(d[0].split(',')[1]))).convert('RGBA'); cx = (d[1][0] + 1) / 2 * 1600; cy = (1 - d[1][1]) / 2 * 1600; s = 1600 / 6.4 * 2.22; f = im.crop((int(cx - s), int(cy - s * 1.03), int(cx + s), int(cy + s * 0.97))).resize((432, 432), Image.LANCZOS); f.save(OUT + 'mipmap-xxxhdpi/ikon_depan.webp', quality=92, method=6, exact=False); print('ikon', f.getbbox())
        # pratinjau dengan topeng bulat dan persegi membulat
        W = Image.new('RGB', (900, 440), (40, 44, 54)); g = np.linspace(0, 1, 432)[:, None, None]; bg = Image.fromarray(((np.array([236, 247, 255]) * (1 - g) + np.array([110, 176, 255]) * g) * np.ones((432, 432, 1))).astype('uint8')).convert('RGBA'); a = Image.alpha_composite(bg, f)
        for i in range(2):
            m = Image.new('L', (432, 432), 0); dr = ImageDraw.Draw(m); q = [72, 72, 360, 360]; dr.ellipse(q, fill=255) if i == 0 else dr.rounded_rectangle(q, 84, fill=255); W.paste(a.convert('RGB'), (i * 440, 4), m)
        W.save('/tmp/ikon_uji.png')
    b.close()
