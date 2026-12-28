import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const env = process.env;
const root = fileURLToPath(new URL('.', import.meta.url));
const dir = path.resolve(env.GOODDO_DATA || path.join(root, '../gooddo-data'));
if (dir === path.resolve(root) || dir.startsWith(root)) throw Error('Use a private GOODDO_DATA folder');
mkdirSync(dir, {recursive:true, mode:0o700});
const db = new DatabaseSync(path.join(dir, 'gooddo.sqlite'));
db.exec(`
  CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY, created INTEGER, name TEXT, phone TEXT, email TEXT, project TEXT,
    consent INTEGER, mailed INTEGER DEFAULT 0, notified INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS downloads (day TEXT PRIMARY KEY, total INTEGER);
`);
export function countDownload() {
  db.prepare("INSERT INTO downloads VALUES(date('now'),1) ON CONFLICT(day) DO UPDATE SET total=total+1").run();
}

const attempts = new Map();
const validEmail = /^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+)*@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
export async function acceptLead(req,res) {
  const respond = status => {
    res.writeHead(status, {'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify({ok:status===200}));
  };
  if (req.method !== 'POST') return respond(405);
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return respond(415);
  if (req.headers['sec-fetch-site']==='cross-site') return respond(403);
  const ip = env.TRUST_PROXY==='1' ? req.headers['x-real-ip'] || req.socket.remoteAddress : req.socket.remoteAddress;
  const now = Date.now();
  for (const [key,value] of attempts) if (value.until<=now) attempts.delete(key);
  const entry = attempts.get(ip) || {until: now+60000, count:0};
  attempts.set(ip,entry);
  if (++entry.count>8) return respond(429);
  let data;
  try {
    let size=0;
    const chunks=[];
    for await (const chunk of req) {
      size+=chunk.length;
      if (size>8192) return respond(413);
      chunks.push(chunk);
    }
    data=JSON.parse(Buffer.concat(chunks).toString());
  } catch {return respond(400)}
  if (!data || data.website || data.consent!=='yes') return respond(422);
  const {name,Phone:phone,email='',Project:project=''}=data;
  if (![name,phone,email,project].every(v=>typeof v==='string' && !/[\x00-\x1f]/.test(v))
      || !name.trim() || name.length>100 || !/^\+7\d{10}$/.test(phone) || project.length>500
      || (email && (email.length>254 || email.indexOf('@')>64 || !validEmail.test(email)))) return respond(422);
  try {
    const duplicate=db.prepare('SELECT id FROM leads WHERE created>? AND name=? AND phone=? AND email=? AND project=?').get(now-300000,name.trim(),phone,email,project);
    if (!duplicate) db.prepare('INSERT INTO leads(created,name,phone,email,project,consent) VALUES(?,?,?,?,?,1)').run(now,name.trim(),phone,email,project);
    respond(200);
    flush();
  } catch {respond(503)}
}

let smtp;
if (env.SMTP_HOST && env.MAIL_FROM && env.MAIL_TO) {
  const {default:mailer}=await import('nodemailer');
  const port=Number(env.SMTP_PORT || 465);
  smtp=mailer.createTransport({host:env.SMTP_HOST,port,secure:port===465,requireTLS:true,
    auth:env.SMTP_USER ? {user:env.SMTP_USER,pass:env.SMTP_PASS} : undefined});
}
const telegram=env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID;
let busy=false;
async function flush() {
  if (busy || (!smtp && !telegram)) return;
  busy=true;
  try {
    const queue=db.prepare('SELECT * FROM leads WHERE (? AND mailed=0) OR (? AND notified=0) ORDER BY id LIMIT 20').all(Number(!!smtp),Number(!!telegram));
    for(const row of queue){
      const text=['Заявка GoodDo №'+row.id,row.name,row.phone,row.email,row.project].filter(Boolean).join('\n');
      if (smtp && !row.mailed) {
        try {
          await smtp.sendMail({from:env.MAIL_FROM,to:env.MAIL_TO,subject:'Заявка GoodDo №'+row.id,text});
          db.prepare('UPDATE leads SET mailed=1 WHERE id=?').run(row.id);
        } catch {console.error('SMTP pending',row.id)}
      }
      if (telegram && !row.notified) {
        try {
          const response=await fetch('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/sendMessage',{
            method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({chat_id:env.TELEGRAM_CHAT_ID,text}),signal:AbortSignal.timeout(10000)
          });
          if (response.ok && (await response.json()).ok) db.prepare('UPDATE leads SET notified=1 WHERE id=?').run(row.id);
        } catch {console.error('Telegram pending',row.id)}
      }
    }
  } catch {console.error('Could not process notification queue')}
  finally {busy=false}
}
setInterval(flush,60000).unref();
flush();
