import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {mkdtempSync,rmSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const dir=mkdtempSync(path.join(os.tmpdir(),'runeboard-test-'));
process.env.DATA_DIR=dir;
delete process.env.DATABASE_URL;
delete process.env.RENDER;
process.env.CORS_ORIGINS='https://*.itch.zone,https://game.example';
after(()=>rmSync(dir,{recursive:true,force:true}));
const {makeServer}=await import('../server.js');
const handler=makeServer().listeners('request')[0];
async function request(method,url,{data,token,origin,account}={}){
 const req=Readable.from(data===undefined?[]:[JSON.stringify(data)]);
 req.method=method;req.url=url;req.headers={...(origin?{origin}:{}),...(token?{authorization:'Bearer '+token}:{}),...(account?{'x-account-token':account}:{})};
 return await new Promise((resolve,reject)=>{
  const headers={};let status=200;
  const res={setHeader(k,v){headers[k.toLowerCase()]=v},writeHead(s,h={}){status=s;for(const [k,v] of Object.entries(h))headers[k.toLowerCase()]=v},end(b){try{resolve({status,headers,data:b?JSON.parse(b):null})}catch(e){reject(e)}}};
  Promise.resolve(handler(req,res)).catch(reject);
 });
}
const password='test-password-123';
async function register(name,email){const r=await request('POST','/api/auth/register',{data:{name,email,password}});assert.equal(r.status,200,JSON.stringify(r.data));return r.data}
test('itch origin preflight and untrusted origin',async()=>{
 const ok=await request('OPTIONS','/api/state',{origin:'https://html-classic.itch.zone'});
 assert.equal(ok.status,204);assert.match(ok.headers['access-control-allow-headers'],/X-Account-Token/);
 assert.equal((await request('OPTIONS','/api/state',{origin:'https://evil.itch.zone.example'})).status,403);
});
test('all game modes require an account',async()=>{
 assert.equal((await request('POST','/api/rooms',{data:{mode:'practice'}})).status,400);
 assert.equal((await request('POST','/api/rooms',{data:{mode:'online'}})).status,400);
 assert.equal((await request('POST','/api/join',{data:{code:'ABCDEF'}})).status,400);
 assert.equal((await request('POST','/api/queue',{data:{faction:'iron'}})).status,400);
 assert.equal((await request('POST','/api/profile')).status,400);
});
test('registration, login from another device and logout',async()=>{
 const a=await register('Arqueiro','Archer@example.com');
 assert.equal(a.profile.elo,1000);
 assert.equal((await request('POST','/api/auth/register',{data:{name:'Outro',email:'archer@example.com',password}})).status,400);
 assert.equal((await request('POST','/api/auth/login',{data:{email:'archer@example.com',password:'wrong-password'}})).status,400);
 const b=await request('POST','/api/auth/login',{data:{email:'archer@example.com',password}});
 assert.equal(b.status,200);assert.equal(b.data.profile.id,a.profile.id);assert.notEqual(b.data.token,a.token);
 await request('POST','/api/auth/logout',{account:a.token,data:{}});
 assert.equal((await request('GET','/api/auth/me',{account:a.token})).status,400);
 assert.equal((await request('GET','/api/auth/me',{account:b.data.token})).data.id,a.profile.id);
});
test('private rooms are bound to accounts and hands remain private',async()=>{
 const a=await register('Host','host@example.com'),b=await register('Guest','guest@example.com');
 const host=await request('POST','/api/rooms',{account:a.token,data:{mode:'online',faction:'iron'}});
 const guest=await request('POST','/api/join',{account:b.token,data:{code:host.data.code,faction:'frost'}});
 assert.equal(guest.status,200);
 assert.equal((await request('GET','/api/state',{account:b.token,token:host.data.token})).status,400);
 const h=(await request('GET','/api/state',{account:a.token,token:host.data.token})).data;
 assert.equal(h.game.players[1].hand,undefined);assert.equal(guest.data.game.players[0].hand,undefined);
 const end=await request('POST','/api/action',{account:a.token,token:host.data.token,data:{type:'end'}});
 assert.equal(end.data.game.turn,1);
 assert.equal((await request('POST','/api/action',{account:a.token,token:host.data.token,data:{type:'end'}})).status,400);
 assert.equal((await request('POST','/api/action',{account:b.token,token:guest.data.token,data:{type:'end'}})).data.game.turn,0);
 await request('POST','/api/leave',{account:a.token,token:host.data.token,data:{}});
});
test('ranked Elo belongs to account and survives a fresh login',async()=>{
 const a=await register('Ferro','ferro@example.com'),b=await register('Gelo','gelo@example.com');
 const first=await request('POST','/api/queue',{account:a.token,data:{faction:'iron'}});
 assert.equal(first.data.status,'searching');
 const second=await request('POST','/api/queue',{account:b.token,data:{faction:'frost'}});
 assert.equal(second.data.status,'matched');
 const host=(await request('GET','/api/queue',{account:a.token})).data;
 assert.equal(host.status,'matched');
 await request('POST','/api/leave',{account:a.token,token:host.token,data:{}});
 const winner=(await request('GET','/api/state',{account:b.token,token:second.data.token})).data;
 assert.equal(winner.ranked.result.delta,16);
 await request('POST','/api/leave',{account:a.token,token:host.token,data:{}});
 const fresh=await request('POST','/api/auth/login',{data:{email:'gelo@example.com',password}});
 assert.equal(fresh.data.profile.elo,1016);assert.equal(fresh.data.profile.wins,1);
 const loser=(await request('GET','/api/auth/me',{account:a.token})).data;
 assert.equal(loser.elo,984);assert.equal(loser.losses,1);
 assert.equal((await request('GET','/api/leaderboard')).data[0].id,b.profile.id);
});
test('decks are owned by accounts and enforced in matches',async()=>{
 const a=await register('Deckmaker','deckmaker@example.com'),b=await register('Opponent','opponent@example.com');
 const invalid=await request('POST','/api/decks',{account:a.token,data:{name:'Mistura',faction:'iron',cards:['guard','knight','archer','golem','lancer','warden']}});
 assert.equal(invalid.status,400);
 const created=await request('POST','/api/decks',{account:a.token,data:{name:'Minha Legião',faction:'iron',cards:['guard','knight','archer','golem','lancer','spark']}});
 assert.equal(created.status,200);const deck=created.data;
 assert.equal((await request('GET','/api/decks',{account:b.token})).data.length,0);
 assert.equal((await request('POST','/api/rooms',{account:b.token,data:{mode:'practice',deckId:deck.id}})).status,400);
 const room=await request('POST','/api/rooms',{account:a.token,data:{mode:'practice',deckId:deck.id}});
 assert.equal(room.status,201);assert.ok(room.data.game.players[0].hand.every(c=>created.data.cards.includes(c.id)));
 const updated=await request('POST','/api/decks',{account:a.token,data:{...deck,name:'Legião 2'}});
 assert.equal(updated.data.name,'Legião 2');
 assert.equal((await request('DELETE','/api/decks/'+deck.id,{account:b.token})).status,400);
 assert.equal((await request('DELETE','/api/decks/'+deck.id,{account:a.token})).status,200);
});
test('a maximum of twenty saved decks per account',async()=>{
 const a=await register('DeckLimit','decklimit@example.com');
 for(let i=0;i<20;i++)assert.equal((await request('POST','/api/decks',{account:a.token,data:{name:'Deck '+i,faction:'frost',cards:['iceguard','frostknight','seer','titan','watch','spark']}})).status,200);
 assert.equal((await request('POST','/api/decks',{account:a.token,data:{name:'Extra',faction:'frost',cards:['iceguard','frostknight','seer','titan','watch','spark']}})).status,400);
 assert.equal((await request('GET','/api/decks',{account:a.token})).data.length,20);
});
