import { randomInt } from 'node:crypto';
export const MAP_WIDTH=4;
export const MAP_HEIGHT=5;
export const factions = {
  iron: {name:'Legião de Ferro', color:'#d9a85f', cards:[
    {id:'guard',name:'Guardião Rúnico',cost:2,atk:2,hp:4,art:'guard',desc:'Uma muralha de aço e runas.'},
    {id:'knight',name:'Cavaleiro Solar',cost:3,atk:4,hp:3,art:'knight',desc:'Avança com força pelo campo.'},
    {id:'archer',name:'Arqueira Real',cost:2,atk:3,hp:2,art:'archer',desc:'Ataque poderoso e frágil.'},
    {id:'golem',name:'Colosso de Pedra',cost:5,atk:4,hp:7,art:'golem',desc:'Resiste a ataques prolongados.'},
    {id:'lancer',name:'Sentinela',cost:1,atk:1,hp:3,art:'guard',desc:'Uma defesa econômica.'},
    {id:'rider',name:'Vanguarda',cost:4,atk:5,hp:3,art:'knight',desc:'Ofensiva de alto impacto.'}
  ]},
  wild:{name:'Clã do Bosque',color:'#8fc49b',cards:[
    {id:'warden',name:'Vigia Verde',cost:2,atk:2,hp:4,art:'guard',desc:'Defensor das raízes.'},
    {id:'stag',name:'Cavaleiro Cervino',cost:3,atk:4,hp:3,art:'knight',desc:'Investida da floresta.'},
    {id:'hunter',name:'Caçadora',cost:2,atk:3,hp:2,art:'archer',desc:'Precisão implacável.'},
    {id:'treant',name:'Ancião de Carvalho',cost:5,atk:4,hp:7,art:'golem',desc:'Uma fortaleza viva.'},
    {id:'sprout',name:'Broto Guardião',cost:1,atk:1,hp:3,art:'guard',desc:'Defesa das matas.'},
    {id:'swift',name:'Patrulheiro',cost:4,atk:5,hp:3,art:'knight',desc:'Ataque veloz.'}
  ]},
  frost:{name:'Ordem Glacial',color:'#83bde0',cards:[
    {id:'iceguard',name:'Guarda de Gelo',cost:2,atk:2,hp:4,art:'guard',desc:'Armadura congelada.'},
    {id:'frostknight',name:'Cavaleiro Boreal',cost:3,atk:4,hp:3,art:'knight',desc:'Investida polar.'},
    {id:'seer',name:'Atiradora Ártica',cost:2,atk:3,hp:2,art:'archer',desc:'Precisão glacial.'},
    {id:'titan',name:'Titã Glacial',cost:5,atk:4,hp:7,art:'golem',desc:'Resistência ancestral.'},
    {id:'watch',name:'Vigia do Gelo',cost:1,atk:1,hp:3,art:'guard',desc:'Defesa econômica.'},
    {id:'icev',name:'Vanguarda Boreal',cost:4,atk:5,hp:3,art:'knight',desc:'Ofensiva glacial.'}
  ]}
};
// Each faction owns its cards. Decks contain distinct cards from one faction.
factions.iron.cards.push(
 {id:'forge',name:'Ferreiro de Guerra',cost:3,atk:3,hp:4,art:'guard',desc:'Uma armadura reforçada da Legião.'},
 {id:'scout',name:'Batedor de Aço',cost:2,atk:3,hp:1,art:'archer',desc:'Uma unidade leve de ataque.'},
 {id:'bulwark',name:'Bastião Imperial',cost:4,atk:2,hp:7,art:'golem',desc:'Segura a linha de frente.'},
 {id:'marshal',name:'Marechal Rúnico',cost:6,atk:6,hp:5,art:'knight',desc:'A força de comando da Legião.'},
 {id:'militia',name:'Milícia de Ferro',cost:1,atk:2,hp:1,art:'guard',desc:'Soldados de mobilização rápida.'},
 {id:'ballista',name:'Artilheiro Solar',cost:4,atk:6,hp:2,art:'archer',desc:'Um atacante de alto dano.'}
);
factions.wild.cards.push(
 {id:'bark',name:'Casca Ancestral',cost:4,atk:2,hp:7,art:'golem',desc:'Uma defesa de madeira antiga.'},
 {id:'fox',name:'Raposa Errante',cost:1,atk:2,hp:1,art:'knight',desc:'Uma investida veloz.'},
 {id:'thorn',name:'Arqueiro dos Espinhos',cost:4,atk:6,hp:2,art:'archer',desc:'Espinhos afiados atingem o inimigo.'},
 {id:'druid',name:'Druida da Copa',cost:6,atk:6,hp:5,art:'guard',desc:'Um poderoso guardião da floresta.'},
 {id:'moth',name:'Caçador Crepuscular',cost:2,atk:3,hp:1,art:'archer',desc:'Um ataque rápido nas sombras.'},
 {id:'root',name:'Raiz de Ferro',cost:3,atk:3,hp:4,art:'golem',desc:'Raízes resistentes sustentam a frente.'}
);
factions.frost.cards.push(
 {id:'rime',name:'Bastião de Geada',cost:4,atk:2,hp:7,art:'golem',desc:'Uma defesa esculpida no gelo.'},
 {id:'shard',name:'Lâmina de Cristal',cost:1,atk:2,hp:1,art:'knight',desc:'Uma unidade ligeira de cristal.'},
 {id:'hail',name:'Arqueiro da Saraiva',cost:4,atk:6,hp:2,art:'archer',desc:'Dispara estilhaços de gelo.'},
 {id:'queen',name:'Sentinela Boreal',cost:6,atk:6,hp:5,art:'guard',desc:'Uma sentinela de grande poder.'},
 {id:'mist',name:'Patrulha da Névoa',cost:2,atk:3,hp:1,art:'archer',desc:'Ataca sob a cobertura da névoa.'},
 {id:'crag',name:'Guardião da Geleira',cost:3,atk:3,hp:4,art:'golem',desc:'Resiste ao avanço adversário.'}
);
export const neutralCards=[
 {id:'mercenary',name:'Mercenário',cost:2,atk:2,hp:3,art:'knight',desc:'Uma unidade que aceita qualquer comando.'},
 {id:'nomad',name:'Sentinela Errante',cost:1,atk:1,hp:2,art:'guard',desc:'Uma guarda disponível a todas as facções.'},
 {id:'colossus',name:'Titã Errante',cost:5,atk:4,hp:6,art:'golem',desc:'Uma unidade pesada independente.'},
 {id:'spark',name:'Faísca Arcana',cost:2,type:'spell',damage:2,art:'spell',desc:'Causa 2 de dano a uma unidade inimiga.'},
 {id:'bolt',name:'Raio Arcano',cost:3,type:'spell',damage:3,art:'spell',desc:'Causa 3 de dano a uma unidade inimiga.'},
 {id:'comet',name:'Impacto Astral',cost:5,type:'spell',damage:5,art:'spell',desc:'Causa 5 de dano a uma unidade inimiga.'}
];
neutralCards.push(
 {id:'healer',name:'Curandeiro das Runas',cost:3,atk:2,hp:3,art:'guard',effect:'healAdjacent',desc:'Ao invocar, concede +1 de vida às tropas aliadas adjacentes.'},
 {id:'brood',name:'Chamador de Recrutas',cost:3,atk:2,hp:2,art:'knight',effect:'summon',desc:'Ao invocar, cria um Recruta 1/1 em uma casa adjacente livre.'},
 {id:'nova',name:'Emissário da Nova',cost:4,atk:3,hp:3,art:'spell',effect:'nova',desc:'Ao invocar, causa 1 de dano a todas as tropas ao redor, incluindo aliadas.'},
 {id:'recruit',name:'Recruta',cost:1,atk:1,hp:1,art:'guard',desc:'Uma tropa leve de apoio.'}
);
export const cardCatalog={...factions,neutral:{name:'Neutras',color:'#c2b4d9',cards:neutralCards}};
export function validateDeck(faction,ids){
 if(!Object.hasOwn(factions,faction)||!Array.isArray(ids)||ids.length<6||ids.length>12||
  new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||![...factions[faction].cards,...neutralCards].some(c=>c.id===id)))
  throw Error('Escolha de 6 a 12 cartas diferentes da facção ou neutras.');
 return [...ids];
}
export function starterDeck(faction){
 if(!Object.hasOwn(factions,faction))throw Error('Facção inválida.');
 return {id:'starter:'+faction,name:'Inicial · '+factions[faction].name,faction,cards:factions[faction].cards.map(c=>c.id)};
}
const shuffle = a => {for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
function player(faction,selected){
 if(selected){
  const cards=validateDeck(faction,selected),deck=shuffle([...cards]);
  return {faction,hp:20,mana:0,turns:0,deck,hand:[],custom:true,handLimit:Math.min(4,cards.length)};
 }
 const deck=shuffle([...factions[faction].cards,...factions[faction].cards].map(c=>c.id));const hand=factions[faction].cards.slice(0,4).map(c=>c.id);
 for(const id of hand)deck.splice(deck.indexOf(id),1);return {faction,hp:20,mana:0,turns:0,deck,hand};
}
function draw(p){
 if(!p.deck.length){
  if(p.custom)return;
  else p.deck=shuffle([...factions[p.faction].cards,...factions[p.faction].cards].map(c=>c.id));
 }
 if(p.deck.length)p.hand.push(p.deck.pop());
}
export function cardFor(p,id){return factions[p.faction].cards.find(c=>c.id===id)||neutralCards.find(c=>c.id===id)}
function log(g,message,kind='info'){g.log.unshift({message,kind});g.log=g.log.slice(0,30)}
function begin(g){
 const p=g.players[g.turn];p.turns++;p.mana=Math.min(9,2+p.turns);
 while(p.hand.length<(p.handLimit||4)){const before=p.hand.length;draw(p);if(p.hand.length===before)break;}
 log(g,`Turno de ${g.turn===0?'Azul':'Vermelho'} · ${p.mana} de runas`,'turn');
 advanceUnits(g,g.turn);
}
export function createGame(f1='iron',f2='wild',decks=null){const g={players:[player(f1,decks?.[0]),player(f2,decks?.[1])],board:[],turn:0,round:1,winner:null,log:[],nextId:1,motionSeq:0,motions:[]};if(!decks)for(const side of [0,1]){for(const [x,idx] of [[1,0],[3,1]]){const c=factions[g.players[side].faction].cards[idx];g.board.push({id:g.nextId++,card:c.id,side,x,y:side===0?1:3,hp:c.hp,atk:c.atk})}}log(g,decks?'Campo preparado.':'Exércitos posicionados no campo.','info');begin(g);return g}
export function legalCells(g,side){const own=g.board.filter(u=>u.side===side);const frontier=own.length?(side===0?Math.max(...own.map(u=>u.y)):Math.min(...own.map(u=>u.y))):(side===0?0:MAP_HEIGHT-1);const limit=side===0?Math.min(frontier,MAP_HEIGHT-2):Math.max(frontier,1);const cells=[];for(let y=0;y<MAP_HEIGHT;y++)for(let x=0;x<MAP_WIDTH;x++)if((side===0?y<=limit:y>=limit)&&!g.board.some(u=>u.x===x&&u.y===y))cells.push({x,y});return cells}
export function spellTargets(g,side){
 return g.board.filter(u=>u.side!==side).map(u=>({x:u.x,y:u.y}));
}
export function play(g,side,index,x,y){
 if(g.winner!==null||g.turn!==side)throw Error('Aguarde seu turno.');
 const p=g.players[side];
 if(!Number.isInteger(index)||index<0||index>=p.hand.length)throw Error('Carta inválida.');
 const c=cardFor(p,p.hand[index]);
 if(!c)throw Error('Carta inválida.');
 if(p.mana<c.cost)throw Error('Runas insuficientes.');
 const cells=c.type==='spell'?spellTargets(g,side):legalCells(g,side);
 if(!Number.isInteger(x)||!Number.isInteger(y)||!cells.some(v=>v.x===x&&v.y===y))throw Error('Casa inválida.');
 p.mana-=c.cost;p.hand.splice(index,1);
 // The bottom of the deck is drawn last.
 if(p.custom)p.deck.unshift(c.id);
 draw(p);
 if(c.type==='spell'){
  const target=g.board.find(u=>u.x===x&&u.y===y&&u.side!==side);
  target.hp-=c.damage;
  if(target.hp<=0){death(g,target,{x:target.x,y:target.y});g.board=g.board.filter(u=>u!==target);}
  log(g,c.name+' causou '+c.damage+' de dano à unidade inimiga.','damage');
 }else{
  const unit={id:g.nextId++,card:c.id,side,x,y,hp:c.hp,atk:c.atk};
  g.board.push(unit);
  log(g,(side===0?'Azul':'Vermelho')+' invocou '+c.name,'play');
  applyDeployEffect(g,unit,c);
  // Resolve one adjacent enemy on placement. Prefer forward, then left, right, rear.
  const dir=side===0?1:-1;
  const adjacent=[[x,y+dir],[x-1,y],[x+1,y],[x,y-dir]]
   .map(([cx,cy])=>g.board.find(v=>v.side!==side&&v.x===cx&&v.y===cy)).find(Boolean);
  if(adjacent)resolveCombat(g,unit,adjacent);
  else advanceUnits(g,side,unit.id);
 }
}
function applyDeployEffect(g,u,c){
 if(!c.effect)return;
 const neighbors=g.board.filter(v=>v!==u&&Math.max(Math.abs(v.x-u.x),Math.abs(v.y-u.y))===1);
 if(c.effect==='healAdjacent'){
  for(const v of neighbors.filter(v=>v.side===u.side)){
   const max=cardFor(g.players[v.side],v.card)?.hp??v.hp;
   v.maxHp=(v.maxHp??max)+1;v.hp++;
  }
 }else if(c.effect==='nova'){
  for(const v of neighbors){
   v.hp--;
   if(v.hp<=0){death(g,v,{x:v.x,y:v.y});g.board=g.board.filter(w=>w!==v)}
  }
 }else if(c.effect==='summon'){
  const dir=u.side===0?1:-1;
  const spot=[[u.x,u.y+dir],[u.x-1,u.y],[u.x+1,u.y],[u.x,u.y-dir]]
   .find(([x,y])=>x>=0&&x<MAP_WIDTH&&y>=0&&y<MAP_HEIGHT&&!g.board.some(v=>v.x===x&&v.y===y));
  if(spot)g.board.push({id:g.nextId++,card:'recruit',side:u.side,x:spot[0],y:spot[1],hp:1,atk:1});
 }
 log(g,c.name+' ativou seu efeito de invocação.','play');
}
function motion(g,u,from,to,kind,end){
 g.motionSeq=(g.motionSeq||0)+1;g.motions??=[];
 g.motions.push({seq:g.motionSeq,id:u.id,card:u.card,side:u.side,atk:u.atk,hp:u.hp,maxHp:u.maxHp,from,to,kind,end});
 if(g.motions.length>100)g.motions.shift();
}
function death(g,u,position,delay=0){
 motion(g,{...u,hp:0},position,position,'death',null);
 g.motions[g.motions.length-1].delay=delay;
}
function resolveCombat(g,u,target){
 const from={x:u.x,y:u.y},to={x:target.x,y:target.y},oldHp=u.hp;
 target.hp-=u.atk;u.hp-=target.atk;log(g,'Confronto entre unidades','damage');
 if(target.hp<=0){
  g.board=g.board.filter(v=>v!==target);
  if(u.hp>0){u.x=to.x;u.y=to.y}
 }
 if(u.hp<=0)g.board=g.board.filter(v=>v!==u);
 motion(g,{...u,hp:oldHp},from,to,'attack',u.hp>0?{x:u.x,y:u.y}:null);
 if(target.hp<=0)death(g,target,to,280);
 if(u.hp<=0)death(g,u,to);
}
// Advance furthest units first, once per trigger. A placement advances only the new unit.
function advanceUnits(g,side,onlyId=null){
 const enemy=1-side,dir=side===0?1:-1;
 const order=g.board.filter(u=>u.side===side&&(onlyId===null||u.id===onlyId))
  .sort((a,b)=>dir*(b.y-a.y)||a.x-b.x);
 for(const u of order){
  if(g.winner!==null||!g.board.includes(u))continue;
  const ny=u.y+dir;
  const from={x:u.x,y:u.y},to={x:u.x,y:ny};
  if(ny<0||ny>=MAP_HEIGHT){
   motion(g,u,from,to,'base',null);
   g.players[enemy].hp=Math.max(0,g.players[enemy].hp-u.atk);
   g.board=g.board.filter(v=>v!==u);
   log(g,`Base ${enemy===0?'Azul':'Vermelha'} sofreu ${u.atk} de dano`,'damage');
   if(g.players[enemy].hp===0){g.winner=side;log(g,'Partida encerrada','damage');return}
   continue;
  }
  const target=g.board.find(v=>v.x===u.x&&v.y===ny);
  if(!target){motion(g,u,from,to,'move',to);u.y=ny;continue}
  if(target.side===side)continue;
  resolveCombat(g,u,target);
 }
}
export function endTurn(g,side){
 if(g.winner!==null||g.turn!==side)throw Error('Aguarde seu turno.');
 g.turn=1-side;if(g.turn===0)g.round++;
 begin(g);
}
export function botMove(g){
 if(g.winner!==null||g.turn!==1)return;
 const p=g.players[1];
 for(let n=0;n<4;n++){
  const targets=spellTargets(g,1),cells=legalCells(g,1);
  const idx=p.hand.findIndex(id=>{
   const c=cardFor(p,id);
   return c&&c.cost<=p.mana&&(c.type==='spell'?targets.length:cells.length);
  });
  if(idx<0)break;
  const c=cardFor(p,p.hand[idx]),choices=c.type==='spell'?targets:cells;
  choices.sort((a,b)=>a.y-b.y||Math.abs(a.x-(MAP_WIDTH-1)/2)-Math.abs(b.x-(MAP_WIDTH-1)/2));
  play(g,1,idx,choices[0].x,choices[0].y);
  if(g.winner!==null)return;
 }
 endTurn(g,1);
}
export function view(g,side){return {width:MAP_WIDTH,height:MAP_HEIGHT,side,turn:g.turn,round:g.round,winner:g.winner,board:g.board,log:g.log,motionSeq:g.motionSeq||0,motions:g.motions||[],targets:g.turn===side&&g.winner===null?spellTargets(g,side):[],legal:g.turn===side&&g.winner===null?legalCells(g,side):[],players:g.players.map((p,i)=>({faction:p.faction,hp:p.hp,mana:p.mana,runes:p.mana,maxRunes:p.turns?Math.min(9,2+p.turns):0,turns:p.turns,deckCount:p.deck.length,handCount:p.hand.length,...(i===side?{hand:p.hand.map(id=>cardFor(p,id))}:{})}))}}
