'use strict';

// Scene-relative time keeps keys attached when a clip is trimmed or reordered.
function motionPose(keys, time, curve='smooth') {
  const left = keys.findLast(k => k[0] <= time) || keys[0];
  const right = keys.find(k => k[0] >= time) || keys.at(-1);
  const u = (time - left[0]) / (right[0] - left[0] || 1);
  const curves = globalThis.AirCurves?.curves;
  const ease = curves && Object.hasOwn(curves,curve) ? curves[curve](u) : u*u*(3-2*u);
  return left.slice(1).map((v,i) => Math.max([0,0,-360,5][i], Math.min([100,100,360,200][i], v+(right[i+1]-v)*ease)));
}

function cleanMotionLayers(layers) {
  if (!Array.isArray(layers)) return [];
  const result = [];
  for (const l of layers) {
    if (!l || !['json','glb'].includes(l.kind) || result.some(r=>r.kind === l.kind)) continue;
    if (typeof l.id !== 'string' || !(l.id === 'wolf' && l.kind === 'glb' || /^[a-f0-9-]{36}$/i.test(l.id))) continue;
    if (!Array.isArray(l.keys)) continue;
    const unique = new Map();
    for (const raw of l.keys.slice(0,1001)) {
      const key = Array.isArray(raw) ? raw : raw?.pose;
      if (!Array.isArray(key) || key.length !== 5 || !key.every(Number.isFinite)) continue;
      const [t,x,y,r,s] = key;
      if (t<0 || t>1 || x<0 || x>100 || y<0 || y>100 || Math.abs(r)>360 || s<5 || s>200) continue;
      unique.set(t,key.slice());
    }
    if (unique.size) result.push({kind:l.kind,id:l.id,...(['bounce','back','circular','accelerate'].includes(l.curve)?{curve:l.curve}:{}),name:String(l.name || l.kind).slice(0,160),
      keys:[...unique.values()].sort((a,b)=>a[0]-b[0])});
  }
  return result;
}

