import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,play,endTurn,botMove,view,legalCells,factions} from '../game.js';
test('private hands and opening state',()=>{const g=createGame();assert.equal(g.board.length,4);assert.equal(g.players[0].mana,3);assert.equal(view(g,0).players[0].hand.length,4);assert.equal(view(g,0).players[1].hand,undefined)});
test('summon validates turn, mana and placement',()=>{const g=createGame();assert.throws(()=>play(g,1,0,0,4));assert.throws(()=>play(g,0,3,0,4));assert.throws(()=>play(g,0,0,4,0));const c=legalCells(g,0)[0];play(g,0,0,c.x,c.y);assert.equal(g.players[0].mana,1);assert.equal(g.players[0].hand.length,4);assert.equal(g.board.length,5)});
test('turns advance and bot returns control',()=>{const g=createGame();endTurn(g,0);assert.equal(g.turn,1);botMove(g);assert.equal(g.turn,0);assert.equal(g.round,2);assert.equal(g.players[0].mana,4)});
test('base damage and victory',()=>{const g=createGame();g.board=[{id:1,side:0,x:0,y:4,atk:4,hp:3}];g.players[1].hp=3;g.turn=1;endTurn(g,1);assert.equal(g.winner,0);assert.throws(()=>endTurn(g,0))});
test('all factions support play',()=>{for(const f of Object.keys(factions))assert.equal(createGame(f,f).players[0].faction,f)});
import {validateDeck,starterDeck} from '../game.js';
test('decks are faction-specific and contain at most 12 distinct cards',()=>{
 const all=Object.values(factions).flatMap(f=>f.cards.map(c=>c.id));
 assert.equal(new Set(all).size,all.length);
 for(const f of Object.keys(factions)){
  assert.equal(starterDeck(f).cards.length,12);
  assert.equal(validateDeck(f,starterDeck(f).cards).length,12);
 }
 assert.throws(()=>validateDeck('iron',[]));
 assert.throws(()=>validateDeck('iron',['guard','guard']));
 assert.throws(()=>validateDeck('iron',['warden']));
 assert.throws(()=>validateDeck('iron',starterDeck('iron').cards.slice(0,5)));
 assert.equal(validateDeck('iron',[...starterDeck('iron').cards.slice(0,5),'spark']).length,6);
 assert.throws(()=>validateDeck('iron',[...starterDeck('iron').cards.slice(0,5),'warden']));
 assert.throws(()=>validateDeck('iron',[...starterDeck('iron').cards,'guard']));
});
test('custom games draw only selected cards and played cards go to the bottom',()=>{
 const iron=starterDeck('iron').cards.slice(0,6),wild=starterDeck('wild').cards.slice(0,6);
 const g=createGame('iron','wild',[iron,wild]),p=g.players[0];
 assert.equal(g.board.length,0);assert.ok(p.hand.every(id=>iron.includes(id)));
 p.mana=8;const played=p.hand[0],ahead=[...p.deck];
 const cell=legalCells(g,0)[0];play(g,0,0,cell.x,cell.y);
 assert.equal(p.deck[0],played);
 assert.equal(p.hand[3],ahead.at(-1));
 endTurn(g,0);assert.ok(g.players[1].hand.every(id=>wild.includes(id)));
});
test('neutral spells target only enemy units and apply their damage',()=>{
 const deck=[...starterDeck('iron').cards.slice(0,5),'spark'];
 const g=createGame('iron','wild',[deck,starterDeck('wild').cards.slice(0,6)]);
 g.players[0].hand=['spark'];g.players[0].mana=3;
 g.board=[{id:1,side:1,x:2,y:3,atk:2,hp:3},{id:2,side:0,x:1,y:1,atk:1,hp:2}];
 assert.throws(()=>play(g,0,0,4,0));assert.throws(()=>play(g,0,0,0,0));
 play(g,0,0,2,3);assert.equal(g.board[0].hp,1);assert.equal(g.players[0].mana,1);
 assert.equal(g.players[0].deck[0],'spark');
 g.players[0].hand=['bolt'];g.players[0].mana=3;
 play(g,0,0,2,3);assert.equal(g.board.length,1);
});
import {MAP_WIDTH,MAP_HEIGHT} from '../game.js';
test('map has four columns and five rows for both players',()=>{
 assert.equal(MAP_WIDTH,4);assert.equal(MAP_HEIGHT,5);
 const g=createGame('iron','wild',[starterDeck('iron').cards.slice(0,6),starterDeck('wild').cards.slice(0,6)]);
 const cells=legalCells(g,0);
 assert.deepEqual(cells.map(c=>c.x),[0,1,2,3]);
 assert.ok(cells.every(c=>c.y===0));
 assert.deepEqual(legalCells(g,1).map(c=>c.y),[4,4,4,4]);
 assert.throws(()=>play(g,0,0,4,0));
 assert.equal(view(g,0).width,4);assert.equal(view(g,0).height,5);
});

test('units advance on placement and at the start of their own turn only',()=>{
 const g=createGame('iron','wild',[starterDeck('iron').cards.slice(0,6),starterDeck('wild').cards.slice(0,6)]);
 g.players[0].hand=['guard','lancer'];g.players[0].mana=8;
 play(g,0,0,0,0);
 const first=g.board.find(u=>u.side===0);
 assert.equal(first.y,1);
 play(g,0,0,1,0);
 const second=g.board.find(u=>u.side===0&&u!==first);
 assert.equal(first.y,1);assert.equal(second.y,1);
 g.board.push({id:999,side:1,x:3,y:3,atk:1,hp:3});
 endTurn(g,0);
 assert.equal(first.y,1);assert.equal(second.y,1);
 assert.equal(g.board.find(u=>u.id===999).y,2);
 endTurn(g,1);
 assert.equal(first.y,2);assert.equal(second.y,2);
 assert.equal(g.board.find(u=>u.id===999).y,2);
});
test('start-of-turn movement resolves combat and base damage',()=>{
 const g=createGame();g.board=[
  {id:1,side:0,x:0,y:1,atk:4,hp:4},
  {id:2,side:1,x:0,y:2,atk:2,hp:2}
 ];
 endTurn(g,0);
 assert.equal(g.board.length,1);assert.equal(g.board[0].side,0);assert.equal(g.board[0].hp,2);
 g.board=[{id:3,side:0,x:2,y:4,atk:4,hp:3}];g.players[1].hp=4;
 endTurn(g,1);assert.equal(g.winner,0);assert.equal(g.players[1].hp,0);
});
