async function airRoute(from, to) {
  const R = await (airRoute.runtime ||= Recast());
  const mesh = new R.NavMesh(), config = new R.rcConfig();
  Object.assign(config,{cs:.25,ch:.2,walkableSlopeAngle:45,walkableHeight:2,walkableClimb:1,
    walkableRadius:4,maxEdgeLen:24,maxSimplificationError:1.3,minRegionArea:4,mergeRegionArea:8,
    maxVertsPerPoly:6,detailSampleDist:6,detailSampleMaxError:1,borderSize:0,tileSize:0});
  const v=[], indices=[];
  // A walkable stage with a central exclusion zone for the title.
  for (const [x,z,w,h] of [[0,0,100,32],[0,68,100,32],[0,32,34,36],[66,32,34,36]]) {
    const i=v.length/3;
    v.push(x,0,z,x+w,0,z,x+w,0,z+h,x,0,z+h);
    indices.push(i,i+2,i+1,i,i+3,i+2);
  }
  const a=new R.Vec3(from[0],0,from[1]), b=new R.Vec3(to[0],0,to[1]);
  try {
    mesh.build(v,v.length/3,indices,indices.length,config);
    const path=mesh.computePath(a,b);
    const points=Array.from({length:path.getPointCount()},(_,i)=>{
      const p=path.getPoint(i);return [p.x,p.z];
    });
    if(points.length<2) throw Error('No path');
    return points;
  } finally { mesh.destroy(); for(const obj of [a,b,config,mesh]) R.destroy(obj); }
}
