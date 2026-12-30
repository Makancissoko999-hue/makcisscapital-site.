exec(open('/home/claude/bqtest/bout.py').read().split('\nwith sync_playwright()')[0])
import datetime as dt
T=lambda h:(dt.datetime.now(dt.timezone.utc)-dt.timedelta(hours=h)).strftime('%Y-%m-%dT%H:%M:%SZ')
J=lambda i,h,arch=False:dict(id=i,type='journal',langue='fr',titre='Le journal '+i,lien='radar-vip.html',appel='Voir ces achats',legende='x',hashtags='#MAKCISSTV',modele=12,video='tv/journal-2026-12-30-06-matin-fr.mp4',voix='tv/journal-2026-12-30-06-matin-fr.mp4',image='tv/journal-2026-12-30-06-matin-fr.jpg',musique='My Way, AudioWay',duree=29,cree=T(h))
with sync_playwright() as p:
    n=p.chromium.launch(); 
    for role in ('fondateur','acheteur'):
        x=n.new_context(viewport=dict(width=390,height=844),locale='fr-FR',timezone_id='Europe/Madrid',service_workers='block'); x.set_default_timeout(12000); g=x.new_page(); E=[]; g.on('pageerror',lambda e:E.append(str(e)[:160])); g.route('**/*supabase*.js*',lambda r:r.fulfill(content_type='text/javascript',body=STUB.replace("role:'fondateur'","role:'"+role+"'")))
        g.route('**/data/journaux.json',lambda r:r.fulfill(json=dict(journaux=[J('soir',1),J('matin',9),J('vieux',25)],totaux={}))); g.route('**/data/journaux-archives.json',lambda r:r.fulfill(json=[J('archive',40)]))
        g.goto('http://127.0.0.1:8098/app.html#tv/actus'); g.wait_for_timeout(4000); print(role,'tv/actus :',g.evaluate("[...document.querySelectorAll('main video')].length"),[t for t in ('soir','matin','vieux','archive') if 'Le journal '+t in g.locator('main').inner_text()]); g.screenshot(path=f'/tmp/ja-{role}.png')
        if role=='fondateur':
            g.goto('http://127.0.0.1:8098/app.html#profil/maison'); g.wait_for_selector('.vi-case'); g.locator('.vi-zone button',has_text='Journal').first.click(timeout=4000); g.wait_for_timeout(500); print(g.locator('.vi-case').all_inner_texts()); g.screenshot(path='/tmp/jb.png')
        print(E); x.close()
    n.close()
