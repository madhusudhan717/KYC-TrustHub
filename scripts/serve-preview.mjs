import http from 'node:http';
import {readFile} from 'node:fs/promises';
const page=await readFile(new URL('../apps/web/public/preview.html',import.meta.url));
const port=Number(process.env.PREVIEW_PORT||4173);
http.createServer((req,res)=>{
  if(req.method==='GET'&&(req.url==='/'||req.url==='/preview.html')){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    return res.end(page);
  }
  res.writeHead(req.url==='/favicon.ico'?204:404);res.end();
}).listen(port,'127.0.0.1',()=>console.log('Open http://127.0.0.1:'+port+' (synthetic demo only)'));
