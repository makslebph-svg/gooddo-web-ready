import {copyFileSync,mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

function copyTree(from,to) {
  mkdirSync(to,{recursive:true});
  for (const item of readdirSync(from,{withFileTypes:true})) {
    const src=path.join(from,item.name), dest=path.join(to,item.name);
    if (item.isDirectory()) copyTree(src,dest);
    else if (item.isFile()) copyFileSync(src,dest);
  }
}
const source = fileURLToPath(new URL('../', import.meta.url));
const root = path.resolve(source,'..');
if (!process.argv[2]) throw Error('Specify a new deployment directory outside the repository');
const out = path.resolve(process.argv[2]);
if (!path.relative(root,out).startsWith('..'+path.sep) && !path.isAbsolute(path.relative(root,out))) {
  throw Error('The deployment directory must be outside the repository');
}
mkdirSync(out);
for (const entry of readdirSync(source,{withFileTypes:true})) {
  if (!entry.isFile()) continue;
  const from = path.join(source,entry.name);
  const dest = path.join(out,entry.name);
  if (!/\.(?:html|css|js|json)$/.test(entry.name)) {
    copyFileSync(from,dest);
    continue;
  }
  let body = readFileSync(from,'utf8')
    .replace(/\.\.\/(?:(?:v61|v63|v2\.1)\/)?assets\//g,'assets/')
    .replaceAll('../v2.4/covers/','covers/')
    .replaceAll('../GoodDo_Presentation.pdf','GoodDo_Presentation.pdf');
  if (['index.html','review.html'].includes(entry.name)) {
    body = body.replace('<head>','<head><meta name="gooddo-leads" content="/api/leads">');
  }
  writeFileSync(dest,body);
}
for (const file of ['serve.mjs','leads.mjs','package.json','package-lock.json']) {
  copyFileSync(path.join(source,'server',file),path.join(out,file));
}
copyTree(path.join(source,'previews'),path.join(out,'previews'));
copyTree(path.join(root,'v2.4/covers'),path.join(out,'covers'));
const assets = path.join(out,'assets');
copyTree(path.join(root,'v61/assets'),assets);
copyTree(path.join(root,'v63/assets/route-v27'),path.join(assets,'route-v27'));
for (const clip of readdirSync(path.join(root,'assets/route-v27')).filter(name=>name.endsWith('.mp4'))) {
  const file=path.join('assets/route-v27',clip);
  copyFileSync(path.join(root,file),path.join(out,file));
}
for (const file of ['GoodDo_Presentation.pdf','assets/case-media/showreel-2025.mp4']) {
  copyFileSync(path.join(root,file),path.join(out,file));
}
copyFileSync(path.join(root,'v2.1/assets/favicon.svg'),path.join(assets,'favicon.svg'));
writeFileSync(path.join(out,'START.cmd'),'@echo off\r\ncd /d "%~dp0"\r\nset "PORT=3225"\r\nnode serve.mjs\r\npause\r\n');
console.log(out);
