import {art} from './art.js';
import {animateMovements} from './motion.js';
import {API_BASE,REMOTE_REQUIRED} from './config.js';
const $=id=>document.getElementById(id);
const memory=new Map();
const storage={
 get(k){try{return sessionStorage.getItem(k)||memory.get(k)||null}catch{return memory.get(k)||null}},
 set(k,v){memory.set(k,v);try{sessionStorage.setItem(k,v)}catch{}},
 remove(k){memory.delete(k);try{sessionStorage.removeItem(k)}catch{}}
};
let accountToken=null,rankProfile=null,searching=false,rankPollBusy=false,registering=false;
const accountStorage={
 get(){try{return localStorage.getItem('runeboard-account-token')}catch{return null}},
 set(t){accountToken=t;try{localStorage.setItem('runeboard-account-token',t)}catch{}},
 clear(){accountToken=null;try{localStorage.removeItem('runeboard-account-token')}catch{}}
};
function updateAccount(){if(!rankProfile)return;$('accountname').textContent=rankProfile.name;$('accountelo').textContent=rankProfile.elo+' Elo · '+rankProfile.division}
function authScreen(){
 document.querySelector('.shell').hidden=true;$('authscreen').hidden=false;
 $('modal').hidden=true;$('authpassword').value='';$('autherror').textContent='';
}
function authMode(value){
 registering=value;$('namelabel').hidden=!value;$('authname').required=value;
 $('authtitle').textContent=value?'Criar conta':'Entrar na conta';
 $('authdescription').textContent=value?'Seu nome e Elo ficarão associados à sua conta.':'Entre para jogar e manter seu Elo salvo.';
 $('authsubmit').textContent=value?'Criar conta':'Entrar';
 $('authtoggle').textContent=value?'Já tenho uma conta':'Criar uma conta';
 $('authpassword').autocomplete=value?'new-password':'current-password';$('autherror').textContent='';
}
$('authtoggle').onclick=()=>authMode(!registering);
$('authform').onsubmit=async e=>{
 e.preventDefault();$('authsubmit').disabled=true;$('autherror').textContent='';
 try{
  let legacyToken=null;try{legacyToken=localStorage.getItem('runeboard-rank-token')}catch{}
  const data={email:$('authemail').value,password:$('authpassword').value,...(registering?{name:$('authname').value,legacyToken}:{})};
  const r=await api('auth/'+(registering?'register':'login'),data,null);
  accountStorage.set(r.token);rankProfile=r.profile;
  if(registering)try{localStorage.removeItem('runeboard-rank-token')}catch{}
  $('authpassword').value='';await boot();
 }catch(err){$('autherror').textContent=err.message}
 finally{$('authsubmit').disabled=false}
};
$('logout').onclick=async()=>{
 if(state?.mode==='ranked'&&state.game?.winner===null&&!confirm('Sair da conta conta como derrota na partida ranqueada. Continuar?'))return;
 if(searching)await cancelQueue();
 if(session)await api('leave',{},session.token).catch(()=>{});
 await api('auth/logout',{},null).catch(()=>{});
 accountStorage.clear();rankProfile=null;session=null;state=null;searching=false;storage.remove('runeboard-session');authMode(false);authScreen();
};
let decks=[],selectedDeck="starter:iron",draft=null;
let catalog={},session=null,state=null,selected=-1,page='arena',finger='',busy=false,modalMode='',chosen='iron',toastTimer;
const symbols={iron:'♜',wild:'❧',frost:'❄',asgard:'ϟ'};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(route,data,token=session?.token){const res=await fetch(API_BASE+'/api/'+route,{method:data===undefined?'GET':'POST',headers:{...(data!==undefined?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{}),...(accountToken?{'X-Account-Token':accountToken}:{})},...(data!==undefined?{body:JSON.stringify(data)}:{})});const json=await res.json();if(!res.ok)throw Error(json.error||'Falha na conexão.');return json}
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3000)}
function save(token){session={token};storage.set('runeboard-session',token)}
function accept(s){if(s.ranked?.players&&s.side!==undefined){rankProfile=s.ranked.players[s.side];updateAccount()}state=s;const f=JSON.stringify(s);if(f!==finger){finger=f;render()}}
async function start(mode,extra={}){if(busy)return;
 if(state?.mode==='ranked'&&state.game?.winner===null&&!confirm('Sair da partida ranqueada conta como derrota. Continuar?'))return;busy=true;try{const old=session?.token;const s=await api(mode==='join'?'join':'rooms',mode==='join'?{code:extra.code,deckId:selectedDeck}:{mode,deckId:selectedDeck},null);if(old)api('leave',{},old).catch(()=>{});save(s.token);selected=-1;finger='';accept(s);if(s.waiting)waitingModal();else closeModal();showPage('arena')}catch(e){toast(e.message)}finally{busy=false;if(state?.game) $('end').disabled=state.game.turn!==state.game.side||state.game.winner!==null}}
