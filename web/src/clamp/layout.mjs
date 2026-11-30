export function instrumentLayout(){
  const $=id=>document.getElementById(id),root=$('bench');
  const form=$('setup'),left=document.querySelector('.bench>aside:first-child'),right=form.parentElement;
  const groups=[['Material',['material']],['Boundaries',['padSet','grid','source','hot','flux','baseType','base','baseH','ambient','hAir','corrected']],['Slit and solver',['tight','bolt','contact','transient']]];
  for(const [title,ids] of groups){
    const details=document.createElement('details'),summary=document.createElement('summary');
    details.className='inspector-group';summary.textContent=title;details.append(summary);details.open=title==='Boundaries';
    for(const id of ids)details.append($(id).closest('label'));
    form.insertBefore(details,$('solve'));
  }
  left.id='part-controls';right.id='thermal-controls';
  const mobile=matchMedia('(max-width:767px)'),tablet=matchMedia('(min-width:768px) and (max-width:1279px)');
  const bar=document.createElement('nav');bar.className='panel-nav';bar.setAttribute('aria-label','Inspection panels');
  const parts=document.createElement('button'),thermal=document.createElement('button'),evidence=document.createElement('button');
  for(const [b,t] of [[parts,'Parts'],[thermal,'Thermal settings'],[evidence,'Evidence']]){b.type='button';b.textContent=t;bar.append(b)}
  document.querySelector('.viewport').after(bar);
  parts.setAttribute('aria-controls',left.id);thermal.setAttribute('aria-controls',right.id);
  let selected='Parts',drawer=false;
  function size(){
    const small=mobile.matches,mid=tablet.matches;
    left.hidden=small && selected!=='Parts';right.hidden=small?selected!=='Thermal settings':mid&&!drawer;
    parts.setAttribute('aria-expanded',String(!left.hidden));thermal.setAttribute('aria-expanded',String(!right.hidden));bar.hidden=!small&&!mid;
    parts.hidden=mid;root.classList.toggle('drawer-open',mid&&drawer);
  }
  parts.onclick=()=>{selected='Parts';size()};
  thermal.onclick=()=>{selected='Thermal settings';drawer=!drawer;size();if(tablet.matches&&drawer)form.querySelector('summary').focus()};
  evidence.onclick=()=>{drawer=false;size();$('evidence-start').scrollIntoView()};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&tablet.matches&&drawer){drawer=false;size();thermal.focus()}});
  mobile.addEventListener('change',size);tablet.addEventListener('change',size);size();
  const report=document.querySelector('.report');report.id='evidence-start';
  // Links retain useful native scrolling, keyboard navigation and printable evidence.
  const index=document.createElement('nav');index.className='evidence-nav';index.setAttribute('aria-label','Study evidence');
  const targets=[['Geometry',$('fidelity').parentElement],['Heat balance',$('results').parentElement],['Mesh and slit',$('studies')],['Surrogate',$('surrogate')],['Limits',root.querySelector('details:has(table)')],['Exports',root.querySelector('.exports')]];
  targets.forEach(([text,node],i)=>{if(!node.id)node.id='study-panel-'+i;const a=document.createElement('a');a.href='#'+node.id;a.textContent=text;if(node.tagName==='DETAILS')a.onclick=()=>{node.open=true};index.append(a)});
  report.before(index);
}
