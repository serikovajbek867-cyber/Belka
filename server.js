'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const web=path.join(__dirname,'web');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.png':'image/png'};
async function main(){
 const {sqlStore}=await import('./server/store.mjs');
 const {roomHandler}=await import('./server/rooms.mjs');
 const base=process.env.BELKA_DATA_DIR||path.join(__dirname,'data');
 fs.mkdirSync(base,{recursive:true});
 const db=new DatabaseSync(path.join(base,'rooms.sqlite'));
 db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;');
 db.exec('BEGIN IMMEDIATE');
 try{
  if(!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='rooms'").get())db.exec(fs.readFileSync(path.join(__dirname,'drizzle/0000_rooms.sql'),'utf8'));
  db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e}
 const store=sqlStore({prepare(sql){return{bind(...args){const stmt=db.prepare(sql);return{first:()=>stmt.get(...args),run:()=>({meta:{changes:stmt.run(...args).changes}})}}}}});
 const api=roomHandler(store);
 const srv=http.createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost');
   if(url.pathname==='/api/room'){
    const parts=[];let bytes=0;for await(const c of req){bytes+=c.length;if(bytes>28000){res.writeHead(413);res.end();return}parts.push(c)}
    const host=req.headers.host||'localhost';const protocol=req.headers['x-forwarded-proto']?.split(',')[0]?.trim()==='https'?'https':'http';
    const args={method:req.method,headers:req.headers};if(!['GET','HEAD'].includes(req.method))args.body=Buffer.concat(parts);
    const response=await api(new Request(protocol+'://'+host+'/api/room',args));
    res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());return
   }
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end()}
   const pathname=decodeURIComponent(url.pathname),file=path.resolve(web,'.'+(pathname==='/'?'/index.html':pathname));
   if(!file.startsWith(web+path.sep)||!types[path.extname(file)]||!fs.existsSync(file)){res.writeHead(404);return res.end()}
   res.setHeader('Content-Type',types[path.extname(file)]);res.setHeader('Cache-Control','no-cache');
   if(req.method==='HEAD')return res.end();
   fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  }catch{if(!res.headersSent)res.writeHead(400);res.end()}
 });
 const idx=process.argv.indexOf('--port');const port=Number(idx>=0?process.argv[idx+1]:process.env.PORT||3000);
 srv.listen(port,'0.0.0.0',()=>console.log('Belka listening',srv.address().port));
}
main().catch(err=>{console.error(err);process.exitCode=1});