function factionOf(id){return catalog[id]||catalog.iron}
function lookup(id){for(const [f,v] of Object.entries(catalog)){const c=v.cards.find(c=>c.id===id);if(c)return [c,f]}return [null,'iron']}
function cardHTML(c,f,i,selectable=true){if(catalog.neutral?.cards.some(v=>v.id===c.id))f='neutral';return `<button class="card ${selectable&&selected===i?'selected':''}" data-preview="${esc(c.id)}" ${selectable?'data-card="'+i+'"':''} aria-label="${esc(c.name)}, custo ${c.cost}"><div class="cardart">${art(c.art,f,'card'+i+f)}</div><span class="cost">${c.cost}</span><div class="cardbody"><div class="cardname">${esc(c.name)}</div><div class="stats">${c.type==='spell'?'<span class="atk">✦ '+(c.damage?c.damage+' dano':'Efeito')+'</span>':'<span class="atk">⚔ '+c.atk+' ataque</span><span class="hp">♥ '+c.hp+' vida</span>'}</div><p class="card-desc">${esc(c.desc||'')}</p></div></button>`}
function pawnArt(u,c,f,uid){
 const health=Math.max(0,Math.min(100,100*u.hp/(u.maxHp??c.hp)));
 return '<span class="pawn-art">'+art(c.art,f,uid)+'</span>'+
  '<span class="pawn-healthbar" aria-hidden="true"><i style="width:'+health+'%"></i></span>'+
  '<span class="pawn-status">'+(u.frozen?'❄':'')+(u.poison?'☠'+u.poison:'')+(u.armor?'⬡'+u.armor:'')+(u.frostbite?'↓':'')+'</span>'+
  '<span class="pawn-stats" aria-hidden="true"><b class="pawn-attack">⚔ '+u.atk+'</b><b class="pawn-hp">♥ '+u.hp+'/'+(u.maxHp??c.hp)+'</b></span>';
}
let previewNumber=0;
function previewCard(c,f,{unit=null}={}){
 const dialog=$('cardpreview'),faction=factionOf(f);
 const stats=c.type==='spell'
  ?'<span class="preview-damage">✦ '+(c.damage?c.damage+' de dano':'Efeito')+'</span>'
  :'<span class="preview-attack">⚔ '+(unit?.atk??c.atk)+' de ataque</span><span class="preview-hp">♥ '+(unit?unit.hp+' / '+(unit.maxHp??c.hp):c.hp)+' de vida</span>';
 const detail=c.type==='spell'?c.desc:c.effect?'Efeito de invocação. '+c.desc+' Depois de ativar o efeito, a tropa resolve o combate adjacente ou avança uma casa.':c.type==='spell'?'Escolha uma unidade inimiga no campo para causar o dano indicado.':
  'Avança uma casa ao ser invocada e no início de cada turno do seu dono. Ao ser invocada ao lado de um inimigo, ou ao encontrar um inimigo no caminho, as duas unidades trocam dano. Se a atacante sobreviver e derrotar a inimiga, ocupa a casa dela. Ao alcançar a base inimiga, causa dano igual ao seu ataque.';
 const status=unit?'<p class="preview-status">'+(unit.side===state?.game?.side?'Tropa aliada':'Tropa inimiga')+' · '+(unit.hp===(unit.maxHp??c.hp)?'Vida completa':'Vida atual '+unit.hp+' de '+(unit.maxHp??c.hp))+'</p>':'';
 $('previewcontent').innerHTML='<div class="preview-art">'+art(c.art,f,'preview'+(++previewNumber))+'</div>'+
  '<div class="preview-body"><div class="eyebrow">'+esc(faction.name)+'</div><h2 id="previewtitle">'+esc(c.name)+'</h2>'+
  '<div class="preview-stats"><span class="preview-cost">◆ '+c.cost+' de runas</span>'+stats+'</div>'+
  '<p>'+esc(c.desc||'')+'</p>'+status+
  (unit?'<p>'+esc([unit.frozen?'Congelado · não se move e recebe dano dobrado':'',unit.poison?'Veneno · '+unit.poison+' turnos restantes':'',unit.armor?'Armadura · '+unit.armor:'',unit.frostbite?'Ataque reduzido':''].filter(Boolean).join(' | '))+'</p>':'')+'<div class="preview-rules"><strong>Como funciona</strong><p>'+detail+'</p></div></div>';
 dialog.showModal();
}
$('previewclose').onclick=()=>$('cardpreview').close();
$('cardpreview').addEventListener('click',e=>{if(e.target===$('cardpreview'))$('cardpreview').close()});
document.addEventListener('click',e=>{
 const card=e.target.closest('.card[data-preview]');if(!card)return;
 e.preventDefault();e.stopPropagation();
 const [c,f]=lookup(card.dataset.preview);if(!c)return;
 if(card.hasAttribute('data-card')){selectHand(Number(card.dataset.card));return}
 previewCard(c,f);
},true);
function render(){if(state?.waiting){$('status').innerHTML='<div class="statusline"><i></i> Aguardando jogador</div>';return}const g=state?.game;if(!g)return;const me=g.side,own=g.players[me],opp=g.players[1-me],myTurn=g.turn===me&&g.winner===null;
 $('round').textContent='Rodada '+g.round;
 const bar=(p,mine)=>`<div class="side-name"><span class="sigil ${mine?'mine':''}">${symbols[p.faction]}</span><span>${mine?'Seu exército':'Oponente'} · ${esc(factionOf(p.faction).name)}</span></div><span class="health">♥ ${p.hp} / 20</span>`;
 $('enemybar').innerHTML=bar(opp,false);$('playerbar').innerHTML=bar(own,true);
 $('status').innerHTML=`<div class="statusline"><i></i> ${g.winner!==null?(g.winner===me?'Vitória':'Derrota'):myTurn?'Seu turno':'Turno do oponente'}</div><p class="muted">${state.mode==='practice'?'Treino contra IA':state.mode==='ranked'?'Ranqueada · '+(state.ranked?.players[me]?.elo??'')+' Elo':'Multiplayer · '+state.code}</p>`;
 $('faction').innerHTML=`<div class="faction-name" style="color:${factionOf(own.faction).color}"><span class="faction-icon">${symbols[own.faction]}</span>${esc(factionOf(own.faction).name)}</div>`;
 const current=own.runes??own.mana,maximum=own.maxRunes??Math.min(8,2+own.turns+g.side);
 $('mana').innerHTML='<span class="rune-count">Runas <b>'+current+' / '+maximum+'</b></span><span class="rune-slots" aria-hidden="true">'+Array.from({length:8},(_,i)=>'<i class="rune-slot '+(i<current?'filled':i<maximum?'empty':'locked')+'">ᛟ</i>').join('')+'</span>';
 $('mana').setAttribute('aria-label','Runas disponíveis '+current+' de '+maximum+', máximo 8');$('end').disabled=!myTurn||busy;
 const selectedCard=own.hand?.[selected],targets=['shieldSpell','rageSpell','healSpell'].includes(selectedCard?.effect)?g.allyTargets:selectedCard?.type==='spell'?g.targets:g.legal;
 const legal=new Set(myTurn&&selected>=0?(targets||[]).map(c=>c.x+','+c.y):[]);
 const width=g.width||4,height=g.height||5;
 let tiles='';for(let row=0;row<height;row++)for(let col=0;col<width;col++){const x=me===0?col:width-1-col,y=me===0?height-1-row:row,u=g.board.find(u=>u.x===x&&u.y===y);let pawn='';if(u){const [c,f]=lookup(u.card);if(c)pawn=`<div data-unit="${u.id}" class="pawn ${u.side===me?'':'red'} ${u.frozen?'frozen-unit':''} ${u.poison?'poisoned-unit':''}" title="${esc(c.name)}">${pawnArt(u,c,f,'unit'+u.id)}</div>`}
 tiles+=`<button class="tile ${row===0?'enemyzone':row===4?'allyzone':''} ${legal.has(x+','+y)?(['shieldSpell','rageSpell','healSpell'].includes(selectedCard?.effect)?'legal':selectedCard?.type==='spell'?'spell-target':'legal'):''}" data-x="${x}" data-y="${y}" aria-label="Casa ${col+1}, ${row+1}${u?', ataque '+u.atk+', vida '+u.hp:''}"><span class="coord">${String.fromCharCode(65+col)}${row+1}</span>${pawn}</button>`}
 $('board').innerHTML=tiles;
 animateMovements($('board'),g,session?.token,event=>{
  const [c,f]=lookup(event.card);if(!c)return null;
  const ghost=document.createElement('div');
  ghost.className='pawn '+(event.side===me?'':'red');
  ghost.innerHTML=pawnArt(event,c,f,'motion'+event.id);
  return ghost;
 });
 $('hand').innerHTML=own.hand.map((c,i)=>cardHTML(c,own.faction,i)).join('');
 $('hint').textContent=selectedCard?.type==='spell'?'Escolha uma unidade inimiga destacada.':selected>=0?'Carta selecionada. Escolha uma casa dourada no campo.':'Selecione uma carta e depois uma casa iluminada para invocar.';
 $('log').innerHTML=g.log.map(l=>`<div class="logitem"><span class="logdot">${l.kind==='damage'?'✦':l.kind==='turn'?'◷':'◆'}</span><span>${esc(l.message)}</span></div>`).join('');
 if(g.winner!==null&&modalMode!=='result'){modal('result',`<h2>${g.winner===me?'Vitória!':'Partida encerrada'}</h2><p>${g.winner===me?'Seu exército venceu a batalha.':'A base foi derrotada.'}</p>${state.ranked?.result?`<p>Elo: ${state.ranked.result.before} → ${state.ranked.result.after} (${state.ranked.result.delta>=0?'+':''}${state.ranked.result.delta})</p>`:''}<button class="gold" id="again">Nova partida</button>`);$('again').onclick=factionModal}
}
async function action(data){if(busy)return;busy=true;try{const s=await api('action',data);selected=-1;accept(s)}catch(e){toast(e.message)}finally{busy=false;if(state?.game)$('end').disabled=state.game.turn!==state.game.side||state.game.winner!==null}}
function selectHand(i){
 const g=state?.game;if(!g)return;const c=g.players[g.side].hand[i];
 if(!c||g.turn!==g.side||g.winner!==null)return toast('Aguarde seu turno.');
 if(c.cost>g.players[g.side].mana)return toast('Runas insuficientes.');
 if(['shieldSpell','rageSpell','healSpell'].includes(c.effect)&&!g.allyTargets?.length)return toast('Não há tropas aliadas.');
 if(c.type==='spell'&&!['shieldSpell','rageSpell','healSpell'].includes(c.effect)&&!g.targets?.length)return toast('Não há unidades inimigas para atingir.');
 selected=selected===i?-1:i;render();
}
$('board').onclick=e=>{
 const b=e.target.closest('[data-x]');if(!b||!state?.game)return;
 const x=Number(b.dataset.x),y=Number(b.dataset.y),g=state.game,c=g.players[g.side].hand[selected];
 const targets=['shieldSpell','rageSpell','healSpell'].includes(c?.effect)?g.allyTargets:c?.type==='spell'?g.targets:g.legal;
 if(selected>=0&&targets?.some(v=>v.x===x&&v.y===y)){action({type:'play',index:selected,x,y});return}
 const u=g.board.find(v=>v.x===x&&v.y===y);
 if(u){const [card,f]=lookup(u.card);if(card)previewCard(card,f,{unit:u});return}
 if(selected>=0)toast('Escolha uma casa destacada.');
};
$('end').onclick=()=>action({type:'end'});
$('fullscreen').onclick=async()=>{
 try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
  else toast('Use o botão de tela cheia do itch.io.');
 }catch{toast('Use o botão de tela cheia do itch.io.')}
};
document.addEventListener('fullscreenchange',()=>{$('fullscreen').setAttribute('aria-label',document.fullscreenElement?'Sair da tela cheia':'Entrar em tela cheia')});
function modal(mode,html){modalMode=mode;$('modalcontent').innerHTML=html;$('modal').hidden=false}
function closeModal(){if(searching&&modalMode==='queue'){cancelQueue();return}modalMode='';$('modal').hidden=true}
$('close').onclick=closeModal;$('modal').onclick=e=>{if(e.target===$('modal'))closeModal()};document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
function allDecks(){
 return [...Object.entries(catalog).filter(([f])=>f!=='neutral').map(([f,v])=>({id:'starter:'+f,name:'Inicial · '+v.name,faction:f,cards:v.cards.map(c=>c.id)})),...decks];
}
function currentDeck(){return allDecks().find(d=>d.id===selectedDeck)||allDecks()[0]}
function options(){
 return allDecks().filter(d=>d.cards.length>=6).map(d=>'<option value="'+esc(d.id)+'" '+(d.id===selectedDeck?'selected':'')+'>'+esc(d.name)+' · '+esc(catalog[d.faction].name)+'</option>').join('');
}
function selectDeck(id){
 selectedDeck=id;chosen=currentDeck()?.faction||'iron';
 try{if(rankProfile)localStorage.setItem('runeboard-selected-deck:'+rankProfile.id,id)}catch{}
}
function bindSelect(){const el=$('fselect');if(el)el.onchange=()=>selectDeck(el.value)}
async function loadDecks(){
 decks=await rankApi('decks');
 let saved;try{saved=localStorage.getItem('runeboard-selected-deck:'+rankProfile.id)}catch{}
 selectDeck(allDecks().some(d=>d.id===saved&&d.cards.length>=6)?saved:'starter:iron');
}
function deckPage(){
 const container=$('extra');
 if(!draft){
  const rows=decks.map(d=>'<div class="deck-row"><div><strong>'+esc(d.name)+'</strong><small>'+esc(catalog[d.faction].name)+' · '+d.cards.length+' cartas</small></div><div><button class="outline" data-use="'+esc(d.id)+'">'+(d.cards.length<6?'Mínimo 6':selectedDeck===d.id?'Selecionado':'Selecionar')+'</button> <button class="outline" data-edit="'+esc(d.id)+'">Editar</button> <button class="subtle" data-delete="'+esc(d.id)+'">Excluir</button></div></div>').join('');
  const starters=allDecks().filter(d=>d.id.startsWith('starter:')).map(d=>'<div class="deck-row"><span>'+esc(d.name)+' · 12 cartas</span><button class="outline" data-copydeck="'+d.id+'" '+(decks.length>=20?'disabled':'')+'>Personalizar</button></div>').join('');
  container.innerHTML='<div class="eyebrow">SEU EXÉRCITO</div><h2>Meus decks</h2><p>Até 20 decks personalizados, com 6 a 12 cartas da facção e cartas neutras.</p><button class="gold" id="newdeck" '+(decks.length>=20?'disabled':'')+'>Criar deck · '+decks.length+'/20</button><div class="deck-list">'+(rows||'<p>Você ainda não criou decks personalizados.</p>')+'</div><h2>Decks iniciais</h2><div class="deck-list">'+starters+'</div>';
  $('newdeck').onclick=()=>{draft={name:'',faction:chosen,cards:[]};deckPage()};
  container.querySelectorAll('[data-use]').forEach(b=>{b.disabled=decks.find(d=>d.id===b.dataset.use).cards.length<6;b.onclick=()=>{selectDeck(b.dataset.use);deckPage();toast('Deck selecionado.')}});
  container.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{draft=structuredClone(decks.find(d=>d.id===b.dataset.edit));deckPage()});
  container.querySelectorAll('[data-copydeck]').forEach(b=>b.onclick=()=>{const d=allDecks().find(v=>v.id===b.dataset.copydeck);draft={name:d.name,faction:d.faction,cards:[...d.cards]};deckPage()});
  container.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{
   if(!confirm('Excluir este deck?'))return;
   try{await rankApi('decks/'+b.dataset.delete,'DELETE');decks=await rankApi('decks');if(selectedDeck===b.dataset.delete)selectDeck('starter:iron');deckPage();toast('Deck excluído.')}catch(e){toast(e.message)}
  });
  return;
 }
 const factionsHtml=Object.entries(catalog).filter(([f])=>f!=='neutral').map(([f,v])=>'<option value="'+f+'" '+(draft.faction===f?'selected':'')+'>'+esc(v.name)+'</option>').join('');
 const choiceHTML=(c,group,i)=>{
  const picked=draft.cards.includes(c.id);
  return '<div class="deck-choice '+(picked?'picked':'')+'" data-pick="'+c.id+'">'+cardHTML(c,group,i,false)+'<button class="subtle" aria-pressed="'+picked+'">'+(picked?'Remover':'Adicionar')+'</button></div>';
 };
 const factionCards=catalog[draft.faction].cards.map((c,i)=>choiceHTML(c,draft.faction,i)).join('');
 const neutralCards=(catalog.neutral?.cards||[]).map((c,i)=>choiceHTML(c,'neutral',i)).join('');
 const cardsHtml='<h2>Cartas da facção</h2><div class="deck-cards">'+factionCards+'</div><h2>Cartas neutras</h2><div class="deck-cards">'+neutralCards+'</div>';
 container.innerHTML='<div class="eyebrow">CONSTRUÇÃO DE DECK</div><h2>'+(draft.id?'Editar deck':'Criar deck')+'</h2><label class="field">Nome do deck<input id="deckname" maxlength="40" value="'+esc(draft.name)+'" placeholder="Nome do deck"></label><label class="field">Facção<select id="deckfaction">'+factionsHtml+'</select></label><p>'+draft.cards.length+'/12 cartas selecionadas · mínimo 6</p><div class="deck-actions"><button class="gold" id="savedeck">Salvar deck</button> <button class="outline" id="canceldeck">Voltar</button></div>'+cardsHtml;
 $('deckname').oninput=e=>draft.name=e.target.value;
 $('deckfaction').onchange=e=>{draft.faction=e.target.value;draft.cards=[];deckPage()};
 $('canceldeck').onclick=()=>{draft=null;deckPage()};
 container.querySelectorAll('[data-pick]').forEach(el=>el.onclick=()=>{const id=el.dataset.pick;if(draft.cards.includes(id))draft.cards=draft.cards.filter(v=>v!==id);else if(draft.cards.length<12)draft.cards.push(id);deckPage()});
 $('savedeck').onclick=async()=>{
  if(!draft.name.trim()||draft.cards.length<6)return toast('Informe um nome e selecione pelo menos 6 cartas.');
  $('savedeck').disabled=true;
  try{await rankApi('decks','POST',draft);decks=await rankApi('decks');if(selectedDeck===draft.id)selectDeck(selectedDeck);draft=null;deckPage();toast('Deck salvo.')}catch(e){toast(e.message);$('savedeck').disabled=false}
 };
}
function factionModal(){modal('faction',`<h2>Escolher deck</h2><p>Uma nova partida de treino será iniciada.</p><label class="field">Seu deck</label><select id="fselect">${options()}</select><button class="gold" id="practice">Iniciar treino</button>`);bindSelect();$('practice').onclick=()=>start('practice')}
$('change').onclick=factionModal;
async function rankApi(route,method='GET',data){
 const res=await fetch(API_BASE+'/api/'+route,{method,headers:{...(accountToken?{'X-Account-Token':accountToken}:{}),...(data!==undefined?{'Content-Type':'application/json'}:{})},...(data!==undefined?{body:JSON.stringify(data)}:{})});
 const json=await res.json();if(!res.ok)throw Error(json.error||'Falha na fila.');return json;
}
async function ensureRank(){rankProfile=await rankApi('auth/me');updateAccount()}
function rankSummary(){return rankProfile?`<div class="rank-summary"><strong>${esc(rankProfile.division)} · ${rankProfile.elo} Elo</strong><span>${rankProfile.wins} vitórias · ${rankProfile.losses} derrotas</span></div>`:''}
function rankMenu(){
 modal('rank',`<h2>Partida ranqueada</h2><p>Enfrente jogadores com Elo semelhante.</p>${rankSummary()}<label class="field">Seu deck</label><select id="fselect">${options()}</select><button class="gold" id="queuejoin">Buscar partida</button><button class="outline" id="ladder">Classificação</button>`);
 bindSelect();$('queuejoin').onclick=joinQueue;$('ladder').onclick=showLadder;
}
$('ranked').onclick=async()=>{
 if(state?.mode==='ranked'&&state.game?.winner===null){showPage('arena');return toast('Sua partida ranqueada está em andamento.')}
 modal('rankload','<h2>Partida ranqueada</h2><p>Carregando perfil…</p>');
 try{await ensureRank();const q=await rankApi('queue');if(q.status==='matched'&&q.game.winner===null){enterRanked(q);return}if(q.status==='searching'){searching=true;queueModal(q);return}rankMenu()}catch(e){closeModal();toast(e.message)}
};
async function joinQueue(){
 if(busy)return;busy=true;
 try{const q=await rankApi('queue','POST',{deckId:selectedDeck});if(q.status==='matched')enterRanked(q);else{searching=true;queueModal(q)}}catch(e){toast(e.message)}finally{busy=false}
}
function queueModal(q){
 modal('queue',`<h2>Buscando oponente</h2>${rankSummary()}<p id="queueclock">Tempo de espera · ${q.elapsed||0}s</p><p>A busca se amplia gradualmente.</p><button class="outline" id="queuecancel">Cancelar busca</button>`);
 $('queuecancel').onclick=cancelQueue;
}
async function cancelQueue(){
 searching=false;try{const q=await rankApi('queue','DELETE');if(q.status==='matched'&&q.game.winner===null){enterRanked(q);return}}catch(e){toast(e.message)}closeModal();
}
function enterRanked(q){
 searching=false;
 if(session&&session.token!==q.token&&state?.mode!=='ranked')api('leave',{},session.token).catch(()=>{});
 save(q.token);selected=-1;finger='';accept(q);closeModal();showPage('arena');toast('Partida ranqueada encontrada!');
}
async function showLadder(){
 try{const list=await rankApi('leaderboard');modal('ladder',`<h2>Classificação</h2><div class="ladder-list">${list.length?list.map((p,i)=>`<div class="ladder-row"><b>#${i+1}</b><span>${esc(p.name)}</span><strong>${p.elo} Elo</strong></div>`).join(''):'<p>Nenhum perfil ainda.</p>'}</div><button class="outline" id="rankback">Voltar</button>`);$('rankback').onclick=rankMenu}catch(e){toast(e.message)}
}
setInterval(async()=>{
 if(!searching||rankPollBusy)return;rankPollBusy=true;
 try{const q=await rankApi('queue');if(q.status==='matched')enterRanked(q);else if(q.status==='searching'){if($('queueclock'))$('queueclock').textContent='Tempo de espera · '+q.elapsed+'s'}else{searching=false;closeModal();toast('Busca encerrada. Inicie novamente.')}}catch{if($('queueclock'))$('queueclock').textContent='Reconectando…'}finally{rankPollBusy=false}
},2000);

$('online').onclick=()=>{modal('online',`<h2>Multiplayer</h2><p>Crie uma sala ou entre com o código de um amigo.</p><label class="field">Seu deck</label><select id="fselect">${options()}</select><button class="gold" id="create">Criar sala</button><div class="divider"></div><label class="field">Código da sala</label><input id="roomcode" maxlength="6" placeholder="Ex.: A1B2C3" autocomplete="off"><button class="outline" id="join">Entrar na sala</button>`);bindSelect();$('create').onclick=()=>start('online');$('join').onclick=()=>start('join',{code:$('roomcode').value})};
function waitingModal(){modal('waiting',`<h2>Sala criada</h2><p>Compartilhe este código com seu oponente.</p><h1 style="color:#e5b96d;letter-spacing:5px">${esc(state.code)}</h1><p>Aguardando o segundo jogador…</p><button class="outline" id="copy">Copiar código</button><button class="subtle" id="cancelroom">Cancelar sala</button>`);$('copy').onclick=()=>navigator.clipboard?.writeText(state.code).then(()=>toast('Código copiado.')).catch(()=>toast('Copie o código exibido.'));$('cancelroom').onclick=async()=>{await api('leave',{}).catch(()=>{});storage.remove('runeboard-session');session=null;closeModal();await start('practice')}}
let rankingRequest=0;
async function rankingPage(){
 const request=++rankingRequest,container=$('extra');
 container.innerHTML='<div class="eyebrow">CLASSIFICAÇÃO</div><div class="ranking-head"><h2>Top rankings</h2><button class="outline" id="refresh-rankings">Atualizar</button></div><p>Os 50 melhores jogadores da arena ranqueada.</p><div id="ranking-results" role="status">Carregando classificação…</div>';
 $('refresh-rankings').onclick=rankingPage;
 try{
  const list=await rankApi('leaderboard');
  if(page!=='rankings'||request!==rankingRequest)return;
  const mine=rankProfile?.id;
  $('ranking-results').innerHTML=list.length?
   '<div class="ranking-table"><div class="ranking-row ranking-label"><span>Posição</span><span>Jogador</span><span>Vitórias</span><span>Elo</span></div>'+
   list.map((p,i)=>'<div class="ranking-row '+(p.id===mine?'ranking-mine':'')+'"><strong class="ranking-position '+(i<3?'podium podium-'+i:'')+'">#'+(i+1)+'</strong><span>'+esc(p.name)+(p.id===mine?' · Você':'')+'<small>'+esc(p.division||'')+'</small></span><span>'+p.wins+'</span><strong>'+p.elo+'</strong></div>').join('')+'</div>':
   '<p>Ainda não há jogadores classificados.</p>';
 }catch(e){
  if(page==='rankings'&&request===rankingRequest)$('ranking-results').textContent='Não foi possível carregar a classificação. Tente atualizar.';
 }
}
function showPage(p){page=p;document.querySelectorAll('.nav').forEach(b=>b.classList.toggle('active',b.dataset.page===p));$('arena').hidden=p!=='arena';$('extra').hidden=p==='arena';if(p==='collection'){ $('extra').innerHTML=`<div class="eyebrow">ACERVO</div><h2>Coleção de cartas</h2><div class="tabs">${Object.entries(catalog).map(([k,v])=>`<button class="subtle" data-faction="${k}">${esc(v.name)}</button>`).join('')}</div><div id="collectioncards" class="hand"></div>`;const fill=f=>{$('collectioncards').innerHTML=catalog[f].cards.map((c,i)=>cardHTML(c,f,i,false)).join('')};fill(chosen);$('extra').querySelectorAll('[data-faction]').forEach(b=>b.onclick=()=>fill(b.dataset.faction))}
 if(p==='decks'){draft=null;deckPage()}
 if(p==='rankings')rankingPage();
 if(p==='rules')$('extra').innerHTML=`<div class="eyebrow">GUIA DO JOGADOR</div><h2>Como jogar</h2><ol class="rules"><li>Crie um deck em Decks e selecione-o para entrar no treino ou em uma sala multiplayer.</li><li>Selecione uma unidade e clique em uma casa dourada. Para efeitos de dano, escolha uma unidade inimiga destacada. As cartas consomem runas.</li><li>Você pode invocar na sua metade até a linha da unidade mais avançada. Novas unidades ampliam sua frente.</li><li>Ao ser invocada ao lado de um inimigo, a unidade troca dano com ele. Se vencer e sobreviver, ocupa a casa inimiga. Sem inimigo adjacente, avança uma casa. No início de cada turno, as unidades do jogador da vez avançam uma casa e trocam dano com inimigos no caminho.</li><li>Uma unidade que atravessa o campo causa dano à base adversária. Reduza seus 20 pontos de vida a zero para vencer.</li><li>As runas são recarregadas a cada turno. O primeiro jogador começa com 3 e o segundo com 4. O máximo cresce até 8. A mão é reposta após jogar uma carta. A carta jogada volta ao fim do monte e será a última a ser comprada entre as cartas que estavam à sua frente.</li></ol>`}
document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>showPage(b.dataset.page));
async function boot(){if(REMOTE_REQUIRED&&!API_BASE){$('arena').hidden=true;document.querySelector('.top').hidden=true;$('extra').hidden=false;$('extra').innerHTML='<h2>Servidor não configurado</h2><p>O proprietário deve gerar a versão itch.io com a URL HTTPS do servidor.</p>';return}try{document.querySelector('.shell').hidden=false;$('authscreen').hidden=true;updateAccount();catalog=await api('catalog',undefined,null);await loadDecks();const token=storage.get('runeboard-session');if(token){save(token);try{const s=await api('state');accept(s);if(s.waiting)waitingModal()}catch{session=null;storage.remove('runeboard-session')}}if(!session)await start('practice')}catch(e){$('arena').hidden=true;$('extra').hidden=false;$('extra').innerHTML='<h2>Servidor indisponível</h2><p>Verifique a conexão e a configuração HTTPS e CORS do servidor.</p><button class="outline" id="retry">Tentar novamente</button>';$('retry').onclick=()=>location.reload()}}
async function init(){
 if(REMOTE_REQUIRED&&!API_BASE){$('authscreen').innerHTML='<div class="authcard"><h2>Servidor não configurado</h2><p>O proprietário deve gerar a versão itch.io com a URL HTTPS do servidor.</p></div>';return}
 accountToken=accountStorage.get();
 if(accountToken){try{rankProfile=await rankApi('auth/me');await boot();return}catch{accountStorage.clear()}}
 authScreen();
}
init();
setInterval(async()=>{if(!session||busy||state?.mode==='practice'||(state?.game&&state.game.winner!==null))return;try{const s=await api('state');const wasWaiting=state?.waiting;accept(s);if(wasWaiting&&!s.waiting){closeModal();toast('Oponente conectado.')}}catch(e){if(e instanceof TypeError)return;if(state){toast('A sala foi encerrada.');session=null;state=null;storage.remove('runeboard-session');closeModal();await start('practice')}}},1500);
