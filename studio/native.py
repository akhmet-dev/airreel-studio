"""Offline file exchange for the AirReel editor. No command listener or uploaded projects."""
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
import argparse, json, os, shutil, socket, subprocess, sys, time

def executable(name):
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

def comfy(path,out,prompt):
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
    p.add_argument('action',choices=['doctor','blender','blender-mcp','unreal-mcp','krita','colmap','nerf','splat','comfy','music','ffmpeg'])
    p.add_argument('source',nargs='?',type=Path)
    p.add_argument('--project',type=Path)
    p.add_argument('--prompt')
    p.add_argument('--out',type=Path,default=Path('airreel-output'))
    args=p.parse_args()
    action=args.action
    if action=='doctor':
        for name in ('ffmpeg','blender','krita','colmap','ns-process-data','ns-train','ns-export'):
            print(name,executable(name) or 'missing')
        for name,port in [('Blender MCP',9876),('Unreal MCP',55557),('ComfyUI',8188)]:
            with socket.socket() as sock:
                sock.settimeout(.4)
                print(name,'online' if not sock.connect_ex(('127.0.0.1',port)) else 'offline')
        from importlib.util import find_spec
        print('AudioCraft','installed' if find_spec('audiocraft') else 'missing')
        return
    project=json.loads(args.project.read_text(encoding='utf-8-sig')) if args.project else {}
    scenes=project.get('scenes',[])
    prompt=args.prompt or ' '.join([project.get('title',''),project.get('audioMood','')]).strip()
    src=args.source.resolve() if args.source else None
    if action in ['blender','krita','colmap','nerf','splat','comfy','ffmpeg'] and (not src or not src.exists()):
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
        run('krita',src,'--export','--export-filename',out/'art.png')
    elif action=='colmap':
        run('ns-process-data','images','--data',src,'--output-dir',out/'poses','--sfm-tool','colmap')
    elif action=='nerf':
        run('ns-train','splatfacto','--data',src,'--output-dir',out/'training','--viewer.quit-on-train-completion','True')
    elif action=='splat':
        run('ns-export','gaussian-splat','--load-config',src,'--output-dir',out/'splats')
    elif action=='comfy': comfy(src,out,prompt)
    elif action=='music':
        if not prompt: p.error('Provide --prompt or --project')
        from audiocraft.models import MusicGen
        from audiocraft.data.audio import audio_write
        model=MusicGen.get_pretrained('facebook/musicgen-small')
        model.set_generation_params(duration=min(30,max(1,sum(float(sc.get('dur',4)) for sc in scenes) or 10)))
        audio_write(str(out/'music'),model.generate([prompt])[0].cpu(),model.sample_rate,strategy='loudness')
    elif action=='ffmpeg':
        run('ffmpeg','-n','-i',src,'-vf','fps=60','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart',out/'delivery.mp4')
    print(out)

if __name__=='__main__':
    main()
