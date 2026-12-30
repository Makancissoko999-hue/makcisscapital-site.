import sys
from playwright.sync_api import sync_playwright
from PIL import Image
n=sys.argv[1]; N=int(sys.argv[2])
with sync_playwright() as p:
    b=p.chromium.launch(); g=b.new_page(viewport={'width':1080*N,'height':1350}); g.goto(f'file:///home/claude/studio/{n}.html'); g.wait_for_timeout(900)
    for i in range(N): g.screenshot(path=f'{n}-{i+1}.png',clip={'x':1080*i,'y':0,'width':1080,'height':1350})
    b.close()
s=Image.new('RGB',(1650,1385 if N>3 else 700),'#888')
for i in range(N):
    im=Image.open(f'{n}-{i+1}.png').convert('RGB').resize((540,675),Image.LANCZOS); s.paste(im,((i%3)*555,(i//3)*692))
s.save(f'{n}-planche.png')
