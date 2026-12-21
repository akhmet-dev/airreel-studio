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
