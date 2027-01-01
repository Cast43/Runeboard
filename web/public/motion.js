// The server supplies the path of each unit so both players see the same movement.
export function movementPath(events){
 if(!events.length)return [];
 const path=[events[0].from];
 for(const event of events){
  const last=path[path.length-1];
  if(last.x!==event.from.x||last.y!==event.from.y)path.push(event.from);
  path.push(event.to);
  if(event.kind==='attack'&&event.end&&event.end.x===event.from.x&&event.end.y===event.from.y)
   path.push(event.from);
 }
 return path;
}

let gameKey=null,seen=0;
const flights=new Map();
function cancelFlight(flight){
 if(flight.animation)flight.animation.cancel();
 flight.ghost?.remove();
 if(flight.target)flight.target.style.visibility='';
}
function center(board,point){
 const tile=board.querySelector(`[data-x="${point.x}"][data-y="${point.y}"]`);
 if(tile){const r=tile.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}}
 // Base attacks travel one square beyond the board.
 const x=Math.max(0,point.x),y=Math.max(0,Math.min(4,point.y));
 const a=center(board,{x,y});
 const neighbor=board.querySelector(`[data-x="${x}"][data-y="${y===4?3:y+1}"]`);
 const here=board.querySelector(`[data-x="${x}"][data-y="${y}"]`).getBoundingClientRect();
 const other=neighbor.getBoundingClientRect();
 const step=(other.top+other.height/2-a.y)/(y===4?-1:1);
 const horizontal=board.querySelector(`[data-x="${x===3?2:x+1}"][data-y="${y}"]`).getBoundingClientRect();
 const dx=(horizontal.left+horizontal.width/2-a.x)/(x===3?-1:1);
 return {x:a.x+(point.x-x)*dx,y:a.y+(point.y-y)*step};
}
export function animateMovements(board,game,key,makeGhost){
 const seq=game.motionSeq||0;
 if(key!==gameKey){
  for(const f of flights.values())cancelFlight(f);
  flights.clear();gameKey=key;seen=seq;
 }
 const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const now=performance.now();
 for(const [id,f] of flights){
  cancelFlight(f);
  if(reduced||now-f.started>=f.duration)flights.delete(id);
 }
 if(!reduced){
  const groups=new Map();
  for(const event of game.motions||[]){
   if(event.seq<=seen)continue;
   if(!groups.has(event.id))groups.set(event.id,[]);
   groups.get(event.id).push(event);
  }
  for(const [id,events] of groups){
   const old=flights.get(id);
   const list=old?[...old.events,...events]:events;
   const path=movementPath(list);
   flights.set(id,{events:list,started:now,duration:Math.min(1800,Math.max(420,(path.length-1)*420))});
  }
 }
 seen=seq;
 if(reduced)return;
 const bounds=board.getBoundingClientRect();
 for(const [id,f] of flights){
  const path=movementPath(f.events);
  if(path.length<2||!board.clientWidth){flights.delete(id);continue}
  const ghost=makeGhost(f.events[0]);
  if(!ghost||typeof ghost.animate!=='function'){flights.delete(id);continue}
  const first=center(board,path[0]);
  const tile=board.querySelector('[data-x][data-y]').getBoundingClientRect();
  const size=Math.min(tile.width*.72,tile.height*.80,68);
  ghost.classList.add('movement-ghost');
  ghost.setAttribute('aria-hidden','true');
  Object.assign(ghost.style,{width:size+'px',height:size+'px',
   left:(first.x-bounds.left-board.clientLeft-size/2)+'px',
   top:(first.y-bounds.top-board.clientTop-size/2)+'px'});
  board.appendChild(ghost);
  const target=board.querySelector(`[data-unit="${id}"]`);
  if(target)target.style.visibility='hidden';
  const frames=path.map(p=>{
   const c=center(board,p);
   return {transform:`translate(${c.x-first.x}px,${c.y-first.y}px)`};
  });
  const animation=ghost.animate(frames,{duration:f.duration,easing:'cubic-bezier(.25,.65,.3,1)',fill:'both'});
  animation.currentTime=Math.max(0,now-f.started);
  Object.assign(f,{animation,ghost,target});
  animation.finished.then(()=>{
   if(f.animation!==animation||flights.get(id)!==f)return;
   cancelFlight(f);flights.delete(id);
  }).catch(()=>{});
 }
}
