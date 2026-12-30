import sys,subprocess,os,pathlib
sys.path.insert(0,'/tmp/leger/scripts/equipes'); import cuisine
prof=pathlib.Path('/home/claude/studio/prof/user'); prof.mkdir(parents=True,exist_ok=True)
for lg,loc in (('es','es-ES'),('fr','fr-FR'),('en','en-GB')):
    f=f'/home/claude/studio/{lg}.xlsx'; cuisine.fabriquer(lg,True,f)
    (prof/'registrymodifications.xcu').write_text(f'''<?xml version="1.0" encoding="UTF-8"?><oor:items xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><item oor:path="/org.openoffice.Setup/L10N"><prop oor:name="ooSetupSystemLocale" oor:op="fuse"><value>{loc}</value></prop></item></oor:items>''')
    subprocess.run(['soffice','-env:UserInstallation=file:///home/claude/studio/prof','--headless','--convert-to','pdf','--outdir','/home/claude/studio',f],capture_output=True,timeout=120)
