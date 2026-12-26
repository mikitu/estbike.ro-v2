// Versioned, dimensionless terrain grid. No longitude, latitude, real POIs or GPX export.
const sharp=require('sharp');
const path=require('node:path');
const {sin,cos,exp,round,hypot}=Math;
const code='circuit-v1';
const width=1200,height=540;
function terrain(x,y) {
  const ridge=exp(-(((x-670)/370)**2+((y-160)/290)**2));
  let h=970+1080*ridge;
  for(let f=1;f<90;f*=2.12)
    h+=105/f*sin((x+.7*y)*f/39+sin(y*f/47))*cos((y-.3*x)*f/54);
  return h;
}
async function seedCircuit(pool) {
  // Render a shaded relief from the same surface as the profile. The
  // high-frequency grain is only a texture, never part of the height model.
  let state=83093;
  function sample(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;}
  const grid=Float32Array.from({length:width*height},sample);
  function noise(x,y,scale){
    const ix=Math.floor(x/scale),iy=Math.floor(y/scale),dx=x/scale-ix,dy=y/scale-iy;
    const i=iy*width+ix;
    return ((1-dx)*grid[i]+dx*grid[i+1])*(1-dy)+((1-dx)*grid[i+width]+dx*grid[i+width+1])*dy;
  }
  const buffer=Buffer.alloc(width*height*3);
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const z=terrain(x,y);
    const light=Math.max(.52,Math.min(1.42,1+(terrain(x+3,y+3)-z)*.016));
    const tone=(z-800)/1400;
    const grain=noise(x,y,47)*.4+noise(x,y,18)*.29+noise(x,y,6)*.19+noise(x,y,2)*.12;
    const tint=light*(z%100<4?.64:1)*(.72+.36*sample())*(grain>.55?1.35:.8);
    const rgb=[21+91*tone,53+62*tone,38+14*tone];
    rgb.forEach((v,c)=>buffer[3*(y*width+x)+c]=round(v*tint));
  }
  await sharp(buffer,{raw:{width,height,channels:3}}).webp({quality:89})
    .toFile(path.resolve(__dirname,'../../../web/public/assets/editorial/'+code+'.webp'));
  const points=[];
  let metres=0;
  for(let i=0;i<=240;i++){
    const t=i*Math.PI/120+2.62;
    const radius=1+.1*cos(5*t)+.037*sin(18*t)+.019*sin(39*t)+.011*sin(81*t);
    const x=round(600+445*radius*cos(t));
    const y=round(272+164*radius*sin(t)-67*cos(t)+29*sin(t*4));
    if(i) metres+=hypot(x-points[i-1].x,y-points[i-1].y)*33;
    points.push({x,y,elevation:round(terrain(x,y)),distance:round(metres)});
  }
  const stops=[['Start',0],['Poiană',54],['Culme',86],['Refugiu',159],['Start',240]].map(([label,index])=>({label,index}));
  await pool.query('INSERT INTO adventure_route_examples(code,dataset) VALUES($1,$2) ON CONFLICT DO NOTHING',[code,{points,stops}]);
}
module.exports={code,seedCircuit};
