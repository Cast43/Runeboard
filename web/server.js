import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {factions,createGame,play,endTurn,botMove,view} from './game.js';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'public');
const rooms=new Map();
const token=()=>randomBytes(24).toString('hex');
const code=()=>randomBytes(3).toString('hex').toUpperCase();
const send=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
async function body(req){let data='';for await(const chunk of req){data+=chunk;if(data.length>8192)throw Error('Pedido muito grande.')}return data?JSON.parse(data):{}}
function faction(f){if(!Object.hasOwn(factions,f))throw Error('Facção inválida.');return f}
function identity(req){const t=req.headers.authorization?.replace(/^Bearer /,'');for(const r of rooms.values()){const side=r.tokens.indexOf(t);if(t&&side>=0){r.updated=Date.now();return [r,side]}}throw Error('Sala expirada ou sessão inválida.')}
function snapshot(r,side){return {code:r.code,mode:r.mode,waiting:!r.game,side,...(r.game?{game:view(r.game,side)}:{})}}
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
   res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
   res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
  }
 }
 if(req.method==='OPTIONS'){
  if(!origin||!originAllowed(origin))return send(res,403,{error:'Origem não autorizada.'});
  res.writeHead(204);return res.end();
 }
 const url=new URL(req.url,'http://localhost');
 if(url.pathname.startsWith('/api/')){
  if(req.method==='GET'&&url.pathname==='/api/catalog')return send(res,200,factions);
  if(req.method==='POST'&&url.pathname==='/api/rooms'){const b=await body(req);const f=faction(b.faction||'iron');const mode=b.mode==='online'?'online':'practice';let id;do{id=code()}while(rooms.has(id));const t=token();const r={code:id,mode,tokens:[t],faction:f,updated:Date.now(),game:mode==='practice'?createGame(f,Object.keys(factions).find(k=>k!==f)):null};rooms.set(id,r);return send(res,201,{token:t,...snapshot(r,0)})}
  if(req.method==='POST'&&url.pathname==='/api/join'){const b=await body(req);const f=faction(b.faction||'wild');const r=rooms.get(String(b.code||'').trim().toUpperCase());if(!r||r.mode!=='online'||r.tokens.length!==1)throw Error('Sala indisponível. Confira o código.');const t=token();r.tokens.push(t);r.game=createGame(r.faction,f);r.updated=Date.now();return send(res,200,{token:t,...snapshot(r,1)})}
  const [r,side]=identity(req);
  if(req.method==='GET'&&url.pathname==='/api/state')return send(res,200,snapshot(r,side));
  if(req.method==='POST'&&url.pathname==='/api/action'){const b=await body(req);if(!r.game)throw Error('Aguardando oponente.');if(b.type==='play')play(r.game,side,b.index,b.x,b.y);else if(b.type==='end'){endTurn(r.game,side);if(r.mode==='practice')botMove(r.game)}else throw Error('Ação inválida.');return send(res,200,snapshot(r,side))}
  if(req.method==='POST'&&url.pathname==='/api/leave'){rooms.delete(r.code);return send(res,200,{ok:true})}
  return send(res,404,{error:'Rota não encontrada.'});
 }
 if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,{error:'Método inválido.'});
 const name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));const file=path.resolve(root,name);
 if(!file.startsWith(root+path.sep))return send(res,403,{error:'Acesso negado.'});
 let data;try{data=await readFile(file)}catch{return send(res,404,{error:'Arquivo não encontrado.'})}
 const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml'};
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(req.method==='HEAD'?undefined:data);
 }catch(e){send(res,400,{error:e.message||'Erro inesperado.'})}})}
setInterval(()=>{for(const [id,r] of rooms)if(Date.now()-r.updated>3600000)rooms.delete(id)},60000).unref();
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){const port=Number(process.env.PORT||3000);makeServer().listen(port,process.env.HOST||'0.0.0.0',()=>console.log(`Runeboard em http://localhost:${port}`))}
