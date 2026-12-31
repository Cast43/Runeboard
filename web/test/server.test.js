import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
process.env.CORS_ORIGINS='https://*.itch.zone,https://game.example';
const {makeServer}=await import('../server.js');
const handler=makeServer().listeners('request')[0];
async function request(method,url,{data,token,origin}={}){
 const req=Readable.from(data===undefined?[]:[JSON.stringify(data)]);
 req.method=method;req.url=url;req.headers={...(origin?{origin}:{}),...(token?{authorization:'Bearer '+token}:{})};
 return await new Promise((resolve,reject)=>{
  const headers={};let status=200;
  const res={setHeader(k,v){headers[k.toLowerCase()]=v},writeHead(s,h={}){status=s;for(const [k,v] of Object.entries(h))headers[k.toLowerCase()]=v},end(b){try{resolve({status,headers,data:b?JSON.parse(b):null})}catch(e){reject(e)}}};
  Promise.resolve(handler(req,res)).catch(reject);
 });
}
test('itch origin preflight and untrusted origin',async()=>{
 const ok=await request('OPTIONS','/api/state',{origin:'https://html-classic.itch.zone'});
 assert.equal(ok.status,204);assert.equal(ok.headers['access-control-allow-origin'],'https://html-classic.itch.zone');
 const bad=await request('OPTIONS','/api/state',{origin:'https://evil.itch.zone.example'});assert.equal(bad.status,403);
});
test('two players join, play and keep hands private',async()=>{
 const host=await request('POST','/api/rooms',{data:{mode:'online',faction:'iron'}});
 const guest=await request('POST','/api/join',{data:{code:host.data.code,faction:'frost'}});
 assert.equal(guest.status,200);
 const h=await request('GET','/api/state',{token:host.data.token});
 assert.equal(h.data.game.players[1].hand,undefined);
 assert.equal(guest.data.game.players[0].hand,undefined);
 const end=await request('POST','/api/action',{token:host.data.token,data:{type:'end'}});
 assert.equal(end.data.game.turn,1);
 const reject=await request('POST','/api/action',{token:host.data.token,data:{type:'end'}});assert.equal(reject.status,400);
 const next=await request('POST','/api/action',{token:guest.data.token,data:{type:'end'}});assert.equal(next.data.game.turn,0);
 await request('POST','/api/leave',{token:host.data.token,data:{}});
});
