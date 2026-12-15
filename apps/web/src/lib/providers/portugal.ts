import type {Match,MatchDetail,MatchEvent,StandingRow,TeamRef} from "@bancada/core";
import {cached} from "../cache";

const competitions:Record<string,number>={"primeira-liga":73,"segunda-liga":74,"liga-3":7927,
  "premier-league":7,"la-liga":11,"serie-a":17,bundesliga:25,"ligue-1":35,
  "champions-league":572,"europa-league":573};
export const lower=(id:string)=>id==="segunda-liga"||id==="liga-3";
const offset=100000000;
type Club={id:number;name:string;symbolicName?:string;score?:number};
type Game={id:number;competitionId:number;homeCompetitor:Club;awayCompetitor:Club;startTime:string;
  roundNum?:number;statusText:string;statusGroup:number;gameTime?:number;venue?:{name:string};
  officials?:{name:string}[];members?:{id:number;name:string}[];
  events?:{competitorId:number;playerId:number;gameTime:number;addedTime?:number;eventType:{name:string;subTypeName?:string}}[]};
async function read<T>(path:string,params:string):Promise<T>{
  const r=await fetch("https://webws.365scores.com/web/"+path+"/?appTypeId=5&langId=1&"+params,
    {cache:"no-store",signal:AbortSignal.timeout(5500)});
  if(!r.ok) throw Error("365Scores "+r.status);
  return r.json();
}
function team(t:Club):TeamRef {
  return {id:offset+t.id,name:t.name,shortName:t.name,tla:t.symbolicName||t.name.slice(0,3).toUpperCase(),
    crest:"https://imagecache.365scores.com/image/upload/f_png,w_128,h_128,c_limit,q_auto:eco,dpr_2/Competitors/"+t.id};
}
function match(g:Game,leagueId:string):Match{
  const status:Match["status"]=/postpon/i.test(g.statusText)?"POSTPONED":/cancel/i.test(g.statusText)?"CANCELLED":
    /suspend|to be resumed|interrupt/i.test(g.statusText)?"SUSPENDED":g.statusGroup===4?"FINISHED":
    /half.?time|break/i.test(g.statusText)?"PAUSED":g.statusGroup===3?"IN_PLAY":"TIMED";
  const score=(t:Club)=>["TIMED","POSTPONED","CANCELLED"].includes(status)||t.score==null||t.score<0?null:t.score;
  return {id:offset+g.id,leagueId,home:team(g.homeCompetitor),away:team(g.awayCompetitor),utcDate:new Date(g.startTime).toISOString(),
    status,minute:status==="IN_PLAY"&&g.gameTime!=null?Math.floor(g.gameTime):null,matchday:g.roundNum??null,
    score:{home:score(g.homeCompetitor),away:score(g.awayCompetitor)},halfTimeScore:{home:null,away:null},
    venue:g.venue?.name??null,referee:g.officials?.[0]?.name??null};
}
const day=(n:number)=>new Date(Date.now()+86400000*n).toISOString().slice(0,10).split("-").reverse().join("/");
async function games(id:string){
  const c=competitions[id];
  return cached("pt:games:"+c,15000,async()=>{
    const r=await read<{games:Game[]}>("games","timezoneName=Europe%2FLisbon&competitions="+c+"&startDate="+day(-7)+"&endDate="+day(10));
    return r.games.filter(g=>g.competitionId===c&&g.homeCompetitor?.id&&g.awayCompetitor?.id);
  },0);
}
export async function fixtures(id:string){return (await games(id)).map(g=>match(g,id));}
async function game(id:number,c:number){
  const {game}=await read<{game:Game}>("game","gameId="+id);
  if(game.id!==id||game.competitionId!==c) throw Error("Fixture mismatch");
  return game;
}
export async function detail(id:number,league:string):Promise<MatchDetail>{
  const g=await game(id-offset,competitions[league]);
  const events:MatchEvent[]=[];
  for(const e of g.events??[]){
    const kind=e.eventType?.name,sub=e.eventType?.subTypeName??"";
    const type=kind==="Goal"?/own/i.test(sub)?"OWN_GOAL":/penalty/i.test(sub)?"PENALTY_GOAL":"GOAL":
      /red card/i.test(kind)?"RED":/yellow card/i.test(kind)?"YELLOW":kind==="Substitution"?"SUB":null;
    if(type) events.push({type,minute:Math.floor(e.gameTime),extraMinute:e.addedTime||null,teamId:offset+e.competitorId,
      player:e.playerId?g.members?.find(m=>m.id===e.playerId)?.name:null});
  }
  return {...match(g,league),events,lineups:null,stats:null,richness:"basic"};
}
type Row={groupNum?:number;competitor:Club;gamePlayed:number;gamesWon:number;gamesEven:number;gamesLost:number;points:number;for:number;against:number;position:number};
export async function standings(id:string){
  const {standings}=await read<{standings:{competitionId:number;groups?:{name:string;num:number}[];rows:Row[]}[]}>("standings","competitions="+competitions[id]);
  const s=standings.find(t=>t.competitionId===competitions[id]);
  if(!s) return [];
  return (s.groups?.length?s.groups:[{name:null,num:0}]).map(group=>({name:group.name,rows:s.rows.filter(r=>!group.num||r.groupNum===group.num)
    .map((r):StandingRow=>({position:r.position,team:team(r.competitor),playedGames:r.gamePlayed,won:r.gamesWon,draw:r.gamesEven,lost:r.gamesLost,
      points:r.points,goalsFor:r.for,goalsAgainst:r.against,goalDifference:r.for-r.against,form:null}))}));
}
const aliases:Record<string,string>={"fc famalicao":"famalicao","c.d. nacional":"nacional madeira","vitoria de guimaraes":"guimaraes",
  "estrela":"estrela da amadora","academico de viseu":"viseu","gil vicente":"gil vicente fc","braga":"sc braga","casa pia":"casa pia ac"};
function key(s:string){
  const n=s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const normalized=(aliases[n]??n).replace(/^fc | fc$/g,"");
  const extra:Record<string,string>={"paris saint-germain":"psg","tottenham hotspur":"tottenham","internazionale":"inter milan","atletico madrid":"atletico de madrid","olympique de marseille":"marseille"};
  return extra[normalized]??normalized;
}
export async function referee(m:Match){
  if(!competitions[m.leagueId]||lower(m.leagueId))return null;
  return cached("pt:ref:"+m.id,1800000,async()=>{
    const found=(await games(m.leagueId)).filter(g=>Math.abs(Date.parse(g.startTime)-Date.parse(m.utcDate))<3600000 &&
      key(g.homeCompetitor.name)===key(m.home.name)&&key(g.awayCompetitor.name)===key(m.away.name));
    if(found.length!==1) return null;
    return (await game(found[0].id,competitions[m.leagueId])).officials?.[0]?.name??null;
  },0);
}
