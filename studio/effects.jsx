import React from 'react';
import {createRoot, extend} from '@react-three/fiber';
import {Mesh, TorusKnotGeometry, ShaderMaterial, WebGLRenderer} from 'three';
import {spring, interpolate} from 'remotion';
import {getProject} from '@theatre/core';
import quintic from '../node_modules/lygia/math/quintic.glsl';
import {Client} from '@colyseus/sdk';

extend({Mesh,TorusKnotGeometry,ShaderMaterial});
let state, knot, sheet;
const canvas = document.createElement('canvas');
canvas.width=canvas.height=512;
async function init() {
  const project=getProject('AirReel Studio',{state:{definitionVersion:'0.4.0',revisionHistory:['airreel'],
    sheetsById:{Motion:{staticOverrides:{byObject:{}},sequence:{type:'PositionalSequence',length:5,subUnitsPerUnit:60,
      tracksByObject:{Knot:{trackIdByPropPath:{'["turn"]':'orbit'},trackData:{orbit:{type:'BasicKeyframedTrack',
        keyframes:[0,2.5,5].map((position,i)=>({id:'r'+i,position,value:i/2,connectedRight:true,handles:[.5,1,.5,0]}))}}}}}}}}});
  await project.ready;
  sheet=project.sheet('Motion');
  sheet.object('Knot',{turn:0});
  const renderer=new WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
  const root=createRoot(canvas);
  await root.configure({gl:renderer,frameloop:'never',size:{width:512,height:512,top:0,left:0},
    camera:{position:[0,0,5],fov:43}});
  await new Promise(resolve=>{const store=root.render(
    <mesh ref={ref=>{if(ref){knot=ref; queueMicrotask(()=>{state=store.getState();resolve();});}}}>
      <torusKnotGeometry args={[1,.26,160,24]}/>
      <shaderMaterial vertexShader={`varying vec3 n;
        void main(){ n=normalMatrix*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`}
        fragmentShader={quintic+`
          varying vec3 n;
          void main(){
            vec3 v=normalize(n);
            float light=quintic(clamp(.5+.5*dot(v,normalize(vec3(-.4,.7,1.))),0.,1.));
            vec3 rgb=mix(vec3(.15,.11,.42),vec3(.58,.94,.92),light);
            gl_FragColor=vec4(rgb+pow(1.-abs(v.z),3.)*vec3(.4,.2,.55),1.);
          }`}/>
    </mesh>);});

}
let ready;
export const prepare=()=>ready ||= init();
export function draw(ctx,sc,t,w,h) {
  if(!state) return;
  sheet.sequence.position=t*5;
  const progress=sheet.object('Knot',{turn:0}).value.turn;
  knot.rotation.set(progress*Math.PI*2,progress*Math.PI*2,.3);
  state.advance(progress,true);
  const size=Math.min(w,h)*.68;
  ctx.drawImage(canvas,(w-size)/2,(h-size)/2,size,size);
  const fps=60, frame=Math.round(t*sc.dur*fps);
  const intro=spring({fps,frame,config:{damping:16}});
  ctx.save();
  ctx.globalAlpha=interpolate(t,[0,.06,.89,1],[0,1,1,0],{extrapolateRight:'clamp'});
  ctx.textAlign='center';ctx.font='bold '+Math.round(Math.min(w,h)*.05)+'px sans-serif';
  ctx.fillStyle='white';ctx.shadowColor='#15162f';ctx.shadowBlur=12;
  ctx.fillText(sc.stage || 'AirReel',w/2,h*.84+(1-intro)*h*.13,w*.85);
  ctx.restore();
}
export async function connect(endpoint,roomId) {
  const client=new Client(endpoint);
  return roomId ? client.joinById(roomId) : client.create('airreel');
}
