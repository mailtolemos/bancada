import { Directory, File, Paths } from "expo-file-system";
import { Image } from "react-native";

export type Cover = { id:string; country:string; name:string; source:string; date:string; uri:string; downloaded:number; url:string };
type Edition = Omit<Cover,"uri"|"downloaded">;
const folder = new Directory(Paths.cache,"press-v1");
const papers = [
  ["portugal","A Bola","a-bola"],["portugal","Record","record"],["portugal","O Jogo","o-jogo"],
  ["spain","Marca","jornal-marca"],["spain","AS","jornal-as"],["spain","Mundo Deportivo","mundo-deportivo"],
  ["italy","Tuttosport","tuttosport"],["france","L’Équipe","lequipe"]
];
const sources = [
  "https://www.vercapas.com/jornais/desportivos/",
  "https://www.tomorrowspapers.co.uk/",
  "https://www.gazzetta.it/",
  "https://www.corrieredellosport.it/edicola",
  "https://www.presseplus.de/Sport-Bild-Abo"
];

export function parseEditions(index:number, html:string):Edition[] {
  const result:Edition[]=[];
  if(index===0) {
    for(const [country,name,id] of papers) {
      const match=html.match(new RegExp("https://imgs[.]vercapas[.]com/covers/"+id+"/[0-9]{4}/th/"+id+"-([0-9]{4}-[0-9]{2}-[0-9]{2})-[a-z0-9]+[.]jpg"));
      if(match) result.push({country,name,id,date:match[1],url:match[0].replace("/th/","/"),source:"VerCapas"});
    }
  } else if(index===1) {
    const urls=new Set(html.match(/https:\/\/www\.tomorrowspapers\.co\.uk\/wp-content\/uploads\/\d{4}\/\d{2}\/\d{4}-\d{2}-\d{2}-[a-z0-9]+\.jpg/g));
    for(const url of [...urls].slice(0,12)) {
      const date=url.split("/").pop()!.slice(0,10);
      if(result.length && result[0].date!==date) continue;
      const n=result.length+1;
      result.push({country:"uk",name:"#"+n,id:"uk-"+n,date,url,source:"Tomorrow’s Papers Today"});
    }
  } else if(index===2) {
    const url=html.match(/alt="prima pagina"\s+data-src="(https:\/\/rcs-gds-production-api\.twipecloud\.net\/Preview\/\d+\/\d+\/\d+)"/i)?.[1];
    if(url) result.push({country:"italy",name:"La Gazzetta dello Sport",id:"gds",date:"",url,source:"Gazzetta.it"});
  } else if(index===3) {
    const url=html.match(/https:\/\/cdn\.corrieredellosport\.it\/next\/img\/edizioni\/cds\/prima-pagina-naz-810x1189\.jpg(?:\?time=\d+)?/)?.[0];
    if(url) result.push({country:"italy",name:"Corriere dello Sport",id:"cds",date:"",url,source:"Corriere dello Sport"});
  } else if(index===4) {
    const match=html.match(/https:\/\/cover\.presseplus\.eu\/Lightbox\/04186\/(\d{7})\/Sport_Bild_Abo\.jpg/);
    if(match) result.push({country:"germany",name:"Sport Bild",id:"sport-bild",date:match[1].slice(0,4)+" · #"+Number(match[1].slice(4)),url:match[0],source:"Presseplus"});
  }
  return result;
}

let saved:Record<string,Cover>={};
let active:Promise<void>|undefined;
const listeners=new Set<()=>void>();
const publish=()=>listeners.forEach(fn=>fn());
export function subscribeCovers(fn:()=>void) { listeners.add(fn); return ()=>{listeners.delete(fn)}; }
export function covers() { return Object.values(saved); }
export function busy() { return !!active; }

function restore() {
  folder.create({intermediates:true,idempotent:true});
  for(const file of folder.list()) {
    if(!(file instanceof File) || !file.name.endsWith(".json")) continue;
    try {
      const item:Cover=JSON.parse(file.textSync());
      const image=new File(folder,item.uri.split("/").pop()!);
      if(image.exists) saved[item.id]={...item,uri:image.uri};
    } catch { /* Retry this paper on the next sync. */ }
  }
  publish();
}

async function download(item:Edition,force:boolean) {
  const old=saved[item.id];
  if(old && old.date && item.date && item.date<old.date && item.id!=="sport-bild") return;
  if(!force && old?.url===item.url && new File(old.uri).exists) return;
  const file=new File(folder,item.id+"-"+Date.now()+".jpg");
  try {
    await File.downloadFileAsync(item.url,file);
    if(!file.size || file.size>12000000) throw Error("Invalid cover size");
    const {width,height}=await Image.getSize(file.uri);
    if(width<200 || height<width) throw Error("Invalid cover");
    const cover={...item,uri:file.uri,downloaded:Date.now()};
    new File(folder,item.id+".json").write(JSON.stringify(cover));
    saved[item.id]=cover;
    publish();
  } catch {
    if(file.exists) file.delete();
    return;
  }
  if(old && new File(old.uri).exists) new File(old.uri).delete();
}

let checked=0;
export function refreshCovers(force=false) {
  if(active) return active;
  const now=new Date();
  const interval=now.getHours()<12 ? 3600000 : 4*3600000;
  if(!force && now.toDateString()===new Date(checked).toDateString() && Date.now()-checked<interval) return Promise.resolve();
  active=Promise.resolve().then(async()=>{
    restore();
    const marker=new File(folder,"checked");
    if(!force && marker.exists) {
      const last=Number(marker.textSync());
      if(new Date(last).toDateString()===now.toDateString() && Date.now()-last<interval && covers().length) {checked=last;return;}
    }
    const queue:Edition[]=[];
    await Promise.allSettled(sources.map(async(url,index)=>{
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),12000);
      try {
        const response=await fetch(url,{signal:controller.signal});
        if(response.ok) {
          const editions=parseEditions(index,await response.text());
          if(editions.length) {
            const first=editions.shift()!;
            queue.push(...editions);
            await download(first,force);
          }
        }
      } finally {clearTimeout(timer);}
    }));
    const worker=async()=>{while(queue.length) await download(queue.shift()!,force).catch(()=>{});};
    await Promise.all([worker(),worker(),worker()]);
    checked=Date.now();
    if(new Set(covers().map(item=>item.country)).size===6) marker.write(String(checked));
    else checked=Date.now()-interval+300000;
  }).catch(()=>{}).finally(()=>{active=undefined;publish();});
  publish();
  return active;
}
