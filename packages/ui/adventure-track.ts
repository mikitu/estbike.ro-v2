export function drawAdventureTrack(element: HTMLCanvasElement, segments: number[][][], colour: string) {
  const context = element.getContext("2d");
  if (!context || !segments.length) return;
    let west=180,east=-180,south=90,north=-90;
    for (const segment of segments) for (const [lon,lat] of segment) {
      west=Math.min(west,lon); east=Math.max(east,lon); south=Math.min(south,lat); north=Math.max(north,lat);
    }
    const latitudeScale = Math.max(0.01,Math.cos((north+south)*Math.PI/360));
    const draw = () => {
      const {width,height} = element.getBoundingClientRect();
      const resolution = window.devicePixelRatio || 1;
      element.width=Math.round(width*resolution);
      element.height=Math.round(height*resolution);
      context.scale(resolution,resolution);
      const scale = Math.min((width-40)/Math.max((east-west)*latitudeScale,0.0001),(height-40)/Math.max(north-south,0.0001));
      const point = ([lon,lat]:number[]) => [width/2+(lon-(west+east)/2)*scale*latitudeScale,height/2-(lat-(south+north)/2)*scale];
      context.strokeStyle="rgba(150,160,165,.24)";
      for (let x=20;x<width;x+=32) { context.beginPath(); context.moveTo(x,0); context.lineTo(x,height); context.stroke(); }
      for (let y=20;y<height;y+=32) { context.beginPath(); context.moveTo(0,y); context.lineTo(width,y); context.stroke(); }
      context.strokeStyle=colour;
      context.fillStyle=colour;
      context.lineWidth=3;
      context.lineJoin="round";
      context.lineCap="round";
      for (const segment of segments) {
        context.beginPath();
        segment.forEach((coordinate,index) => {
          const [x,y]=point(coordinate);
          if (index) context.lineTo(x,y); else context.moveTo(x,y);
        });
        context.stroke();
      }
      for (const location of [segments[0]?.[0],segments.at(-1)?.at(-1)]) {
        if (!location) continue;
        const [x,y]=point(location);
        context.beginPath(); context.arc(x,y,4,0,Math.PI*2); context.fill();
      }
    };
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    draw();
    return () => observer.disconnect();
}
