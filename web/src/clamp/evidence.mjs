// The whiskers span the three observed origins; they do not estimate a confidence interval.
export async function renderEvidence(container){
  const [mesh,annulus,slit]=await Promise.all(['mesh_study','annulus','slit_sweep'].map(async name=>{
    const response=await fetch('/data/'+name+'.json');
    if(!response.ok)throw Error('Study data unavailable');
    return response.json();
  }));
  const pitches=[...new Set(mesh.map(row=>row.pitchMm))].sort((a,b)=>a-b);
  const groups=pitches.map(x=>{
    const rows=mesh.filter(row=>row.pitchMm===x),values=rows.map(row=>row.padW);
    return {x,low:Math.min(...values),high:Math.max(...values),mean:values.reduce((a,b)=>a+b)/values.length};
  });
  const studyValues=mesh.filter(row=>[1,1.5,2,2.08].includes(row.pitchMm)).map(row=>row.padW);
  const spread=100*(Math.max(...studyValues)-Math.min(...studyValues))/(studyValues.reduce((a,b)=>a+b)/studyValues.length);
  const improved=annulus.rows.filter(row=>Math.abs(row.corrected.errorPct)<Math.abs(row.raw.errorPct)).length;
  const figure=(title,caption,svg)=>'<figure><figcaption>'+title+'</figcaption>'+svg+'<p>'+caption+'</p></figure>';
  function chart(series,xLabel,yLabel){
    const all=series.flatMap(s=>s.points),xs=all.map(p=>p.x),ys=all.flatMap(p=>[p.low??p.mean,p.high??p.mean]);
    const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.floor(Math.min(...ys)),ymax=Math.ceil(Math.max(...ys));
    const X=x=>54+310*(x-xmin)/(xmax-xmin),Y=y=>134-112*(y-ymin)/(ymax-ymin||1);
    let marks='';
    for(let i=0;i<4;i++){
      const y=ymin+(ymax-ymin)*i/3;
      marks+='<path d="M54 '+Y(y)+'h310" stroke="#40444b"/><text x="49" y="'+(Y(y)+4)+'" text-anchor="end">'+y.toFixed(1)+'</text>';
    }
    for(const s of series){
      marks+='<polyline fill="none" stroke="'+s.color+'" points="'+s.points.map(p=>X(p.x)+','+Y(p.mean)).join(' ')+'"/>';
      for(const p of s.points){
        if(p.low!==undefined)marks+='<path stroke="'+s.color+'" d="M'+X(p.x)+' '+Y(p.low)+'V'+Y(p.high)+'m-3 0h6 M'+(X(p.x)-3)+' '+Y(p.low)+'h6"/>';
        marks+='<circle cx="'+X(p.x)+'" cy="'+Y(p.mean)+'" r="2.6" fill="'+s.color+'"/>';
      }
    }
    return '<svg role="img" aria-label="'+yLabel+' versus '+xLabel+'" viewBox="0 0 386 176"><g fill="currentColor" font-size="11">'+marks+'<text x="8" y="13">'+yLabel+'</text><text x="53" y="150">'+xmin+'</text><text x="364" y="150" text-anchor="end">'+xmax+'</text><text x="210" y="169" text-anchor="middle">'+xLabel+'</text></g></svg>';
  }
  const brass='#c9a15b',cyan='#5fd3e0',first=slit[0],last=slit.at(-1);
  container.innerHTML=figure('Mesh sensitivity',spread.toFixed(1)+'% pad-heat spread across the selected fine pitches and origins (range / mean). Target ≤5%.',chart([{points:groups,color:brass}],'Cell pitch (mm)','Pad heat (W)'))+
    figure('Cylinder verification','Brass: corrected. Cyan: original. Area correction reduced absolute error at '+improved+' of '+annulus.rows.length+' pitches.',chart(['corrected','raw'].map((k,i)=>({points:annulus.rows.map(r=>({x:r.pitchMm,mean:r[k].errorPct})),color:i?cyan:brass})),'Cell pitch (mm)','Heat-rate error (%)'))+
    figure('Split cooling','Across opposing slit cells the mean absolute temperature difference falls from '+first.meanSlitDeltaK.toFixed(2)+' to '+last.meanSlitDeltaK.toFixed(2)+' K. Nominal flux and two cooled feet.',chart([{points:slit.map(r=>({x:r.conductance,mean:r.meanSlitDeltaK})),color:brass}],'Contact conductance (W/m²K)','Slit temperature difference (K)'));
}
