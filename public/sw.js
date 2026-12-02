const VER="2f09a790a9", SHELL=["./", "index.html", "content.json", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"], VIDS=["videos/L1.mp4", "videos/L2.mp4", "videos/L3.mp4", "videos/L4.mp4", "videos/L5.mp4", "videos/L6.mp4", "videos/L7.mp4", "videos/L8.mp4"], CACHE="sd-"+VER;
async function tell(m){ (await self.clients.matchAll({includeUncontrolled:true})).forEach(c=>c.postMessage(m)); }
self.addEventListener("install",e=>{ e.waitUntil((async()=>{ const c=await caches.open(CACHE); await c.addAll(SHELL); })()); self.skipWaiting(); });
self.addEventListener("activate",e=>{ e.waitUntil((async()=>{
  for(const k of await caches.keys()) if(k.startsWith("sd-")&&k!==CACHE) await caches.delete(k);
  await self.clients.claim();
  const c=await caches.open(CACHE); let done=0;
  for(const v of VIDS){ try{ if(!(await c.match(v))){ const r=await fetch(v); if(r.ok) await c.put(v,r); } }catch(err){} done++; tell({t:"prog",done,total:VIDS.length}); }
  tell({t:"ready"});
})()); });
async function ranged(req,res){
  const range=req.headers.get("range"); if(!range) return res;
  const buf=await res.arrayBuffer(), m=/bytes=(\d*)-(\d*)/.exec(range), n=buf.byteLength;
  let a=m&&m[1]?+m[1]:0, b=m&&m[2]?+m[2]:n-1; if(!m||!m[1]&&m[2]){ a=n-(+m[2]); b=n-1; }
  b=Math.min(b,n-1);
  return new Response(buf.slice(a,b+1),{status:206,headers:{"Content-Type":res.headers.get("Content-Type")||"video/mp4","Content-Range":`bytes ${a}-${b}/${n}`,"Content-Length":String(b-a+1),"Accept-Ranges":"bytes"}});
}
self.addEventListener("fetch",e=>{
  const req=e.request; if(req.method!=="GET") return;
  const u=new URL(req.url);
  if(u.origin===location.origin){
    const path=u.pathname.slice(new URL(self.registration.scope).pathname.length)||"./";
    if(path.startsWith("videos/")){
      e.respondWith((async()=>{ const c=await caches.open(CACHE); let r=await c.match(path);
        if(!r){ try{ const f=await fetch(path); if(f.ok){ await c.put(path,f.clone()); r=f; } else return f; }catch(err){ return new Response("",{status:504}); } }
        return ranged(req,r); })()); return;
    }
    // app files: network first (so updates arrive), cache fallback offline
    e.respondWith((async()=>{ try{ const f=await fetch(req); const key=path==="./"?"./":path;
        if(f.ok&&!f.redirected&&f.type==="basic"&&(key==="content.json"||key==="index.html"||key==="./")){ const c=await caches.open(CACHE); c.put(key,f.clone()); return f; }
        if(!f.ok||f.redirected||f.type==="opaqueredirect"){ const c=await caches.open(CACHE); const hit=await c.match(key); if(hit&&req.mode!=="navigate") return hit; }
        return f; }
      catch(err){ const c=await caches.open(CACHE); return (await c.match(path==="./"?"./":path))||(await c.match("index.html"))||Response.error(); } })());
    return;
  }
  if(/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){
    e.respondWith((async()=>{ const c=await caches.open("sd-fonts"); const hit=await c.match(req); if(hit) return hit;
      try{ const f=await fetch(req); c.put(req,f.clone()); return f; }catch(err){ return Response.error(); } })());
  }
});