if (typeof module !== 'undefined') module.exports = { motionPose, cleanMotionLayers };
else (() => {
  const el = id => document.getElementById('motion-' + id);
  const stage = el('stage');
  const assets = new Map(), pending = new Map(), scripts = new Map();
  let selected = 'glb', engine, dbPromise, lastScene, signature, dragging = false;
  const scene = () => project.scenes[activeIdx];
  const layer = () => scene()?.motionLayers?.find(l => l.kind === selected);
  const start = () => project.scenes.slice(0, activeIdx).reduce((n,s) => n + Number(s.dur), 0);
  const time = () => Math.max(0, Math.min(1, (playback.elapsed - start()) / scene().dur));

  function script(name) {
    if (!scripts.has(name)) scripts.set(name, new Promise((resolve,reject) => {
      const tag = document.createElement('script');
      tag.src = '/assets/motion/' + name;
      tag.onload = resolve;
      tag.onerror = () => { scripts.delete(name); reject(Error(name + ' жүктелмеді')); };
      document.head.append(tag);
    }));
    return scripts.get(name);
  }

  // Only IDs and keyframes enter the project document. Files stay in IndexedDB.
  async function fileStore(id, file) {
    dbPromise ||= new Promise((resolve,reject) => {
      const req = indexedDB.open('airreel-motion', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('assets');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const db = await dbPromise;
    return new Promise((resolve,reject) => {
      const tx = db.transaction('assets', file ? 'readwrite' : 'readonly');
      const store = tx.objectStore('assets');
      const req = file ? store.put(file,id) : store.get(id);
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  }

  async function model(file) {
    await script('babylon.js');
    await script('babylonjs.loaders.min.js');
    const B = window.BABYLON, V = B.Vector3;
    if (!engine) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 720;
      engine = new B.Engine(canvas,true,{alpha:true,preserveDrawingBuffer:true});
    }
    const world = new B.Scene(engine);
    try {
      world.clearColor = new B.Color4(0,0,0,0);
      const camera = new B.FreeCamera('view',new V(0,.35,-6),world);
      camera.setTarget(V.Zero());
      new B.HemisphericLight('sky',new V(0,1,-1),world).intensity = 1.5;
      new B.DirectionalLight('rim',new V(-1,-1,1),world).intensity = 2;
      const result = await B.SceneLoader.ImportMeshAsync('', '', file || '/assets/motion/wolf.glb', world, null, file ? '.' + file.name.split('.').at(-1).toLowerCase() : '.glb');
      result.animationGroups.forEach(group => group.stop());
      const pivot = new B.TransformNode('pivot',world);
      const root = result.meshes[0];
      if (!root) throw Error('3D модель табылмады');
      root.parent = pivot;
      if (!root.getChildMeshes().length) {
        const bounds = root.getBoundingInfo().boundingBox.extendSize;
        root.scaling.scaleInPlace(.5 / Math.max(.0001,bounds.x,bounds.y,bounds.z));
      } else root.normalizeToUnitCube(true);
      root.scaling.scaleInPlace(3.7);
      const {min,max} = root.getHierarchyBoundingVectors(true);
      root.position.subtractInPlace(min.add(max).scale(.5));
      await world.whenReadyAsync();
      return { frame(t,angle) {
        pivot.rotation.y = angle * Math.PI / 180;
        world.render();
        return engine.getRenderingCanvas();
      }, dispose: () => world.dispose() };
    } catch (err) { world.dispose(); throw err; }
  }

  async function vector(file) {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.layers) || !(data.op > data.ip && data.w > 0 && data.h > 0)
      || Math.max(data.w,data.h) > 4096 || data.assets?.some(a => a.p && !a.p.startsWith('data:image/')))
      throw Error('Кірістірілген ресурстары бар Lottie JSON таңдаңыз');
    await script('lottie_light_canvas.min.js');
    const canvas = document.createElement('canvas');
    canvas.width = data.w; canvas.height = data.h;
    const anim = lottie.loadAnimation({renderer:'canvas',animationData:data,autoplay:false,loop:false,
      rendererSettings:{context:canvas.getContext('2d'),clearCanvas:true}});
    return { frame(t) {
      anim.goToAndStop(t * Math.max(0, anim.totalFrames - 1),true);
      return canvas;
    }, dispose: () => anim.destroy() };
  }

  async function load(l, file) {
    if (assets.has(l.id)) return;
    if (!pending.has(l.id)) pending.set(l.id, (async () => {
      if (l.id !== 'wolf') {
        file ||= await fileStore(l.id);
        if (!file) throw Error(l.name + ' — файлды қайта қосыңыз');
      }
      const resource = l.kind === 'glb' ? await model(file) : await vector(file);
      assets.set(l.id,resource);
    })().finally(() => pending.delete(l.id)));
    await pending.get(l.id);
  }
  async function prepare(scenes) {
    if (scenes.some(s=>s.orbitFx)) await prepareFx();
    for (const sc of scenes) for (const l of sc.motionLayers || []) await load(l);
  }

  function paint(ctx,sc,t,w,h) {
    if(sc.orbitFx) fx?.draw(ctx,sc,t,w,h);
    for (const l of sc.motionLayers || []) {
      const resource = assets.get(l.id);
      if (!resource) continue;
      const [x,y,angle,scale] = motionPose(l.keys,t,l.curve);
      const image = resource.frame(t,angle);
      const ratio = Math.min(w,h) * scale / 100 / Math.max(image.width,image.height);
      ctx.save();
      ctx.translate(w*x/100,h*y/100);
      if (l.kind === 'json') ctx.rotate(angle*Math.PI/180);
      ctx.scale(ratio,ratio);
      ctx.drawImage(image,-image.width/2,-image.height/2);
      ctx.restore();
    }
  }

  function seek(t) {
    stopEditorPlayback();
    playback.elapsed = start() + t * scene().dur;
    updateScrubber();
    renderSubtitleDisplay(scene(),t);
    const video = document.getElementById('stage-bg-video');
    if (!video.classList.contains('hidden') && video.duration) video.currentTime = t * scene().dur % video.duration;
  }
  function changed() { signature = null; scheduleAutoSave(); sync(); }
  function setKey(values) {
    const l = layer(), t = +time().toFixed(3);
    l.keys = l.keys.filter(k => Math.abs(k[0]-t) > .00051);
    l.keys.push([t,...values]);
    l.keys.sort((a,b) => a[0]-b[0]);
    changed();
  }
  const fields = [['X',0,100],['Y',0,100],['Бұрыш °',-360,360],['Өлшем %',5,200]].map(([name,min,max]) => {
    const label = document.createElement('label');
    label.style = 'display:grid;grid-template-columns:72px 1fr 32px;gap:6px;align-items:center;font-size:12px;margin:8px 0';
    label.innerHTML = name + '<input type="range" style="min-width:0;width:100%;accent-color:#d8f762"><output></output>';
    el('fields').append(label);
    const input = label.querySelector('input');
    input.min = min; input.max = max;
    input.oninput = () => {
      if (!dragging) { stopEditorPlayback(); pushHistorySnapshot(); dragging = true; }
      setKey(fields.map(f => +f.value));
    };
    input.onchange = () => dragging = false;
    return input;
  });

  // Keep mobile previews proportional to the displayed stage. Export uses its own full-size canvas.
  let previewShort = 720;
  const frame = document.getElementById('nle-stage-frame');
  if (window.ResizeObserver) new ResizeObserver(([entry])=>{
    const {width,height}=entry.contentRect;
    if (!width || !height) return;
    const size=Math.max(144,Math.min(720,Math.ceil(Math.min(width,height)*devicePixelRatio/9)*9));
    if (size!==previewShort) { previewShort=size; if (!stage.hidden) sync(); }
  }).observe(frame);
  function sync() {
    const sc = scene(), layers = sc?.motionLayers || [];
    if (stage.hidden && !layers.length && !sc?.orbitFx && lastScene===sc && +el('fps').value===(project.exportFps||30)) return;
    el('fps').value = project.exportFps || 30;
    stage.hidden = !layers.length && !sc?.orbitFx;
    el('edit').hidden = !layers.length;
    el('fx').classList.toggle('active',!!sc?.orbitFx);
    if (lastScene !== sc || (!layers.length && signature)) {
      lastScene = sc; signature = null;
      el('status').textContent = 'Файлдар осы браузерде сақталады.';
    }
    if(stage.hidden) return;
    if(sc.orbitFx && !fxReady){
      if(!fxLoading){fxLoading=true;prepareFx().then(()=>{fxReady=true;sync();}).catch(e=>note(e.message)).finally(()=>fxLoading=false);}
    }
    if(layers.length){
    if (!layer()) selected = layers[0].kind;
    const l = layer(), t = time();
    el('curve').value=l.curve||'smooth';
    const next = selected + ':' + layers.map(a=>a.id).join('/') + ':' + sc.dur;
    if (signature !== next) {
      signature = next;
      el('layers').replaceChildren();
      for (const item of layers) {
        const btn = document.createElement('button');
        btn.className = 'text-opt-btn' + (item === l ? ' active' : '');
        btn.textContent = item.kind === 'glb' ? '3D' : 'Lottie';
        btn.onclick = () => { selected = item.kind; sync(); };
        el('layers').append(btn);
      }
      el('keys').replaceChildren();
      for (const [at] of l.keys) {
        const btn = document.createElement('button');
        btn.style = 'position:absolute;transform:translateX(-50%);background:none;border:0;color:#d8f762;cursor:pointer;left:' + at*100 + '%';
        btn.textContent = '◆'; btn.title = (at*sc.dur).toFixed(2) + ' с';
        btn.onclick = () => seek(at);
        el('keys').append(btn);
      }
      el('status').textContent = l.name + ' · Осы браузерде';
      if (layers.some(a=>!assets.has(a.id))) {
        el('status').textContent = 'Жүктелуде…';
        prepare([sc]).then(() => { if (scene() === sc) { el('status').textContent = l.name; sync(); } })
          .catch(e => { if (scene() === sc) el('status').textContent = e.message; });
      }
    }
    el('time').value = t*1000;
    el('delete').disabled = l.keys.length < 2 || !l.keys.some(k=>Math.abs(k[0]-t)<.00051);
    motionPose(l.keys,t,l.curve).forEach((v,i) => {
      fields[i].value = v; fields[i].nextSibling.value = Math.round(v);
    });
    }
    const portrait = project.format === '9:16';
    const w = portrait ? previewShort : previewShort*16/9, h = portrait ? previewShort*16/9 : previewShort;
    if (stage.width !== w || stage.height !== h) { stage.width = w; stage.height = h; }
    const ctx = stage.getContext('2d');
    ctx.clearRect(0,0,w,h);
    paint(ctx,sc,time(),w,h);
  }

  async function add(file) {
    stopEditorPlayback();
    const sc = scene(), kind = file?.name.toLowerCase().endsWith('.json') ? 'json' : 'glb';
    const l = {id:file ? crypto.randomUUID() : 'wolf',kind,name:file?.name || 'Қасқыр',
      keys:file ? [[0,50,50,0,80]] : [[0,50,52,-115,92],[.5,50,47,-168,101],[1,50,52,-115,92]]};
    el('status').textContent = 'Жүктелуде…';
    el('wolf').disabled = el('import').disabled = true;
    try {
      await load(l,file);
      if (file) await fileStore(l.id,file);
      if (sc !== scene()) return;
      pushHistorySnapshot();
      sc.motionLayers = [...(sc.motionLayers || []).filter(a=>a.kind !== kind),l];
      selected = kind;
      changed();
      for (const [id,resource] of assets) {
        if (!project.scenes.some(s=>s.motionLayers?.some(a=>a.id === id))) {
          resource.dispose(); assets.delete(id);
        }
      }
    } catch (e) { el('status').textContent = e.message; }
    finally { el('wolf').disabled = el('import').disabled = false; }
  }
  el('curve').onchange = e => {
    const curve=e.target.value;
    stopEditorPlayback();
    pushHistorySnapshot();
    layer().curve=curve;
    changed();
  };
  el('wolf').onclick = () => add();
  el('import').onclick = () => el('file').click();
  el('file').onchange = e => {
    const file = e.target.files[0];
    if (file) add(file);
    e.target.value = '';
  };
  el('time').oninput = e => seek(+e.target.value/1000);
  el('add').onclick = () => { stopEditorPlayback(); pushHistorySnapshot(); setKey(motionPose(layer().keys,time(),layer().curve)); };
  el('delete').onclick = () => {
    stopEditorPlayback();
    const l = layer();
    if (l.keys.length < 2) return;
    pushHistorySnapshot();
    const index = l.keys.findIndex(k=>Math.abs(k[0]-time())<.00051);
    if (index < 0) return;
    l.keys.splice(index,1);
    changed();
  };
  el('remove').onclick = () => {
    pushHistorySnapshot();
    scene().motionLayers = scene().motionLayers.filter(a=>a.kind !== selected);
    changed();
  };
  el('fps').onchange = e => { pushHistorySnapshot(); project.exportFps = +e.target.value; changed(); };
  // Timestamp frames explicitly so slow GPU rendering cannot drop video frames.
  async function createEncoder(width,height,fps) {
    if (!window.VideoEncoder || !window.AudioEncoder || !window.OfflineAudioContext) return null;
    const video = {codec:'avc1.420020',width,height,framerate:fps,bitrate:6500000,hardwareAcceleration:'prefer-software'};
    const audio = {codec:'mp4a.40.2',numberOfChannels:2,sampleRate:48000,bitrate:128000};
    if (!(await VideoEncoder.isConfigSupported(video)).supported ||
        !(await AudioEncoder.isConfigSupported(audio)).supported) return null;
    await script('mp4-muxer.js');
    const target = new Mp4Muxer.ArrayBufferTarget();
    const mux = new Mp4Muxer.Muxer({target,fastStart:'in-memory',firstTimestampBehavior:'offset',
      video:{codec:'avc',width,height,frameRate:fps},audio:{codec:'aac',sampleRate:48000,numberOfChannels:2}});
    let error, index = 0;
    const fail = e => {error = e;};
    const v = new VideoEncoder({output:(chunk,meta)=>mux.addVideoChunk(chunk,meta),error:fail});
    const a = new AudioEncoder({output:(chunk,meta)=>mux.addAudioChunk(chunk,meta),error:fail});
    v.configure(video); a.configure(audio);
    const check = () => {if (error) throw error;};
    return {
      async frame(canvas) {
        check();
        const timestamp = Math.round(index*1e6/fps);
        const f = new VideoFrame(canvas,{timestamp,duration:Math.round((index+1)*1e6/fps)-timestamp});
        try { v.encode(f,{keyFrame:index++ % (fps*2) === 0}); } finally { f.close(); }
        if (v.encodeQueueSize > 8) await v.flush();
      },
      async finish(context) {
        await v.flush();
        const buffer = await context.startRendering();
        for (let i=0;i<buffer.length;i+=1024) {
          check();
          const n = Math.min(1024,buffer.length-i), data = new Float32Array(n*2);
          for (let j=0;j<2;j++) data.set(buffer.getChannelData(j).subarray(i,i+n),j*n);
          const block = new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:n,
            numberOfChannels:2,timestamp:Math.round(i*1e6/48000),data});
          try { a.encode(block); } finally { block.close(); }
          if (a.encodeQueueSize > 64) await a.flush();
        }
        await a.flush(); check(); mux.finalize();
        return new Blob([target.buffer],{type:'video/mp4'});
      },
      close() { for (const enc of [v,a]) if (enc.state !== 'closed') enc.close(); }
    };
  }
  let fx, room, fxReady=false, fxLoading=false;
  async function prepareFx() {
    fx ||= await import('/studio-fx.js');
    await fx.prepare();
  }
  const panel=document.createElement('details');
  panel.style='line-height:1.6;font-size:12px';
  panel.innerHTML=`
    <summary style="cursor:pointer;color:#d8f762">Studio · FX және құралдар</summary>
    <div style="display:grid;gap:7px;margin-top:8px">
      <button class="text-opt-btn" id="motion-fx">3D титр · Orbit</button>
      <button class="text-opt-btn" id="motion-route">Recast · Мәтінді айналып өту</button>
      <button class="text-opt-btn" id="motion-html">Hyperframes · HTML</button>
      <button class="text-opt-btn" id="motion-native">Жергілікті нәтижелерді қосу</button>
      <input type="file" multiple id="motion-results" accept=".png,.jpg,.jpeg,.webp,.mp4,.wav,.mp3,.glb,.ply,.splat" hidden>
      <a href="https://superspl.at/editor" target="_blank" rel="noopener" style="color:inherit">SuperSplat ↗ · PLY / SPLAT</a>
      <button class="text-opt-btn" id="motion-kit">Жергілікті жоба · JSON</button>
      <button class="text-opt-btn" id="motion-image">Krita / ComfyUI · Сурет</button>
      <button class="text-opt-btn" id="motion-music">AudioCraft · Дыбыс</button>
      <button class="text-opt-btn" id="motion-rooms">Colyseus · Синхрондау</button>
      <a href="/studio-guide.html" target="_blank" rel="noopener" style="color:inherit">Blender, Unreal, COLMAP, Nerfstudio, SuperSplat ↗</a>
      <small id="motion-note" aria-live="polite" style="overflow-wrap:anywhere"></small>
    </div>`;
  el('panel').append(panel);
  const note = text => el('note').textContent=text;
  function action(id,fn) {
    el(id).onclick=async()=>{
      el(id).disabled=true;
      try {note('…');await fn();}
      catch(e){note(e.message);}
      finally{el(id).disabled=false;}
    };
  }
  action('fx',async()=>{
    const sc=scene();
    if(!sc.orbitFx) await prepareFx();
    if(sc!==scene()) return;
    pushHistorySnapshot();sc.orbitFx=!sc.orbitFx;
    changed();note(sc.orbitFx?'Orbit қосылды':'Orbit өшірілді');
  });
  action('route',async()=>{
    const l=layer();
    if(!l) throw Error('Алдымен 3D немесе Lottie қабатын қосыңыз');
    stopEditorPlayback();
    await script('recast.js');
    const path=await airRoute([12,50],[88,50]);
    if(l!==layer()) return;
    const [, , ,r,s]=l.keys[0];
    pushHistorySnapshot();
    l.keys=path.map(([x,y],i)=>[i/(path.length-1),x,y,r,Math.min(32,s)]);
    changed();note(path.length+' кадр · Орталық аймақ бос қалды');
  });
  action('kit',()=>{
    downloadBlob(new Blob([JSON.stringify(sanitizeProjectForStorage(project),null,2)],{type:'application/json'}),'airreel.json');
    note('airreel.json → npm run studio');
  });
  action('html',()=>{
    const portrait=project.format==='9:16',w=portrait?720:1280,h=portrait?1280:720;
    let offset=0;
    const clips=project.scenes.map((sc,i)=>{
      const duration=Number(sc.dur)||4;
      const text=document.createElement('span');
      text.textContent=sc.overlayText||sc.stage||sc.text;
      const html='<div class="clip" id="s'+i+'" data-start="'+offset+'" data-duration="'+duration+'" data-track-index="0">'+text.innerHTML+'</div>';
      offset+=duration; return html;
    }).join('');
    const html=`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#0c1020;color:white}.clip{position:absolute;inset:0;display:grid;place-items:center;padding:8%;font:bold 64px sans-serif;text-align:center;background:radial-gradient(ellipse at top,#244560,#0c1020)}</style>
      <div id="stage" data-composition-id="airreel" data-start="0" data-width="${w}" data-height="${h}" data-duration="${offset}" style="position:relative;width:${w}px;height:${h}px">${clips}</div>
      <script src="https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js"></script>
      <script>const tl=gsap.timeline({paused:true});document.querySelectorAll('.clip').forEach(el=>{const t=+el.dataset.start,d=+el.dataset.duration;tl.fromTo(el,{autoAlpha:0,y:35},{autoAlpha:1,y:0,duration:Math.min(.4,d/2)},t).to(el,{autoAlpha:0,duration:.2},t+d-.2)});window.__timelines={airreel:tl}</script>`;
    downloadBlob(new Blob([html],{type:'text/html'}),'index.html');note('Титрлер мен сахна ұзақтығы экспортталды');
  });
  el('native').onclick=()=>el('results').click();
  el('results').onchange=async e=>{
    const files=Array.from(e.target.files);e.target.value='';
    const used=new Set();
    for(const file of files){
      const kind=/\.(glb|ply|splat)$/i.test(file.name)?'3d':/\.(wav|mp3)$/i.test(file.name)?'audio':'photo';
      if(used.has(kind)){note('Әр түрден бір файл таңдаңыз');return;}
      used.add(kind);
    }
    for(const file of files){
      if(/\.(glb|ply|splat)$/i.test(file.name)){await add(file);continue;}
      const input=document.getElementById(/\.(wav|mp3)$/i.test(file.name)?'local-audio-upload':'local-photo-upload');
      const data=new DataTransfer();data.items.add(file);input.files=data.files;
      input.dispatchEvent(new Event('change',{bubbles:true}));
    }
  };
  el('image').onclick=()=>document.getElementById('local-photo-upload').click();
  el('music').onclick=()=>document.getElementById('local-audio-upload').click();
  action('rooms',async()=>{
    if(room){await room.leave();room=null;note('Байланыс үзілді');return;}
    const endpoint=prompt('Colyseus URL','ws://127.0.0.1:2567');
    if(!endpoint){note('');return;}
    if(!/^wss:\/\/|^ws:\/\/127\.0\.0\.1:/.test(endpoint))throw Error('WSS URL қажет');
    const code=prompt('Бөлме коды · жаңа бөлме үшін бос қалдырыңыз','');
    if(code===null){note('');return;}
    fx ||= await import('/studio-fx.js');
    room=await fx.connect(endpoint,code.trim());
    room.onMessage('cursor',({index,t})=>{
      if(!project.scenes[index])return;
      if(activeIdx!==index){activeIdx=index;renderEditorAll();}
      seek(t);
    });
    room.onLeave(()=>{room=null;note('Байланыс үзілді');});
    note('Бөлме: '+room.roomId+' · уақыт жүгірткісін жылжытыңыз');
  });
  el('time').addEventListener('change',()=>room?.send('cursor',{index:activeIdx,t:time()}));

  window.airMotion = {sync,prepare,paint,createEncoder};
  sync();
})();
