import pg from 'pg';
import {randomBytes,createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {division,eloChange} from './ranked.js';
import {newSecret,digest,validSecret,SESSION_MS} from './account-security.js';
const hash=t=>createHash('sha256').update(t).digest('hex');
const secret=()=>randomBytes(24).toString('hex');
const validToken=t=>typeof t==='string'&&/^[a-f0-9]{48}$/.test(t);
export class PostgresRankedStore {
 constructor(pool){this.pool=pool}
 static async connect(connectionString,{legacyDir,ssl}={}){
  const pool=new pg.Pool({connectionString,...(ssl?{ssl:{rejectUnauthorized:true}}:{}),max:5,connectionTimeoutMillis:10000});
  const store=new PostgresRankedStore(pool);
  try{
   await pool.query(`CREATE TABLE IF NOT EXISTS runeboard_ranked_players (
    id text PRIMARY KEY, token_hash text NOT NULL UNIQUE, name text NOT NULL,
    elo integer NOT NULL DEFAULT 1000 CHECK (elo >= 0),
    wins integer NOT NULL DEFAULT 0, losses integer NOT NULL DEFAULT 0
   )`);
   await pool.query('CREATE INDEX IF NOT EXISTS runeboard_ranked_elo ON runeboard_ranked_players (elo DESC)');
   await pool.query('ALTER TABLE runeboard_ranked_players ADD COLUMN IF NOT EXISTS email text, ADD COLUMN IF NOT EXISTS password_hash text');
   await pool.query('CREATE UNIQUE INDEX IF NOT EXISTS runeboard_ranked_email ON runeboard_ranked_players (email) WHERE email IS NOT NULL');
   await pool.query(`CREATE TABLE IF NOT EXISTS runeboard_account_sessions (
    token_hash text PRIMARY KEY, player_id text NOT NULL REFERENCES runeboard_ranked_players(id),
    expires_at timestamptz NOT NULL
   )`);
   await pool.query(`CREATE TABLE IF NOT EXISTS runeboard_decks (
    id text PRIMARY KEY, player_id text NOT NULL REFERENCES runeboard_ranked_players(id),
    name text NOT NULL, faction text NOT NULL, cards jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
   )`);
   await pool.query('CREATE INDEX IF NOT EXISTS runeboard_decks_player ON runeboard_decks (player_id)');
   await pool.query(`CREATE TABLE IF NOT EXISTS runeboard_ranked_results (
    id text PRIMARY KEY, player_a text NOT NULL REFERENCES runeboard_ranked_players(id),
    player_b text NOT NULL REFERENCES runeboard_ranked_players(id),
    winner integer NOT NULL CHECK (winner IN (0,1)), result jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
   )`);
   if(legacyDir)await store.importLegacy(legacyDir);
   return store;
  }catch(e){await pool.end();throw e}
 }
 async importLegacy(dir){
  const file=path.join(dir,'ranked.json');if(!existsSync(file))return;
  const entries=Object.entries(JSON.parse(readFileSync(file,'utf8')));
  const client=await this.pool.connect();
  try{
   await client.query('BEGIN');
   for(const [tokenHash,p] of entries){
    if(!/^[a-f0-9]{64}$/.test(tokenHash)||!validToken(p.id)||typeof p.name!=='string'||![p.elo,p.wins,p.losses].every(v=>Number.isInteger(v)&&v>=0))throw Error('Perfil legado inválido.');
    await client.query(`INSERT INTO runeboard_ranked_players (id,token_hash,name,elo,wins,losses)
     VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING`,[p.id,tokenHash,p.name,p.elo,p.wins,p.losses]);
   }
   await client.query('COMMIT');
  }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
 }
 async createAccount(email,passwordHash,name,legacyToken){
  const client=await this.pool.connect();
  try{
   await client.query('BEGIN');
   let p;
   if(validSecret(legacyToken)){
    const found=await client.query('SELECT id,email FROM runeboard_ranked_players WHERE token_hash=$1 FOR UPDATE',[digest(legacyToken)]);
    if(found.rows[0]&&!found.rows[0].email){
     const updated=await client.query(`UPDATE runeboard_ranked_players SET email=$2,password_hash=$3,name=$4,token_hash=$5
      WHERE id=$1 RETURNING id,name,elo,wins,losses`,[found.rows[0].id,email,passwordHash,name,digest(newSecret())]);
     p=updated.rows[0];
    }
   }
   if(!p){
    const created=await client.query(`INSERT INTO runeboard_ranked_players (id,token_hash,name,email,password_hash)
     VALUES ($1,$2,$3,$4,$5) RETURNING id,name,elo,wins,losses`,[newSecret(),digest(newSecret()),name,email,passwordHash]);
    p=created.rows[0];
   }
   await client.query('COMMIT');return this.public(p);
  }catch(e){await client.query('ROLLBACK');if(e.code==='23505')throw Error('E-mail já cadastrado.');throw e}
  finally{client.release()}
 }
 async listDecks(id){
  const {rows}=await this.pool.query('SELECT id,name,faction,cards FROM runeboard_decks WHERE player_id=$1 ORDER BY updated_at DESC,id',[id]);
  return rows;
 }
 async saveDeck(id,deck){
  const client=await this.pool.connect();
  try{
   await client.query('BEGIN');
   const owner=await client.query('SELECT id FROM runeboard_ranked_players WHERE id=$1 FOR UPDATE',[id]);
   if(!owner.rows.length)throw Error('Conta inválida.');
   let result;
   if(deck.id){
    result=await client.query(`UPDATE runeboard_decks SET name=$3,faction=$4,cards=$5::jsonb,updated_at=now()
     WHERE player_id=$1 AND id=$2 RETURNING id,name,faction,cards`,[id,deck.id,deck.name,deck.faction,JSON.stringify(deck.cards)]);
    if(!result.rows.length)throw Error('Deck não encontrado.');
   }else{
    const count=await client.query('SELECT count(*)::int AS n FROM runeboard_decks WHERE player_id=$1',[id]);
    if(count.rows[0].n>=20)throw Error('Limite de 20 decks atingido.');
    result=await client.query(`INSERT INTO runeboard_decks (id,player_id,name,faction,cards)
     VALUES ($1,$2,$3,$4,$5::jsonb) RETURNING id,name,faction,cards`,[newSecret(),id,deck.name,deck.faction,JSON.stringify(deck.cards)]);
   }
   await client.query('COMMIT');return result.rows[0];
  }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
 }
 async deleteDeck(id,deckId){
  const result=await this.pool.query('DELETE FROM runeboard_decks WHERE player_id=$1 AND id=$2',[id,deckId]);
  if(!result.rowCount)throw Error('Deck não encontrado.');
 }
 async accountByEmail(email){
  const {rows}=await this.pool.query('SELECT id,name,elo,wins,losses,password_hash FROM runeboard_ranked_players WHERE email=$1',[email]);
  return rows[0]||null;
 }
 async createSession(id){
  const token=newSecret();
  await this.pool.query(`INSERT INTO runeboard_account_sessions (token_hash,player_id,expires_at) VALUES ($1,$2,now()+($3 * interval '1 millisecond'))`,[digest(token),id,SESSION_MS]);
  return token;
 }
 async findSession(token){
  if(!validSecret(token))return null;
  const {rows}=await this.pool.query(`SELECT p.id,p.name,p.elo,p.wins,p.losses FROM runeboard_account_sessions s
   JOIN runeboard_ranked_players p ON p.id=s.player_id WHERE s.token_hash=$1 AND s.expires_at>now() AND p.email IS NOT NULL`,[digest(token)]);
  return rows[0]||null;
 }
 async revokeSession(token){
  if(validSecret(token))await this.pool.query('DELETE FROM runeboard_account_sessions WHERE token_hash=$1',[digest(token)]);
 }
 public(p){return {id:p.id,name:p.name,elo:p.elo,division:division(p.elo),wins:p.wins,losses:p.losses}}
 async create(){
  const token=secret(),id=secret(),name='Viajante '+id.slice(0,6).toUpperCase();
  const {rows:[p]}=await this.pool.query(`INSERT INTO runeboard_ranked_players (id,token_hash,name)
   VALUES ($1,$2,$3) RETURNING id,name,elo,wins,losses`,[id,hash(token),name]);
  return {token,profile:this.public(p)};
 }
 async find(token){
  if(!validToken(token))return null;
  const {rows}=await this.pool.query('SELECT id,name,elo,wins,losses FROM runeboard_ranked_players WHERE token_hash=$1',[hash(token)]);
  return rows[0]||null;
 }
 async record(a,b,winner,matchId=secret()){
  if(a.id===b.id||![0,1].includes(winner))throw Error('Resultado inválido.');
  const client=await this.pool.connect();
  try{
   await client.query('BEGIN');
   await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[matchId]);
   const {rows}=await client.query(`SELECT id,name,elo,wins,losses FROM runeboard_ranked_players
    WHERE id=ANY($1::text[]) ORDER BY id FOR UPDATE`,[[a.id,b.id]]);
   const players=[rows.find(p=>p.id===a.id),rows.find(p=>p.id===b.id)];
   if(players.some(p=>!p))throw Error('Perfil não encontrado.');
   const previous=await client.query('SELECT player_a,player_b,winner,result FROM runeboard_ranked_results WHERE id=$1',[matchId]);
   if(previous.rows.length){
    const old=previous.rows[0];
    if(old.player_a!==a.id||old.player_b!==b.id||old.winner!==winner)throw Error('Resultado conflitante.');
    await client.query('COMMIT');Object.assign(a,players[0]);Object.assign(b,players[1]);return old.result;
   }
   const before=players.map(p=>p.elo);
   const after=[eloChange(before[0],before[1],winner===0?1:0),eloChange(before[1],before[0],winner===1?1:0)];
   for(let i=0;i<2;i++){
    const p=players[i];p.elo=after[i];if(i===winner)p.wins++;else p.losses++;
    await client.query('UPDATE runeboard_ranked_players SET elo=$2,wins=$3,losses=$4 WHERE id=$1',[p.id,p.elo,p.wins,p.losses]);
   }
   const result=before.map((n,i)=>({before:n,after:after[i],delta:after[i]-n}));
   await client.query('INSERT INTO runeboard_ranked_results (id,player_a,player_b,winner,result) VALUES ($1,$2,$3,$4,$5::jsonb)',
    [matchId,a.id,b.id,winner,JSON.stringify(result)]);
   await client.query('COMMIT');
   Object.assign(a,players[0]);Object.assign(b,players[1]);
   return result;
  }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
 }
 async leaderboard(){
  const {rows}=await this.pool.query('SELECT id,name,elo,wins,losses FROM runeboard_ranked_players WHERE email IS NOT NULL ORDER BY elo DESC,wins DESC,name ASC LIMIT 50');
  return rows.map(p=>this.public(p));
 }
 async close(){await this.pool.end()}
}
