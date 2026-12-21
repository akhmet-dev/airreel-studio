const {buildSync}=require('esbuild');
buildSync({entryPoints:['studio/effects.jsx'],bundle:true,format:'esm',target:'es2022',
  loader:{'.glsl':'text'},minify:true,legalComments:'eof',outfile:'public/studio-fx.js'});
const fs=require('fs');
const licenses=[];
for(const name of ['@createjs/tweenjs','animejs','shifty','@motion-canvas/core','react','react-dom','three','@react-three/fiber','@theatre/core','@colyseus/sdk','@colyseus/schema','remotion','lygia','scheduler','zustand','react-reconciler','its-fine','@theatre/dataverse']){
 const dir='node_modules/'+name;
 if(!fs.existsSync(dir))continue;
 const file=fs.readdirSync(dir).find(f=>/^license(\.|$)/i.test(f));
 if(file)licenses.push(name+'\n'+fs.readFileSync(dir+'/'+file,'utf8'));
}
fs.writeFileSync('public/studio-licenses.txt',licenses.join('\n\n'));
buildSync({entryPoints:['studio/curves.js'],bundle:true,format:'iife',globalName:'AirCurves',target:'es2022',
  minify:true,legalComments:'eof',outfile:'public/curves.js'});
