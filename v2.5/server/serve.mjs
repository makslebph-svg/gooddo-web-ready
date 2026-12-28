import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {acceptLead,countDownload} from './leads.mjs';

const root=fileURLToPath(new URL('.',import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.webp':'image/webp','.jpg':'image/jpeg','.css':'text/css','.png':'image/png','.mp4':'video/mp4','.webm':'video/webm','.ttf':'font/ttf','.woff2':'font/woff2','.json':'application/json','.pdf':'application/pdf','.svg':'image/svg+xml','.txt':'text/plain','.xml':'application/xml','.ico':'image/x-icon','.vtt':'text/vtt'};
const host=process.env.HOST || '127.0.0.1';
const port=Number(process.env.PORT || 3225);
http.createServer(async (req,res)=>{
  let pathname;
  try {pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}
  catch {return res.writeHead(400).end()}
  if (pathname==='/api/leads') return acceptLead(req,res);
  if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end();
  if (pathname==='/') pathname='/index.html';
  const pdf=pathname==='/GoodDo_Presentation.pdf';
  if (!/^\/(?:(?:assets|covers|previews)\/[^\\:]+|[\w-]+\.(?:html|css|js)|stage\.jpg|route-media-manifest\.json|VERSION\.txt|robots\.txt|sitemap\.xml|GoodDo_Presentation\.pdf)$/.test(pathname)
      || pathname.split('/').some(part=>part.startsWith('.') || part.includes('\0'))) return res.writeHead(404).end();
  const file=path.resolve(root,'.'+pathname);
  const type=mime[path.extname(file)];
  if (!type || !file.startsWith(root)) return res.writeHead(404).end();
  try {
    const stat=await fs.promises.stat(file);
    if(!stat.isFile()) return res.writeHead(404).end();
    const headers={'Content-Type':type,'Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff'};
    if(pdf) headers['Content-Disposition']='attachment; filename="GoodDo_Presentation.pdf"';
    let start=0,end=stat.size-1;
    const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    if(range){
      start=Number(range[1]);
      if(range[2]) end=Math.min(Number(range[2]),end);
      if(start>end) return res.writeHead(416,{'Content-Range':'bytes */'+stat.size}).end();
      headers['Content-Range']=`bytes ${start}-${end}/${stat.size}`;
    }
    res.writeHead(range?206:200,{...headers,'Content-Length':end-start+1});
    if(req.method==='HEAD' || !stat.size) return res.end();
    if(pdf && start===0) res.once('finish',()=>{
      try {countDownload()} catch {console.error('Cannot count download')}
    });
    const stream=fs.createReadStream(file,{start,end});
    res.on('close',()=>stream.destroy());
    stream.on('error',()=>res.destroy()).pipe(res);
  } catch {res.writeHead(404).end()}
}).listen(port,host,()=>console.log(`GoodDo: http://${host}:${port}`));
