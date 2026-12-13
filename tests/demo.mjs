import http from 'node:http';
import {readFileSync} from 'node:fs';
const layers=readFileSync(new URL('./layer-demo.html',import.meta.url));
const ads=readFileSync(new URL('./ad-demo.html',import.meta.url));
const server=http.createServer((req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.setHeader('Cache-Control','no-store');
  if(req.url==='/layers')return res.end(layers);
  if(req.url==='/placements')return res.end(ads);
  if(req.url==='/ads/demo.js'){
    res.setHeader('Content-Type','text/javascript; charset=utf-8');
    return res.end("document.querySelector('#network').textContent='廣告腳本已載入';");
  }
  const style='<style>body{margin:8vh auto;padding:20px;max-width:680px;color:#123144;font:17px/1.8 system-ui}button,a{color:white;background:#08655e;display:inline-block;padding:10px 18px;font:inherit;border:none;border-radius:10px;cursor:pointer;text-decoration:none}output{display:block;background:#e2f6f2;padding:16px;margin:14px 0}</style>';
  if(req.url!=='/')return res.end(style+'<h1>已開啟新視窗或分頁</h1>測試結束後可關閉此頁。');
  res.end('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>ClearBrowse 淨覽 測試</title>'+style+`
  <h1>ClearBrowse 淨覽 本機測試</h1>
  <a href="/layers">測試全頁廣告遮罩</a>
  <a href="/placements">測試頁面廣告</a>
  <p>先確認本站「攔截彈出視窗」已開啟，且「鎖定新分頁」已關閉。每次變更設定後，請重新整理此頁。</p>
  <h2>1. 測試程式開啟的彈窗</h2>
  <button onclick="check()">嘗試開啟視窗</button>
  <output id="result">等待測試</output>
  <p>加強與嚴格模式應阻擋。關閉「攔截彈出視窗」並重新整理，視窗應能開啟。開啟攔截後重整，再試一次。</p>
  <h2>2. 測試另開分頁</h2>
  <a href="/opened" target="_blank">一般連結</a>
  <form action="/opened" target="_blank" style="display:inline"><button>表單送出</button></form>
  <p>未放行時，使用一般左鍵點擊。加強模式應允許，嚴格模式應阻擋。瀏覽器或其他擴充功能也可能影響結果。</p>
  <h2>3. 先開空白視窗，再由程式導向本機頁面</h2>
  <button onclick="later()">測試按鈕開窗</button>
  <output id="late">等待測試</output>
  <p>開啟「鎖定新分頁」並重新整理後，此按鈕不應留下新視窗。測試後請解除鎖定。</p>
  <script>
  function check(){document.getElementById('result').textContent=window.open('/opened','_blank','popup,width=500,height=320')?'已開啟':'已阻擋'}
  function later(){
    const w=window.open('about:blank','_blank','popup,width=500,height=320');
    const out=document.getElementById('late');
    if(!w){out.textContent='已阻擋';return}
    setTimeout(()=>{if(!w.closed)w.location.href='/opened'},250);
    setTimeout(()=>{out.textContent=w.closed?'已關閉':'視窗仍開啟'},800);
  }
  </script></html>`);
});
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'));
