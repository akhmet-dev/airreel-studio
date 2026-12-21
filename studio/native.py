"""Offline file exchange for the AirReel editor. No command listener or uploaded projects."""
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
import argparse, json, os, shutil, socket, subprocess, sys, time

TOOLS = Path(os.getenv('LOCALAPPDATA', Path.home())) / 'AirReelTools'

def managed(program):
    matches = list((TOOLS / program).rglob(program+'.exe')) if (TOOLS / program).exists() else []
    return str(matches[0]) if matches else None

def executable(name):
    if name.startswith('ns-'):
        local = TOOLS / 'nerf' / 'Scripts' / (name+'.exe')
        if local.is_file(): return str(local)
    if name in ('colmap','krita'):
        local = managed(name)
        if local: return local
    paths = {'blender': 'Blender Foundation/Blender */blender.exe', 'krita':'Krita*/bin/krita.exe'}
    installed = sorted(Path(os.getenv('ProgramFiles','C:/Program Files')).glob(paths[name])) if name in paths else []
    return shutil.which(name) or (str(installed[-1]) if installed else None)

def run(name,*args):
    tool = executable(name)
    if not tool:
        raise RuntimeError(f'{name} is not installed or missing from PATH')
    subprocess.run([tool,*map(str,args)],check=True)

def mcp(port,method,**params):
    with socket.create_connection(('127.0.0.1',port),timeout=15) as conn:
        conn.sendall(json.dumps({'type':method,'params':params}).encode())
        buf=bytearray()
        while len(buf)<8_000_000:
            chunk=conn.recv(65536)
            if not chunk: break
            buf.extend(chunk)
            try: result=json.loads(buf)
            except (ValueError,UnicodeError): continue
            if result.get('status')=='error' or result.get('success') is False:
                raise RuntimeError(str(result))
            return result
    raise RuntimeError('Invalid MCP response')

