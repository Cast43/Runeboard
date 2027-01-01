import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,starterDeck,play,endTurn,view} from '../game.js';
function setup(f='frost'){
 const g=createGame(f,'wild',[starterDeck(f).cards,starterDeck('wild').cards]);
 g.players[0].mana=9;return g;
}
test('glacial spell freezes and doubles subsequent damage; frozen units cannot move',()=>{
 const g=setup();g.players[0].hand=['hail','spark'];
 g.board=[{id:90,card:'warden',side:1,x:0,y:3,hp:10,atk:2}];
 play(g,0,0,0,3);assert.equal(g.board[0].hp,8);assert.equal(g.board[0].frozen,1);
 play(g,0,0,0,3);assert.equal(g.board[0].hp,4);
 endTurn(g,0);assert.equal(g.board[0].y,3);
 endTurn(g,1);assert.equal(g.board[0].frozen,0);
});
test('poison ticks on owner turns and armor absorbs damage',()=>{
 const g=setup('wild');g.players[0].hand=['moth','spark'];
 g.board=[{id:90,card:'warden',side:1,x:0,y:3,hp:4,atk:2,armor:2}];
 play(g,0,0,0,3);play(g,0,0,0,3);
 assert.equal(g.board[0].hp,4);assert.equal(g.board[0].armor,0);
 endTurn(g,0);assert.equal(g.board[0].hp,3);assert.equal(g.board[0].poison,2);
});
test('iron shield spell targets allies',()=>{
 const g=setup('iron');g.players[0].hand=['ballista'];
 g.board=[{id:90,card:'guard',side:0,x:0,y:1,hp:4,atk:2}];
 assert.deepEqual(view(g,0).allyTargets,[{x:0,y:1}]);
 play(g,0,0,0,1);assert.equal(g.board[0].armor,2);
});
