import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,play,endTurn,botMove,view,legalCells,factions} from '../game.js';
test('private hands and opening state',()=>{const g=createGame();assert.equal(g.board.length,4);assert.equal(g.players[0].mana,3);assert.equal(view(g,0).players[0].hand.length,4);assert.equal(view(g,0).players[1].hand,undefined)});
test('summon validates turn, mana and placement',()=>{const g=createGame();assert.throws(()=>play(g,1,0,0,4));assert.throws(()=>play(g,0,3,0,0));assert.throws(()=>play(g,0,0,1,1));const c=legalCells(g,0)[0];play(g,0,0,c.x,c.y);assert.equal(g.players[0].mana,1);assert.equal(g.players[0].hand.length,4);assert.equal(g.board.length,5)});
test('turns advance and bot returns control',()=>{const g=createGame();endTurn(g,0);assert.equal(g.turn,1);botMove(g);assert.equal(g.turn,0);assert.equal(g.round,2);assert.equal(g.players[0].mana,4)});
test('base damage and victory',()=>{const g=createGame();g.board=[{id:1,side:0,x:0,y:4,atk:4,hp:3}];g.players[1].hp=3;endTurn(g,0);assert.equal(g.winner,0);assert.throws(()=>endTurn(g,0))});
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
 assert.throws(()=>validateDeck('iron',[...starterDeck('iron').cards,'guard']));
});
test('custom games draw only the selected cards, even with a single-card deck',()=>{
 const g=createGame('iron','wild',[['guard'],['warden','stag']]);
 assert.equal(g.board.length,0);assert.deepEqual(g.players[0].hand,['guard']);
 const cell=legalCells(g,0)[0];play(g,0,0,cell.x,cell.y);
 assert.deepEqual(g.players[0].hand,['guard']);
 endTurn(g,0);assert.ok(g.players[1].hand.every(id=>['warden','stag'].includes(id)));
});
import {MAP_WIDTH,MAP_HEIGHT} from '../game.js';
test('map has four columns and five rows for both players',()=>{
 assert.equal(MAP_WIDTH,4);assert.equal(MAP_HEIGHT,5);
 const g=createGame('iron','wild',[['guard'],['warden']]);
 const cells=legalCells(g,0);
 assert.deepEqual(cells.map(c=>c.x),[0,1,2,3]);
 assert.ok(cells.every(c=>c.y===0));
 assert.deepEqual(legalCells(g,1).map(c=>c.y),[4,4,4,4]);
 assert.throws(()=>play(g,0,0,4,0));
 assert.equal(view(g,0).width,4);assert.equal(view(g,0).height,5);
});
