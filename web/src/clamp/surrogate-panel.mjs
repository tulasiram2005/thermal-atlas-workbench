import {predict} from './surrogate.mjs';

export async function mountSurrogate(host,confirm,eligible){
  const model=await (await fetch('/data/surrogate.json')).json();
  const labels=['Conductivity (W/mK)','Air film (W/m²K)','Pad conductance (W/m²K)','Slit conductance (W/m²K)'];
  host.innerHTML='<h2>Conductance explorer</h2><p>Approximate surrogate · nominal clamp, 2.5 mm pitch, two cooled feet, 12,000 W/m² bore flux. Reference temperatures and material properties are fixed for this experiment.</p>';
  const inputs=labels.map((label,i)=>{
    const wrap=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');
    wrap.textContent=label+' ';input.type='range';input.min=model.ranges[i][0];input.max=model.ranges[i][1];input.step='any';input.value=[167,12,1800,2500][i];wrap.append(out,input);host.append(wrap);return {input,out};
  });
  const summary=document.createElement('p'),button=document.createElement('button'),check=document.createElement('p');
  button.textContent='Confirm with solver';check.setAttribute('aria-live','polite');host.append(summary,button,check);
  const values=()=>inputs.map(v=>+v.input.value);
  let generation=0;
  const draw=()=>{
    generation++;const enabled=eligible();button.disabled=!enabled;
    inputs.forEach(({input,out})=>{out.textContent=Number(input.value).toFixed(1);input.disabled=!enabled});
    check.textContent='';
    if(!enabled){summary.textContent='Restore nominal geometry and the final build stage to use the trained model.';return}
    const y=predict(model,values());
    summary.textContent='Predicted mean '+y[0].toFixed(2)+' °C · pad heat '+y[1].toFixed(2)+' W · air '+y[2].toFixed(2)+' W · pad share '+(100*y[3]).toFixed(1)+'%. Held-out 95th percentile absolute pad-heat error '+model.metrics[1].p95.toFixed(2)+' W (60 cases).';
  };
  inputs.forEach(({input})=>input.oninput=draw);
  button.onclick=async()=>{
    const id=++generation,x=values(),y=predict(model,x);button.disabled=true;check.textContent='Solving the reference case…';
    try{
      const r=await confirm(x);
      if(id===generation)check.textContent='Full solve: '+r.mean.toFixed(2)+' °C, '+r.baseW.toFixed(2)+' W to pads. Prediction minus solve: '+(y[1]-r.baseW).toFixed(2)+' W.';
    }catch(e){if(id===generation)check.textContent=e.message}
    finally{button.disabled=!eligible()}
  };
  const points=await (await fetch('/data/parity.json')).json();
  const heats=points.flatMap(p=>[p.actual[1],p.predicted[1]]),lo=Math.floor(Math.min(...heats)),hi=Math.ceil(Math.max(...heats));
  const scale=x=>38+160*(x-lo)/(hi-lo);
  const parity=document.createElement('details'),r=model.metrics[1];
  parity.innerHTML='<summary>Held-out parity · pad heat</summary><svg role="img" aria-label="Predicted versus solved pad heat (watts)" viewBox="0 0 240 220" width="240"><path d="M38 182L198 22" stroke="#8c9099"/>'+points.map(p=>'<circle r="2" fill="#c9a15b" cx="'+scale(p.actual[1])+'" cy="'+(220-scale(p.predicted[1]))+'"/>').join('')+'<g fill="currentColor" font-size="10"><text x="2" y="15">Prediction (W)</text><text x="35" y="197">'+lo+'</text><text x="190" y="197">'+hi+'</text><text x="80" y="214">Full solve (W)</text></g></svg><p>R² '+r.r2.toFixed(4)+' · mean absolute error '+r.mae.toFixed(3)+' W · maximum '+r.max.toFixed(3)+' W.</p>';
  host.append(parity);draw();return draw;
}
