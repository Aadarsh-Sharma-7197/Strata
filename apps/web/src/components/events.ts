// No API keys or bearer tokens in URLs. Periodic version checks recover lost SSE events.
export function subscribe(url:string,workspace:string,onRefresh:()=>void,status:(live:boolean)=>void){
 let stopped=false,timer:ReturnType<typeof setTimeout>,attempt=0;
 const controller=new AbortController();
 async function run(){
 try{
 const r=await fetch(url+"?token=1",{cache:"no-store",signal:controller.signal});
 if(!r.ok)throw Error();
 const {token}=await r.json();
 if(typeof token!=="string")throw Error();
 const s=await fetch("https://main.realtime.ably.net/event-stream?channels="+encodeURIComponent("team:"+workspace)+"&v=1.2",{headers:{Authorization:"Bearer "+btoa(token),Accept:"text/event-stream"},signal:controller.signal,redirect:"error",referrerPolicy:"no-referrer"});
 if(!s.ok||!s.body||!s.headers.get("content-type")?.includes("text/event-stream"))throw Error();
 if(stopped)return;
 status(true);attempt=0;onRefresh();
 const reader=s.body.pipeThrough(new TextDecoderStream()).getReader();
 let pending="";
 while(!stopped){
 const {value,done}=await reader.read();if(done)break;
 pending+=value;
 const lines=pending.split("\n");pending=lines.pop()||"";
 for(const line of lines)if(line.startsWith("data:"))onRefresh()
 }
 }catch{/* reconnect with a new scoped token */}
 if(!stopped){status(false);timer=setTimeout(run,Math.min(60000,2000*2**attempt++))}
 }
 void run();
 return ()=>{stopped=true;controller.abort();clearTimeout(timer)}
}