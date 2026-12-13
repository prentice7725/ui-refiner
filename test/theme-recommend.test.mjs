import test from 'node:test';
import assert from 'node:assert/strict';
import {tokens,trainLexicon,guessFamily,loadLexicon} from '../src/trade-guess.mjs';
import {rankThemes,themeProfiles,betweenThemes} from '../src/theme-recommend.mjs';

test('trade guess: Korean and Japanese are cut into character pairs, other scripts into words', () => {
 assert.deepEqual([...tokens('치과 진료 Dental care')].sort(),['care','dental','진료','치과']);
 assert.deepEqual([...tokens('予約する')],['予約','約す','する']);
 assert.equal(tokens('').size,0);
});

test('trade guess: a model trained on labelled pages ranks the family of an unseen page first', () => {
 const doc=(family,text)=>({family,tokens:tokens(text)});
 const docs=[];
 for(let i=0;i<6;i++){docs.push(doc('care',`치과 임플란트 진료시간 원장 예약 ${i}`),doc('shop',`장바구니 구매 배송 할인 상품 ${i}`),doc('place',`객실 예약 펜션 전망 바베큐 ${i}`));}
 const lex=trainLexicon(docs,{minDf:2});
 const r=guessFamily('임플란트 진료시간 안내',lex);
 assert.equal(r.ranked[0].name,'care');assert.ok(r.ranked[0].share>.5);assert.ok(r.hits>=2);
 assert.equal(guessFamily('장바구니에 담은 상품',lex).ranked[0].name,'shop');
 // The same seed gives the same lexicon.
 assert.deepEqual(trainLexicon(docs,{minDf:2}),lex);
});

const profile=(id,family,trades,photos,extra={})=>({id,family,archetype:'white quiet',country:'KR',sites:40,trades,familyTrades:{dental:.4,care:.3,ec:.5,food:.5},
 material:{photos,textLen:[500,1000,2000,3500,5500],navCount:[0,2,7,9,12]},ground:'#ffffff',...extra});
const PROFILES=[
 profile('care-white','care',{dental:.6,care:.1},[0,3,4,11,22]),
 profile('care-corporate','care',{dental:.2,care:.5},[3,7,11,24,35]),
 profile('care-dark','care',{dental:.4},[6,9,14,30,50],{ground:'#0b0e12',archetype:'dark cinematic'}),
 profile('shop-grid','shop',{ec:.8},[5,9,18,36,82])
];
const LEX={family:{classes:['care','shop'],bias:[0,0],weights:{치과:{0:3},상품:{1:3}}},trade:{classes:['dental','care','ec'],bias:[0,0,0],weights:{치과:{0:3},요양:{1:3},상품:{2:3}}}};
const page=(text,photos,extra={})=>({text,row:{photos,textLen:1800,navCount:7},brand:{colours:[{colour:'#ffd400',share:.5}],actions:{book:['예약']}},...extra});

test('recommend: family, trade and material decide; every other theme gets its reason', () => {
 const r=rankThemes(page('치과 치과 임플란트',2),PROFILES,LEX);
 assert.equal(r.recommended[0].theme,'care-white');
 assert.deepEqual(r.recommended.map(t=>t.theme),['care-white','care-corporate']);
 assert.ok(r.recommended[0].reasons.some(x=>/^trade: 60% of its sites are dental/.test(x)),r.recommended[0].reasons.join('\n'));
 assert.ok(r.recommended[0].reasons.some(x=>/^photographs: the page has 2, its sites 3–11 \(middle half\)$/.test(x)),r.recommended[0].reasons.join('\n'));
 // Images that did not load leave the photographs unmeasured: no theme is ruled out for them.
 const broken=rankThemes(page('치과 치과 임플란트',0,{images:{all:40,broken:40}}),PROFILES,LEX);
 assert.equal(broken.photosUnmeasured,'40 of 40 images did not load');
 assert.ok(broken.recommended.some(t=>t.theme==='care-dark'));
 assert.ok(broken.recommended[0].reasons.some(x=>/^photographs: not measured \(40 of 40 images did not load\)/.test(x)));
 // A yellow brand colour on white: a note, not a reason to leave the theme out.
 assert.ok(r.recommended[0].reasons.some(x=>/^brand colour #ffd400 is 1\.\d:1 on its ground #ffffff/.test(x)));
 const why=Object.fromEntries(r.others.map(t=>[t.theme,t.reason]));
 assert.match(why['care-dark'],/^needs photographs \(dark cinematic\): its sites carry 9–30, the page has 2/);
 assert.match(why['shop-grid'],/^serves shop; the page reads as care/);
});

test('recommend: a care home reads to the corporate theme; a named trade overrides the words; an unknown one is refused', () => {
 assert.equal(rankThemes(page('치과 요양 요양 요양',12),PROFILES,LEX).recommended[0].theme,'care-corporate');
 const named=rankThemes(page('상품 상품',4),PROFILES,LEX,{trade:'dental'});
 assert.equal(named.named,true);assert.equal(named.recommended[0].theme,'care-white');
 assert.throws(()=>rankThemes(page('',0),PROFILES,LEX,{trade:'bakery'}),/Unknown trade or family "bakery"/);
});

test('recommend: when every theme of the family needs photographs the page lacks, they are recommended on that condition', () => {
 const only=[profile('place-view','place',{inn:.6},[3,7,11,24,35],{archetype:'photo-led'}),profile('shop-grid','shop',{ec:.8},[5,9,18,36,82])];
 const lex={family:{classes:['place','shop'],bias:[0,0],weights:{객실:{0:3}}},trade:{classes:['inn','ec'],bias:[0,0],weights:{객실:{0:3}}}};
 const r=rankThemes(page('객실 객실',0),only,lex);
 assert.deepEqual(r.recommended.map(t=>t.theme),['place-view']);
 assert.equal(r.recommended[0].needsPhotos,true);
 assert.match(r.recommended[0].reasons[0],/^only with photographs: the page has 0; fetch credited stand-ins/);
});

test('recommend: the shipped lexicon and the themes\' measured cells load', async () => {
 const lex=loadLexicon();
 assert.equal(lex.family.classes.length,6);assert.ok(lex.trade.classes.includes('dental'));
 assert.equal(guessFamily('임플란트 치아교정 진료시간 의료진 소개 오시는 길',lex.family).ranked[0].name,'care');
 assert.equal(guessFamily('客室 温泉 お料理 ご予約 宿泊プラン アクセス',lex.family).ranked[0].name,'place');
 const profiles=await themeProfiles();
 assert.equal(profiles.length,14);
 assert.equal(profiles.find(t=>t.id==='care-white').sites,38,'the theme catalogue says 38 sites');
 assert.equal(profiles.find(t=>t.id==='creative-dark').ground,'#0a0a0a');
 assert.match(await betweenThemes('care'),/^`care-white` when people come for a treatment/);
});