def start_comfy():
    def available():
        with socket.socket() as sock:
            sock.settimeout(.25)
            return sock.connect_ex(('127.0.0.1',8188)) == 0
    if available(): return
    python = TOOLS/'comfy/Scripts/python.exe'
    if not python.is_file(): raise RuntimeError('Start your local ComfyUI server on port 8188')
    with (TOOLS/'comfy-session.log').open('ab') as log:
        process = subprocess.Popen([python,'main.py','--cpu','--listen','127.0.0.1','--port','8188',
            '--disable-auto-launch'],cwd=TOOLS/'ComfyUI',stdout=log,stderr=log,
            creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    for _ in range(300):
        if available(): return
        if process.poll() is not None: break
        time.sleep(1)
    raise RuntimeError(f'Check {TOOLS / "comfy-session.log"}')

def comfy(path,out,prompt):
    start_comfy()
    graph=json.loads(path.read_text(encoding='utf-8-sig'))
    def api(route,data=None):
        req=Request('http://127.0.0.1:8188/'+route,data=json.dumps(data).encode() if data else None,
                    headers={'Content-Type':'application/json'})
        return urlopen(req,timeout=30).read()
    for node in graph.values():
        if node.get('class_type')=='CLIPTextEncode' and node['inputs'].get('text')=='AIRREEL':
            node['inputs']['text']=prompt
    uid=json.loads(api('prompt',{'prompt':graph}))['prompt_id']
    for _ in range(600):
        item=json.loads(api('history/'+uid)).get(uid)
        if item:
            for output in item['outputs'].values():
                if output.get('images'):
                    image=output['images'][0]
                    (out/Path(image['filename']).name).write_bytes(api('view?'+urlencode(image)))
                    return
            raise RuntimeError('No image in ComfyUI output')
        time.sleep(1)
    raise TimeoutError('ComfyUI timeout')

def main():
    p=argparse.ArgumentParser()
    p.add_argument('action',choices=['doctor','start-comfy','blender','blender-mcp','unreal-mcp','krita','colmap','nerf','nerf-cpu','splat','comfy','music','ffmpeg'])
    p.add_argument('source',nargs='?',type=Path)
    p.add_argument('--project',type=Path)
    p.add_argument('--prompt')
    p.add_argument('--out',type=Path,default=Path('airreel-output'))
    args=p.parse_args()
    action=args.action
    if action=='start-comfy':
        start_comfy()
        print('http://127.0.0.1:8188')
        return
    if action=='doctor':
        for name in ('ffmpeg','blender','krita','colmap','ns-process-data','ns-train','ns-export'):
            print(name,executable(name) or 'missing')
        for name,port in [('Blender MCP',9876),('Unreal MCP',55557),('ComfyUI',8188)]:
            with socket.socket() as sock:
                sock.settimeout(.4)
                print(name,'online' if not sock.connect_ex(('127.0.0.1',port)) else 'offline')
        from importlib.util import find_spec
        print('AudioCraft','installed' if find_spec('audiocraft') or (TOOLS/'audio/Lib/site-packages/audiocraft').exists() else 'missing')
        return
    if action=='music':
        audio_python = TOOLS/'audio'/'Scripts'/'python.exe'
        if audio_python.is_file() and Path(sys.executable).resolve()!=audio_python.resolve():
            return subprocess.run([audio_python,Path(__file__).resolve(),*sys.argv[1:]],check=True)
    colmap = executable('colmap')
    if colmap:
        binary = Path(colmap).parent
        os.environ['PATH'] = os.pathsep.join([str(binary),str(binary.parent/'lib'),os.environ['PATH']])
    project=json.loads(args.project.read_text(encoding='utf-8-sig')) if args.project else {}
    scenes=project.get('scenes',[])
    prompt=args.prompt or ' '.join([project.get('title',''),project.get('audioMood','')]).strip()
    src=args.source.resolve() if args.source else None
    if action in ['blender','krita','colmap','nerf','nerf-cpu','splat','comfy','ffmpeg'] and (not src or not src.exists()):
        p.error('Provide an existing input path')
    out=args.out.resolve()
    out.mkdir(exist_ok=True,parents=True)
    if action=='blender':
        if src.suffix.lower()!='.blend': p.error('Expected .blend')
        run('blender','--background','--disable-autoexec',src,'--python-exit-code','1','--python-expr',
            'import bpy,sys; bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_format="GLB")','--',out/'scene.glb')
    elif action=='blender-mcp':
        print(mcp(9876,'get_viewport_screenshot',filepath=str(out/'viewport.png'),max_size=1920,format='png'))
    elif action=='unreal-mcp':
        if not scenes: p.error('Pass --project airreel.json')
        for i,sc in enumerate(scenes[:100]):
            print(mcp(55557,'spawn_actor',name=f'AirReel_Camera_{i+1}',type='CameraActor',
                      location=[-400,i*250,160],rotation=[-8,0,0]))
        print(mcp(55557,'spawn_actor',name='AirReel_Key',type='PointLight',location=[0,0,350],rotation=[0,0,0]))
    elif action=='krita':
        run('krita','--nosplash','--export','--export-filename='+str(out/'art.png'),src)
        if not (out/'art.png').is_file(): raise RuntimeError('Krita export did not produce a PNG')
    elif action=='colmap':
        run('ns-process-data','images','--data',src,'--output-dir',out/'poses','--sfm-tool','colmap','--no-gpu','--matching-method','exhaustive')
    elif action=='nerf-cpu':
        run('ns-train','nerfacto','--data',src,'--output-dir',out/'training',
            '--machine.device-type','cpu','--pipeline.model.implementation','torch',
            '--pipeline.datamanager.train-num-rays-per-batch','512','--viewer.quit-on-train-completion','True')
    elif action=='nerf':
        run('ns-train','splatfacto','--data',src,'--output-dir',out/'training','--viewer.quit-on-train-completion','True')
    elif action=='splat':
        run('ns-export','gaussian-splat','--load-config',src,'--output-dir',out/'splats')
    elif action=='comfy': comfy(src,out,prompt)
    elif action=='music':
        if not prompt: p.error('Provide --prompt or --project')
        os.environ.setdefault('HF_HUB_DOWNLOAD_TIMEOUT','120')
        from audiocraft.models import MusicGen
        from audiocraft.data.audio import audio_write
        model=MusicGen.get_pretrained('facebook/musicgen-small')
        model.set_generation_params(duration=min(30,max(1,sum(float(sc.get('dur',4)) for sc in scenes) or 10)))
        audio_write(str(out/'music'),model.generate([prompt])[0].cpu(),model.sample_rate,strategy='peak', peak_clip_headroom_db=1.5)
    elif action=='ffmpeg':
        run('ffmpeg','-n','-i',src,'-vf','fps=60','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart',out/'delivery.mp4')
    print(out)

if __name__=='__main__':
    main()
