import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {randomBytes,randomInt} from 'node:crypto';
import {factions,cardCatalog,createGame,play,endTurn,botMove,view,validateDeck,starterDeck} from './game.js';
import {RankedStore,matchQueue} from './ranked.js';
import {PostgresRankedStore} from './postgres-ranked.js';
import {normalizeEmail,validatePassword,validateName,passwordHash,verifyPassword} from './account-security.js';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'public');
const rooms=new Map();
const queue=new Map(), rankedRooms=new Map(), authAttempts=new Map();
const dataDir=process.env.DATA_DIR||path.join(path.dirname(root),'data');
let rankStore=null;
if(process.env.DATABASE_URL){
 rankStore=await PostgresRankedStore.connect(process.env.DATABASE_URL,{legacyDir:dataDir,ssl:process.env.PGSSL==='true'});
}else if(process.env.RENDER!=='true'||process.env.RANKED_FILE_STORAGE==='true'){
 rankStore=new RankedStore(dataDir);
}
function store(){if(!rankStore)throw Error('Classificação indisponível. Configure DATABASE_URL no servidor.');return rankStore}
async function rankedPlayer(req){
 const p=await store().findSession(req.headers['x-account-token']);
 if(!p)throw Error('Entre na sua conta para jogar.');
 return p;
}
async function resolveDeck(player,body){
 if(body.deckId!==undefined){
  if(typeof body.deckId!=='string')throw Error('Deck inválido.');
  if(body.deckId.startsWith('starter:'))return starterDeck(body.deckId.slice(8));
  const deck=(await store().listDecks(player.id)).find(d=>d.id===body.deckId);
  if(!deck)throw Error('Deck não encontrado.');
  validateDeck(deck.faction,deck.cards);return deck;
 }
 return starterDeck(faction(body.faction||'iron'));
}
function deckInput(b){
 const name=typeof b.name==='string'?b.name.trim():'';
 if(name.length<1||name.length>40||/[\x00-\x1f]/.test(name))throw Error('O nome do deck deve ter de 1 a 40 caracteres.');
 if(b.id!==undefined&&(typeof b.id!=='string'||!/^[a-f0-9]{48}$/.test(b.id)))throw Error('Deck inválido.');
 return {...(b.id?{id:b.id}:{}),name,faction:b.faction,cards:validateDeck(b.faction,b.cards)};
}
async function finishRanked(r){
 if(r.mode!=='ranked'||r.result||r.game.winner===null)return;
 // All concurrent requests share the same settlement transaction.
 r.settling??=Promise.resolve().then(()=>store().record(r.profiles[0],r.profiles[1],r.game.winner,r.matchId))
  .then(result=>{r.result=result})
  .catch(err=>{r.settling=null;throw err});
 await r.settling;
}
async function forfeit(r,side){
 if(r.game.winner===null){r.game.winner=1-side;r.game.log.unshift({message:'Oponente desistiu ou perdeu o tempo.',kind:'damage'})}
 await finishRanked(r);
}
function pairRanked(){
 for(const pair of matchQueue(queue)){
  const [a,b]=randomInt(2)?pair:[pair[1],pair[0]];
  let id;do{id=code()}while(rooms.has(id));
  const r={code:id,mode:'ranked',matchId:token(),tokens:[token(),token()],owners:[a.id,b.id],profiles:[a.profile,b.profile],updated:Date.now(),lastMove:Date.now(),game:createGame(a.deck.faction,b.deck.faction,[a.deck.cards,b.deck.cards])};
  rooms.set(id,r);rankedRooms.set(a.id,id);rankedRooms.set(b.id,id);
 }
}
function queueView(p){
 const id=rankedRooms.get(p.id),r=rooms.get(id);
 if(r){const side=r.profiles.findIndex(v=>v.id===p.id);if(side>=0)return {status:'matched',token:r.tokens[side],...snapshot(r,side)}}
 const q=queue.get(p.id);
 return q?{status:'searching',elapsed:Math.max(0,Math.floor((Date.now()-q.joined)/1000))}:{status:'idle'};
}
const token=()=>randomBytes(24).toString('hex');
const code=()=>randomBytes(3).toString('hex').toUpperCase();
const send=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
async function body(req){let data='';for await(const chunk of req){data+=chunk;if(data.length>8192)throw Error('Pedido muito grande.')}return data?JSON.parse(data):{}}
function faction(f){if(!Object.hasOwn(factions,f))throw Error('Facção inválida.');return f}
async function identity(req){
 const player=await rankedPlayer(req),t=req.headers.authorization?.replace(/^Bearer /,'');
 for(const r of rooms.values()){const side=r.tokens.indexOf(t);if(t&&side>=0&&r.owners[side]===player.id){r.updated=Date.now();return [r,side]}}
 throw Error('Sala expirada ou sessão inválida.');
}
function authRate(req){
 const forwarded=process.env.RENDER==='true'?String(req.headers['x-forwarded-for']||'').split(',').at(-1).trim():'';
 const key=forwarded||req.socket?.remoteAddress||'local',now=Date.now();
 let entry=authAttempts.get(key);
 if(!entry||entry.until<=now){entry={count:0,until:now+15*60*1000};authAttempts.set(key,entry)}
 if(++entry.count>20)throw Error('Muitas tentativas. Tente novamente em 15 minutos.');
}
function snapshot(r,side){return {code:r.code,mode:r.mode,waiting:!r.game,side,...(r.game?{game:view(r.game,side)}:{}),...(r.mode==='ranked'?{ranked:{players:r.profiles.map(p=>store().public(p)),result:r.result?.[side]||null}}:{})}}
const allowedOrigins=(process.env.CORS_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);
function originAllowed(origin){
 return allowedOrigins.some(rule=>{
  if(rule===origin)return true;
  if(!rule.startsWith('https://*.'))return false;
  try{const u=new URL(origin);const suffix=rule.slice('https://*'.length);return u.protocol==='https:'&&u.origin===origin&&u.hostname.endsWith(suffix)&&u.hostname.length>suffix.length}catch{return false}
 });
}
export function makeServer(){return http.createServer(async(req,res)=>{try{
 const origin=req.headers.origin;
 if(origin){
  res.setHeader('Vary','Origin');
  if(originAllowed(origin)){
   res.setHeader('Access-Control-Allow-Origin',origin);
   res.setHeader('Access-Control-Allow-Methods','GET, POST, DELETE, OPTIONS');
   res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type, X-Account-Token');
  }
 }
 if(req.method==='OPTIONS'){
  if(!origin||!originAllowed(origin))return send(res,403,{error:'Origem não autorizada.'});
  res.writeHead(204);return res.end();
 }
 const url=new URL(req.url,'http://localhost');
 if(url.pathname.startsWith('/api/')){
  if(req.method==='GET'&&url.pathname==='/api/catalog')return send(res,200,cardCatalog);
  if(req.method==='POST'&&(url.pathname==='/api/auth/register'||url.pathname==='/api/auth/login')){
   authRate(req);const b=await body(req),email=normalizeEmail(b.email);
   let profile;
   if(url.pathname==='/api/auth/register'){
    const name=validateName(b.name),password=validatePassword(b.password);
    profile=await store().createAccount(email,await passwordHash(password),name,b.legacyToken);
   }else{
    const account=await store().accountByEmail(email);
    if(!await verifyPassword(b.password,account?.password_hash||account?.passwordHash))throw Error('E-mail ou senha incorretos.');
    profile=store().public(account);
   }
   const token=await store().createSession(profile.id);
   return send(res,200,{token,profile});
  }
  if(req.method==='POST'&&url.pathname==='/api/auth/logout'){
   await store().revokeSession(req.headers['x-account-token']);return send(res,200,{ok:true});
  }
  if(req.method==='GET'&&url.pathname==='/api/auth/me')return send(res,200,store().public(await rankedPlayer(req)));
  if(req.method==='GET'&&url.pathname==='/api/leaderboard')return send(res,200,await store().leaderboard());
  if(req.method==='GET'&&url.pathname==='/api/profile')return send(res,200,store().public(await rankedPlayer(req)));
  if(url.pathname==='/api/decks'){
   const p=await rankedPlayer(req);
   if(req.method==='GET')return send(res,200,await store().listDecks(p.id));
   if(req.method==='POST')return send(res,200,await store().saveDeck(p.id,deckInput(await body(req))));
   return send(res,405,{error:'Método inválido.'});
  }
  if(req.method==='DELETE'&&url.pathname.startsWith('/api/decks/')){
   const p=await rankedPlayer(req),id=url.pathname.slice('/api/decks/'.length);
   if(!/^[a-f0-9]{48}$/.test(id))throw Error('Deck inválido.');
   await store().deleteDeck(p.id,id);return send(res,200,{ok:true});
  }
  if(url.pathname==='/api/queue'){
   const p=await rankedPlayer(req);
   if(req.method==='GET'){const q=queue.get(p.id);if(q)q.seen=Date.now();pairRanked();return send(res,200,queueView(p))}
   if(req.method==='POST'){
    const b=await body(req),deck=await resolveDeck(p,b);
    const current=queueView(p);
    if(current.status==='matched'&&current.game.winner===null)return send(res,200,current);
    rankedRooms.delete(p.id);
    if(!queue.has(p.id))queue.set(p.id,{id:p.id,profile:p,elo:p.elo,deck,joined:Date.now(),seen:Date.now()});
    pairRanked();return send(res,200,queueView(p));
   }
   if(req.method==='DELETE'){queue.delete(p.id);return send(res,200,queueView(p))}
   return send(res,405,{error:'Método inválido.'});
  }
  if(req.method==='POST'&&url.pathname==='/api/rooms'){const player=await rankedPlayer(req);const b=await body(req),deck=await resolveDeck(player,b),f=deck.faction;const mode=b.mode==='online'?'online':'practice';let id;do{id=code()}while(rooms.has(id));const t=token();const r={code:id,mode,tokens:[t],owners:[player.id],deck,faction:f,updated:Date.now(),game:mode==='practice'?createGame(f,Object.keys(factions).find(k=>k!==f),[deck.cards,starterDeck(Object.keys(factions).find(k=>k!==f)).cards]):null};rooms.set(id,r);return send(res,201,{token:t,...snapshot(r,0)})}
  if(req.method==='POST'&&url.pathname==='/api/join'){const player=await rankedPlayer(req);const b=await body(req),deck=await resolveDeck(player,{...b,faction:b.faction||'wild'}),f=deck.faction;const r=rooms.get(String(b.code||'').trim().toUpperCase());if(!r||r.mode!=='online'||r.tokens.length!==1)throw Error('Sala indisponível. Confira o código.');if(r.owners.includes(player.id))throw Error('Entre com outra conta para jogar com um amigo.');const t=token();r.tokens.push(t);r.owners.push(player.id);r.game=createGame(r.faction,f,[r.deck.cards,deck.cards]);r.updated=Date.now();return send(res,200,{token:t,...snapshot(r,1)})}
  const [r,side]=await identity(req);
  if(req.method==='GET'&&url.pathname==='/api/state'){
   if(r.mode==='ranked'&&r.game.winner!==null)await finishRanked(r);
   return send(res,200,snapshot(r,side));
  }
  if(req.method==='POST'&&url.pathname==='/api/action'){const b=await body(req);if(!r.game)throw Error('Aguardando oponente.');if(b.type==='play')play(r.game,side,b.index,b.x,b.y);else if(b.type==='end'){endTurn(r.game,side);if(r.mode==='practice')botMove(r.game)}else throw Error('Ação inválida.');
   r.lastMove=Date.now();await finishRanked(r);return send(res,200,snapshot(r,side))}
  if(req.method==='POST'&&url.pathname==='/api/leave'){
   if(r.mode==='ranked'){await forfeit(r,side);if(rankedRooms.get(r.profiles[side].id)===r.code)rankedRooms.delete(r.profiles[side].id)}
   else rooms.delete(r.code);
   return send(res,200,{ok:true})
  }
  return send(res,404,{error:'Rota não encontrada.'});
 }
 if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,{error:'Método inválido.'});
 const name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));const file=path.resolve(root,name);
 if(!file.startsWith(root+path.sep))return send(res,403,{error:'Acesso negado.'});
 let data;try{data=await readFile(file)}catch{return send(res,404,{error:'Arquivo não encontrado.'})}
 const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml'};
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(req.method==='HEAD'?undefined:data);
 }catch(e){send(res,400,{error:e.message||'Erro inesperado.'})}})}
setInterval(()=>{
 const now=Date.now();
 for(const [key,entry] of authAttempts)if(entry.until<=now)authAttempts.delete(key);
 for(const [id,q] of queue)if(now-q.seen>45000)queue.delete(id);
 for(const [id,r] of rooms){
  if(r.mode==='ranked'&&r.game.winner===null&&now-r.lastMove>300000)
   forfeit(r,r.game.turn).catch(err=>console.error('Falha ao registrar resultado:',err.message));
  if(r.mode==='ranked'&&r.game.winner!==null&&!r.result)
   finishRanked(r).catch(err=>console.error('Falha ao registrar resultado:',err.message));
  if(now-r.updated>3600000){
   if(r.mode==='ranked'){for(const p of r.profiles)if(rankedRooms.get(p.id)===id)rankedRooms.delete(p.id)}
   rooms.delete(id)
  }
 }
},10000).unref();
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){const port=Number(process.env.PORT||3000);makeServer().listen(port,process.env.HOST||'0.0.0.0',()=>console.log(`Runeboard em http://localhost:${port}`))}
