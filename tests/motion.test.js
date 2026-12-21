const test = require('node:test');
const assert = require('node:assert/strict');
const { motionPose, cleanMotionLayers } = require('../public/motion.js');

test('motion holds endpoints and eases between scene-relative keys', () => {
  const keys = [[.25,0,10,-90,50],[.75,100,30,90,100]];
  assert.deepEqual(motionPose(keys,0),keys[0].slice(1));
  assert.deepEqual(motionPose(keys,.5),[50,20,0,75]);
  assert.deepEqual(motionPose(keys,1),keys[1].slice(1));
  assert.equal(motionPose(keys,.375)[0],15.625);
});

test('motion accepts Firestore pose maps and rejects corrupt layers and keys', () => {
  const start = [0,50,50,0,80], end = [1,10,10,45,100];
  const layer = {id:'wolf',kind:'glb',name:'Wolf',keys:[{pose:end},null,start,start,[0,NaN,0,0,50]]};
  assert.deepEqual(cleanMotionLayers([null,layer,layer]),[{...layer,keys:[start,end]}]);
  assert.deepEqual(cleanMotionLayers([{...layer,keys:[]},{...layer,id:'bad'}]),[]);
});
test('all shipped motion curves preserve endpoints and return finite, distinct values', () => {
  const vm = require('node:vm');
  const source = require('node:fs').readFileSync(require.resolve('../public/curves.js'),'utf8');
  const context = {window:{},self:{},performance, setTimeout,clearTimeout};
  vm.runInNewContext(source,context);
  const curves = Object.values(context.AirCurves.curves);
  assert.equal(curves.length,5);
  for (const curve of curves) {
    assert.ok(Math.abs(curve(0))<1e-6);
    assert.ok(Math.abs(curve(1)-1)<1e-6);
    for(let i=0;i<=100;i++)assert.ok(Number.isFinite(curve(i/100)));
  }
  assert.equal(new Set(curves.map(fn=>fn(.37))).size,5);
});
