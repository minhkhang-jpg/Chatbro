<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content">
<title>MikaChat</title>
<meta name="apple-mobile-web-app-title" content="MikaChat">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#0B1020">
<link rel="icon" href="/icon-192.png">
<link rel="apple-touch-icon" href="/icon-192.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=swap">
<style>
:root{
  --bg:#0B1020;--panel:#131B30;--card:#1A2440;--card2:#222F52;--line:#2A3658;
  --t:#EEF2FF;--m:#8C97B8;--a:#3B6BFF;--a2:#5B86FF;--them:#1C2746;--me:#3B6BFF;
  --hot:#F5C542;--hotT:#3D2A00;--bad:#F87171;--mint:#5EEAD4;--ok:#4ADE80;
  --font:"Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  --ease:cubic-bezier(.22,1,.36,1);--shadow:0 10px 30px rgba(0,0,0,.35)
}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{height:100%;margin:0}
body{background:var(--bg);color:var(--t);font:400 15.5px/1.48 var(--font);overscroll-behavior:none;-webkit-font-smoothing:antialiased}
#app{height:100%;max-width:520px;margin:0 auto;display:flex;flex-direction:column;background:var(--bg);padding-top:env(safe-area-inset-top);position:relative}
.scr{flex:1;display:flex;flex-direction:column;min-height:0}
.main{flex:1;min-height:0;display:flex;flex-direction:column}
button,.cv{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation}
button{border:0;background:none;transition:transform .14s var(--ease),opacity .2s,background-color .2s}
button:active{transform:scale(.96)}
button:disabled{opacity:.5}
:focus-visible{outline:2px solid var(--a2);outline-offset:2px;border-radius:10px}
.i{display:inline-grid;place-items:center;line-height:0}
.i svg{display:block}
.btn{background:linear-gradient(135deg,var(--a2),var(--a));color:#fff;padding:13px 18px;border-radius:14px;font-weight:600;font-size:15px;width:100%;box-shadow:0 6px 18px rgba(59,107,255,.3);transition:transform .14s var(--ease),box-shadow .25s,filter .2s}
.btn:hover{filter:brightness(1.06)}
.btn.s{background:var(--card2);color:var(--t);box-shadow:none;border:1px solid var(--line)}
.lnk{color:var(--a2);font-weight:600;padding:8px 4px;text-align:left}
.ic{width:40px;height:40px;border-radius:999px;display:grid;place-items:center;color:var(--t)}
.ic:hover{background:var(--card)}
input,textarea,select{font:inherit;font-size:15.5px;color:var(--t);background:var(--panel);border:1.5px solid var(--line);border-radius:14px;padding:12px 15px;width:100%;outline:none;transition:border-color .2s,box-shadow .2s}
input:focus,textarea:focus,select:focus{border-color:var(--a2);box-shadow:0 0 0 4px rgba(91,134,255,.18)}
::placeholder{color:var(--m);opacity:.85}
.err{color:var(--bad);font-size:13.5px;font-weight:500;min-height:20px}
.sub{color:var(--m);font-size:14px}
.hide{display:none!important}
.center{margin:auto;width:min(390px,100% - 36px);display:flex;flex-direction:column;gap:12px;padding:28px 0}
.center h1{margin:0;font-size:32px;font-weight:800;letter-spacing:-.03em;line-height:1.12}
.mark{width:62px;height:62px;margin-bottom:6px;border-radius:22%}
.hdr{display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--bg);position:relative;z-index:2}
.hdr h1{font-size:16.5px;font-weight:700;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hdr .tt{flex:1;min-width:0}
.hdr .tt small{display:block;color:var(--m);font-size:12px;font-weight:500}
.hdr.chatbar{background:var(--panel);border-bottom:1px solid var(--line)}
.hdr.big{padding:18px 16px 8px}
.hdr.big h1{font-size:26px;font-weight:800;letter-spacing:-.03em;flex:1}
.av{width:var(--s,50px);height:var(--s,50px);border-radius:999px;display:grid;place-items:center;font-weight:700;font-size:calc(var(--s,50px)*.36);flex:none;user-select:none}
.av.grp{border-radius:30%}
.a0{background:#223062;color:#A9BCFF}.a1{background:#4A3510;color:#FFD27A}.a2{background:#17402F;color:#8EE3B8}
.a3{background:#4A1E29;color:#FFA9B8}.a4{background:#34265E;color:#CDB6FF}.a5{background:#12404A;color:#8FDDEB}
.w0{color:#A9BCFF}.w1{color:#FFD27A}.w2{color:#8EE3B8}.w3{color:#FFA9B8}.w4{color:#CDB6FF}.w5{color:#8FDDEB}
.sbox{padding:4px 14px 10px}
.sbox input{border-radius:999px;background:var(--panel);padding:11px 18px}
.stories{display:flex;gap:12px;overflow-x:auto;padding:6px 14px 12px;scrollbar-width:none}
.stories::-webkit-scrollbar{display:none}
.story{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:12px;color:var(--m);font-weight:600;min-width:72px}
.note{background:var(--card2);color:var(--t);border:1px solid var(--line);border-radius:14px 14px 14px 4px;padding:6px 10px;font-size:12px;font-weight:600;max-width:96px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:2px}
.note.empty{color:var(--m);font-weight:500;border-style:dashed}
.note-space{height:26px}
.avwrap{position:relative;display:inline-block}
.plus{position:absolute;right:-2px;bottom:-2px;width:20px;height:20px;border-radius:50%;background:var(--a2);color:#fff;font-size:15px;font-weight:700;display:grid;place-items:center;border:2px solid var(--bg);line-height:1}
#convs{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:4px 12px 20px;display:flex;flex-direction:column;gap:8px}
.cv{display:flex;gap:13px;padding:12px 14px;align-items:center;border-radius:18px;background:var(--card);border:1px solid transparent;text-align:left;width:100%;transition:background-color .2s,transform .18s var(--ease)}
.cv:active{background:var(--card2);transform:scale(.985)}
.cv.un{border-color:rgba(59,107,255,.45)}
.cv .b{flex:1;min-width:0}
.cv .n{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.cv .nm{font-weight:700;font-size:15.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cv .tm{color:var(--m);font-size:12px;flex:none}
.cv .p{color:var(--m);font-size:13.8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1}
.cv.un .p{color:var(--t);font-weight:600}
.cv .r{display:flex;align-items:center;gap:8px;margin-top:3px}
.bd{background:var(--hot);color:var(--hotT);border-radius:999px;font-size:11.5px;font-weight:700;min-width:21px;height:21px;padding:0 7px;display:grid;place-items:center;flex:none}
.empty{display:flex;flex-direction:column;align-items:flex-start;gap:10px;padding:36px 22px}
.empty h2{margin:6px 0 0;font-size:21px}
.empty p{margin:0;color:var(--m)}
.tabs{display:flex;justify-content:space-around;padding:6px 4px calc(8px + env(safe-area-inset-bottom));background:var(--panel);border-top:1px solid var(--line)}
.tab{display:flex;flex-direction:column;align-items:center;gap:3px;color:var(--m);font-size:10.5px;font-weight:600;flex:1;padding:4px 0;transition:color .2s;min-width:0}
.tab span:last-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.tab.on{color:var(--a2)}
.tab .i{transition:transform .25s var(--ease)}
.tab.on .i{transform:translateY(-2px)}
.gcards{display:flex;flex-direction:column;gap:12px;padding:6px 14px}
.gcard{border-radius:22px;padding:20px 18px;color:#fff;text-align:left;display:flex;flex-direction:column;gap:4px;box-shadow:var(--shadow);min-height:104px;justify-content:flex-end;transition:transform .2s var(--ease),box-shadow .25s}
.gcard:active{transform:scale(.97)}
.gcard b{font-size:22px;font-weight:800}
.gcard span{font-size:13px;opacity:.85}
.gbody{padding:12px 14px 24px;display:flex;flex-direction:column;gap:10px;overflow-y:auto;flex:1}
.bot{background:var(--card);border-left:4px solid var(--a2);border-radius:16px;padding:12px 14px}
.bot b{display:block;color:var(--mint);font-size:14px;margin-bottom:2px}
.panel{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px;display:flex;flex-direction:column;align-items:center;gap:6px}
.dice{display:flex;gap:18px;font-size:44px;font-weight:800;justify-content:center;flex-wrap:wrap}
.cards{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;min-height:86px}
.card{width:58px;height:82px;border-radius:10px;background:#F8FAFF;color:#111827;display:grid;place-items:center;font-weight:800;font-size:20px;box-shadow:var(--shadow)}
.card.red{color:#DC2626}
.card.back{background:linear-gradient(135deg,#3B6BFF,#1E3170);color:transparent}
.reel{display:flex;gap:10px;justify-content:center}
.reel span{width:64px;height:64px;border-radius:14px;background:#F8FAFF;display:grid;place-items:center;font-size:34px;box-shadow:var(--shadow)}
.gold{color:var(--hot);font-size:14px;font-weight:600;text-align:center}
.row{display:flex;gap:8px}
.row>*{flex:1}
.opt{padding:14px 8px;border-radius:14px;background:var(--card2);border:1px solid var(--line);color:var(--t);font-weight:600;font-size:14px;transition:background-color .2s,border-color .2s,transform .14s var(--ease)}
.opt.on{border-color:var(--a2);background:#1E3170}
.lbl{color:var(--m);font-weight:700;font-size:13px;margin-top:4px}
.chips{display:flex;gap:8px;flex-wrap:wrap}
.chip{background:var(--card);border:1px solid var(--line);color:var(--t);border-radius:999px;padding:7px 13px;font-size:13px;font-weight:600;white-space:nowrap}
.match{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:10px}
.match .when{color:var(--m);font-size:12.5px}
.match .teams{font-weight:800;font-size:17px}
.wlist{display:flex;flex-direction:column;gap:8px}
.wrow{background:var(--card);border-radius:16px;padding:12px 14px;display:flex;justify-content:space-between;gap:10px;align-items:center}
.wrow small{color:var(--m);display:block;font-size:12px}
.bal{background:linear-gradient(135deg,#0E7A63,#0B4A3C);border-radius:22px;padding:20px;color:#fff;box-shadow:var(--shadow)}
.bal b{display:block;font-size:30px;margin-top:4px}

/* Khung LIVE DEALER kiểu sảnh phát bài trên web */
.dealer-box{
  width:100%;border-radius:18px;overflow:hidden;border:1px solid var(--line);
  background:radial-gradient(circle at 50% 25%,#2d3e6f,#11172a 72%);
  position:relative;display:flex;flex-direction:column;align-items:center
}
.dealer-hud{
  position:absolute;top:10px;left:10px;right:10px;display:flex;
  justify-content:space-between;align-items:center;z-index:2;pointer-events:none
}
.live-pill{
  display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;
  background:rgba(225,29,72,.92);color:#fff;font-size:11px;font-weight:800;letter-spacing:.03em
}
.live-pill i{width:6px;height:6px;border-radius:50%;background:#fff;animation:blink 1s infinite}
@keyframes blink{50%{opacity:.25}}
.dealer-view{padding:3px 8px;border-radius:999px;background:rgba(0,0,0,.45);font-size:11px;color:#e2e8f0;font-weight:600}
.dealer-stage{width:100%;height:164px;display:flex;justify-content:center;align-items:flex-end;position:relative}
.dealer-stage svg.busy .arm-l{animation:dealL .42s ease-in-out infinite alternate}
.dealer-stage svg.busy .arm-r{animation:dealR .42s ease-in-out infinite alternate}
@keyframes dealL{from{transform:rotate(0deg)}to{transform:rotate(-16deg)}}
@keyframes dealR{from{transform:rotate(0deg)}to{transform:rotate(16deg)}}
.dealer-table{
  width:100%;padding:9px 14px;background:linear-gradient(180deg,#0f4c3a,#092f24);
  border-top:2px solid #f5c542;display:flex;justify-content:space-between;align-items:center;gap:8px
}
.dealer-table b{color:#fde68a;font-size:13px}
.dealer-table small{color:#d1fae5;font-size:12px;text-align:right;flex:1}

/* Khung sân đấu mô phỏng bóng đá trực tiếp */
.pitch-box{
  width:100%;border-radius:18px;overflow:hidden;border:1px solid var(--line);
  background:#091812;position:relative;box-shadow:var(--shadow)
}
.pitch-canvas{width:100%;height:190px;display:block;background:#0e4a28}
.pitch-hud{
  display:flex;justify-content:space-between;align-items:center;
  padding:9px 13px;background:#0d172c;font-size:12.5px;font-weight:700;gap:8px
}

/* Mini-game kiếm tiền */
.earn-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.earn-card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px;text-align:left;display:flex;flex-direction:column;gap:6px}
.earn-card b{font-size:15px}
.earn-card small{color:var(--m);font-size:12.5px}
.earn-tag{align-self:flex-start;background:rgba(74,222,128,.14);color:var(--ok);border-radius:999px;padding:3px 9px;font-size:11.5px;font-weight:700}

.sugg{display:none;flex-direction:column;gap:4px;max-height:280px;overflow-y:auto;padding:6px;border-radius:16px;background:var(--card);border:1px solid var(--line);-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
.sugg.open{display:flex;animation:suggIn .22s var(--ease) both}
@keyframes suggIn{from{opacity:0;transform:translateY(-6px) scale(.98)}to{opacity:1;transform:none}}
.sugg-item{display:flex;align-items:center;gap:12px;padding:9px 10px;border-radius:12px;text-align:left;width:100%;animation:itemIn .28s var(--ease) both;transition:background-color .15s,transform .14s var(--ease)}
.sugg-item:hover,.sugg-item:active{background:var(--card2)}
.sugg-item:active{transform:scale(.98)}
@keyframes itemIn{from{opacity:0;transform:translateX(-8px)}to{opacity:1;transform:none}}
.sugg-txt{display:flex;flex-direction:column;min-width:0}
.sugg-txt b{font-size:15px;font-weight:700}
.sugg-txt small{color:var(--m);font-size:12.5px}
.sugg-empty{padding:12px;color:var(--m);font-size:13.5px;text-align:center}
.profile{display:flex;flex-direction:column;align-items:center;gap:6px;padding:18px 14px 10px}
.profile .list{width:100%;display:flex;flex-direction:column;gap:8px;margin-top:10px}
.reply-bar{display:flex;align-items:center;gap:10px;padding:8px 14px;background:var(--panel);border-top:1px solid var(--line)}
.reply-bar .reply-info{flex:1;min-width:0;border-left:3px solid var(--a2);padding-left:9px;font-size:12.5px;overflow:hidden}
.reply-bar .reply-title{font-weight:700;color:var(--a2)}
.reply-bar .reply-content{color:var(--m);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.reply-bar button{width:32px;height:32px;border-radius:999px;background:var(--card);flex:none}
.quick-cmds{display:flex;gap:6px;overflow-x:auto;padding:6px 12px 2px;scrollbar-width:none;flex:none}
.qcmd{border:1px solid var(--line);background:var(--card);color:var(--t);border-radius:999px;padding:5px 11px;font-size:12px;font-weight:600;white-space:nowrap}
#msgs{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:12px 14px 10px;display:flex;flex-direction:column;gap:3px;background:var(--bg)}
.day{align-self:center;font-size:11.5px;font-weight:600;color:var(--m);background:var(--card);padding:3px 12px;border-radius:999px;margin:12px 0 6px}
.who{font-size:12px;font-weight:600;margin:8px 10px 2px}
.m{display:flow-root;max-width:80%;padding:9px 14px 8px;border-radius:20px;background:var(--them);align-self:flex-start;overflow-wrap:anywhere;white-space:pre-wrap;line-height:1.45;animation:pop .24s var(--ease) backwards;transform-origin:0 100%}
.m.first{margin-top:6px}
.m.me{background:linear-gradient(145deg,var(--a2),var(--me));align-self:flex-end;transform-origin:100% 100%}
.m:not(.me){border-top-left-radius:8px;border-bottom-left-radius:8px}.m.me{border-top-right-radius:8px;border-bottom-right-radius:8px}
.m.first:not(.me){border-top-left-radius:20px}.m.first.me{border-top-right-radius:20px}
.m.tail:not(.me){border-bottom-left-radius:6px}.m.tail.me{border-bottom-right-radius:6px}
.m.bot-card{max-width:92%;background:var(--card);border-left:4px solid var(--a2)}
.card-tag{display:inline-flex;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;margin-bottom:6px;background:var(--card2);color:var(--a2)}
.m .t{float:right;margin:8px 0 -2px 12px;font-size:11px;opacity:.6;white-space:nowrap}
.m img{display:block;max-width:100%;max-height:340px;border-radius:14px;margin:-4px -8px 6px;width:calc(100% + 16px);object-fit:cover;cursor:zoom-in}
.m.pic{padding:4px 4px 6px}.m.pic img{margin:0 0 3px;width:100%}.m.pic .t{margin:0 8px 0 0}
.m video{display:block;width:100%;max-width:340px;border-radius:13px;margin:2px 0 6px;background:#000}
.m.recalled{font-style:italic;color:var(--m);background:var(--card);box-shadow:none}
.m.old{animation:none}.m.pending{opacity:.6}
.m .reply-preview{display:block;border-left:3px solid var(--a2);padding:5px 9px;margin:0 0 7px;border-radius:8px;background:rgba(255,255,255,.06);font-size:12px;cursor:pointer}
.m .actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:4px 12px;clear:both;padding-top:6px;margin-top:4px;border-top:1px solid rgba(255,255,255,.08)}
.m .actions button{font-size:11.5px;font-weight:600;color:inherit;opacity:.75;padding:2px 0}
@keyframes pop{from{opacity:0;transform:translate3d(0,8px,0) scale(.96)}to{opacity:1;transform:none}}
.typing{height:22px;padding:0 18px 2px;font-size:12.5px;color:var(--m)}
.bar{display:flex;gap:6px;padding:8px 10px calc(10px + env(safe-area-inset-bottom));background:var(--panel);align-items:flex-end}
.field{flex:1;min-width:0;display:flex;align-items:flex-end;background:var(--card);border:1.5px solid var(--line);border-radius:24px;padding:2px 6px}
.field textarea{border:0;background:none;border-radius:0;resize:none;max-height:120px;padding:10px 6px;line-height:1.35;min-width:0}
.field .ic{width:35px;height:38px;color:var(--m);flex:none}
.send{width:46px;height:46px;border-radius:999px;background:linear-gradient(135deg,var(--a2),var(--a));color:#fff;display:grid;place-items:center;flex:none}
.send.idle{background:var(--card2);color:var(--m);transform:scale(.92)}
.sheet{position:fixed;inset:0;background:rgba(5,8,16,.6);display:flex;align-items:flex-end;justify-content:center;z-index:5;animation:fade .18s ease-out both;transition:opacity .16s}
.sheet>div{background:var(--panel);width:min(520px,100%);border-radius:26px 26px 0 0;padding:10px 20px calc(22px + env(safe-area-inset-bottom));max-height:90vh;overflow-y:auto;display:flex;flex-direction:column;gap:11px;border-top:1px solid var(--line);animation:sheetUp .3s var(--ease) both}
.sheet h2{margin:2px 0 0;font-size:21px;font-weight:800}
.grab{width:38px;height:4.5px;border-radius:9px;background:var(--line);align-self:center;margin-bottom:4px}
.lb{position:fixed;inset:0;background:rgba(0,0,0,.92);display:grid;place-items:center;z-index:9}
.lb img{max-width:96%;max-height:92%;border-radius:10px}
.banner{display:flex;gap:12px;align-items:center;margin:2px 14px 8px;padding:11px 14px;border-radius:16px;background:var(--card);border:1px solid var(--line);font-size:13.8px;font-weight:500}
.banner button{margin-left:auto;background:var(--a);color:#fff;border-radius:999px;padding:7px 14px;font-weight:600;font-size:13px}
.scr.fwd{animation:scrIn .3s var(--ease) backwards}
@keyframes scrIn{from{opacity:0;transform:translate3d(24px,0,0)}to{opacity:1;transform:none}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes sheetUp{from{transform:translate3d(0,100%,0)}to{transform:none}}
@media(prefers-reduced-motion:reduce){*,*:before,*:after{animation-duration:.01ms!important;transition-duration:.01ms!important}}
</style>
</head>
<body>
<div id="app"></div>
<div id="splash" style="position:fixed;inset:0;z-index:99;background:#0a0c18;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;transition:opacity .38s">
  <img src="/logo.png" alt="" style="width:150px;height:150px" onerror="this.style.display='none'">
  <div style="margin-top:6px;font-weight:800;font-size:28px">MikaChat</div>
</div>
<script>setTimeout(()=>{const e=document.getElementById('splash');if(!e)return;e.style.opacity=0;e.style.pointerEvents='none';setTimeout(()=>e.remove(),380)},1800)</script>

<script>
const $=(s,r=document)=>r.querySelector(s);
const E=(tag,props={},...kids)=>{
  const e=document.createElement(tag);
  for(const k in props){
    const v=props[k];
    if(v===false||v===null||v===undefined)continue;
    if(k==='class')e.className=v;
    else if(k.startsWith('on'))e[k]=v;
    else e.setAttribute(k,v===true?'':v)
  }
  kids.flat().forEach(c=>{if(c!==null&&c!==undefined&&c!==false&&c!=='')e.append(c)});
  return e
};
const fmt=n=>Number(n||0).toLocaleString('vi-VN');
const rnd=n=>Math.floor(Math.random()*n);
const pad=x=>('0'+x).slice(-2);
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};

/* ---------- Điểm chơi trên máy & Ví ---------- */
const balance=()=>+(localStorage.getItem('song:'+S.me?.id)||0);
const setBalance=v=>localStorage.setItem('song:'+S.me?.id,String(Math.max(0,Math.floor(v))));
const viAdj=()=>+(localStorage.getItem('vi:'+S.me?.id)||0);
const viChange=d=>localStorage.setItem('vi:'+S.me?.id,String(viAdj()+d));
const viNow=()=>S.wallet==null?null:S.wallet+viAdj();
const betLog=()=>{try{return JSON.parse(localStorage.getItem('bets')||'[]')}catch(e){return[]}};
const logBet=b=>{const a=betLog();a.unshift(b);localStorage.setItem('bets',JSON.stringify(a.slice(0,80)))};
const settleBet=(game,label,delta,returned)=>{
  if(returned)setBalance(balance()+returned);
  logBet({game,label,delta,t:Date.now()})
};

let S={
  token:localStorage.getItem('tok'),me:null,convs:[],cur:null,msgs:[],ws:null,
  users:{},nicknames:{},pid:0,loadingOlder:false,hasOlder:true,
  nodes:new Map(),replyDraft:null,q:'',draft:null,
  tab:'chat',hallKey:null,body:null,wallet:null
};
const app=$('#app');
const SV=(d,w)=>`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="${w||2}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON={
  back:SV('<path d="M15 5l-7 7 7 7"/>'),
  plus:SV('<path d="M12 5v14M5 12h14"/>',2.4),
  send:SV('<path d="M12 19V6M6.5 11.5L12 6l5.5 5.5"/>',2.6),
  image:SV('<rect x="3.5" y="4.5" width="17" height="15" rx="3.5"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5"/>',1.9),
  video:SV('<rect x="3" y="5" width="13" height="14" rx="3"/><path d="m16 10 5-3v10l-5-3"/>',1.9),
  chat:SV('<path d="M4 5.5h16v10H9l-5 4v-14z"/>'),
  grid:SV('<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>'),
  wallet:SV('<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 14.5h2"/>'),
  bag:SV('<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 016 0v2"/>'),
  coin:SV('<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.5 10.5h5M9.5 13.5h5"/>'),
  user:SV('<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20c1.3-3.5 4-5 7.5-5s6.2 1.5 7.5 5"/>')
};
const ic=n=>{const s=E('span',{class:'i'});s.innerHTML=ICON[n];return s};
const mark=()=>E('img',{class:'mark',src:'/logo.png',alt:'',onerror:function(){this.style.display='none'}});
const initials=n=>(n||'?').trim().split(/\s+/).slice(-2).map(w=>w[0]).join('').toUpperCase();
const hue=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return h%6};
const avatar=(name,group,size,url)=>E('div',{class:'av a'+hue(name)+(group?' grp':''),style:size?`--s:${size}px`:''},
  url?E('img',{src:url,alt:'',style:'width:100%;height:100%;object-fit:cover;border-radius:inherit'}):initials(name));
const otherOf=c=>c.type==='group'?null:(c.members||[]).find(m=>Number(m.id)!==Number(S.me.id));
const picOf=c=>otherOf(c)?.avatar;

/* Khung LIVE DEALER kiểu sảnh phát bài trên web */
function dealerBox(name,role,busy,line){
  const viewers=120+((name||'').length*17);
  const stage=E('div',{class:'dealer-stage'});
  stage.innerHTML=`<svg class="${busy?'busy':''}" viewBox="0 0 260 160" width="260" height="160">
    <defs>
      <linearGradient id="bgLight" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#3b4d8a" stop-opacity=".45"/>
        <stop offset="100%" stop-color="#0b1020" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="dress" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f43f5e"/>
        <stop offset="100%" stop-color="#881337"/>
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="260" height="160" fill="url(#bgLight)"/>
    <ellipse cx="130" cy="48" rx="70" ry="38" fill="#5eead4" opacity=".08"/>
    <path d="M98 62c0-26 14-42 32-42s32 16 32 42v36h-64z" fill="#1e1120"/>
    <rect x="122" y="74" width="16" height="18" rx="6" fill="#ffd6c2"/>
    <path d="M84 160c4-46 22-72 46-72s42 26 46 72z" fill="url(#dress)"/>
    <path d="M114 88l16 30 16-30" fill="#fff"/>
    <path d="M126 98l4 10 4-10z" fill="#111827"/>
    <ellipse cx="130" cy="54" rx="20" ry="23" fill="#ffd6c2"/>
    <path d="M108 50c2-18 10-28 22-28s20 10 22 28c-6-10-14-15-22-15s-16 5-22 15z" fill="#2a1628"/>
    <circle cx="122" cy="55" r="2.2" fill="#1f2937"/>
    <circle cx="138" cy="55" r="2.2" fill="#1f2937"/>
    <path d="M124 66c3.5 3.2 8.5 3.2 12 0" fill="none" stroke="#be185d" stroke-width="2.2" stroke-linecap="round"/>
    <g class="arm-l" style="transform-origin:95px 118px">
      <path d="M95 118l-16 30h16l12-26z" fill="#ffd6c2"/>
      <rect x="64" y="136" width="22" height="30" rx="4" fill="#f8fafc" stroke="#cbd5e1" transform="rotate(-14 75 151)"/>
    </g>
    <g class="arm-r" style="transform-origin:165px 118px">
      <path d="M165 118l16 30h-16l-12-26z" fill="#ffd6c2"/>
      <rect x="174" y="136" width="22" height="30" rx="4" fill="#f8fafc" stroke="#cbd5e1" transform="rotate(14 185 151)"/>
    </g>
    <rect x="16" y="148" width="228" height="14" rx="7" fill="#0f5132" stroke="#f5c542" stroke-width="1.5"/>
  </svg>`;
  return E('div',{class:'dealer-box'},
    E('div',{class:'dealer-hud'},
      E('span',{class:'live-pill'},E('i'),'LIVE'),
      E('span',{class:'dealer-view'},`👁 ${viewers}`)
    ),
    stage,
    E('div',{class:'dealer-table'},
      E('b',{},`${name||'Mika Linh'} · ${role||'Chia bài'}`),
      E('small',{},line||(busy?'Đang chia bài / lắc bát...':'Mời bạn đặt cược'))
    )
  )
}

/* ---------- Thanh tab (thêm Kiếm tiền cạnh Sàn) ---------- */
const TABS=[['chat','Tin nhắn'],['lobby','Sòng'],['wallet','Ngân hàng'],['shop','Sàn'],['earn','Kiếm tiền'],['me','Hồ sơ']];
function tabsBar(active){
  return E('nav',{class:'tabs'},TABS.map(([k,l])=>{
    const b=E('button',{class:'tab'+(k===active?' on':''),onclick:()=>mainUI(k)});
    const iconName=k==='chat'?'chat':k==='lobby'?'grid':k==='wallet'?'wallet':k==='shop'?'bag':k==='earn'?'coin':'user';
    b.append(ic(iconName),E('span',{},l));
    return b
  }))
}
function mainUI(tab='chat'){
  S.cur=null;S.replyDraft=null;S.msgs=[];S.nodes=new Map();S.loadingOlder=false;S.hasOlder=true;S.hallKey=null;S.tab=tab;
  if(tab==='wallet')S.wallet=null;
  history.replaceState(null,'','#');
  const body=tab==='lobby'?E('div',{style:'flex:1;min-height:0;overflow-y:auto;padding-bottom:16px'},lobbyView())
    :tab==='wallet'?bankTabView()
    :tab==='shop'?shopView()
    :tab==='earn'?earnView()
    :tab==='me'?meView()
    :chatListView();
  app.textContent='';
  app.append(E('div',{class:'scr fwd'},E('div',{class:'main'},body),tabsBar(tab)));
  if(tab==='chat')drawList();
}
function listUI(){mainUI('chat')}

function chatListView(){
  const me=avatar(S.me.name,false,38,S.me.avatar);me.style.cursor='pointer';me.onclick=accountSheet;
  const q=E('input',{placeholder:'Tìm người, nhóm...',oninput:e=>{S.q=e.target.value.trim().toLowerCase();drawList()}});
  q.value=S.q||'';
  return [
    E('div',{class:'hdr big'},E('h1',{},'Tin nhắn'),E('button',{class:'ic','aria-label':'Chat mới',onclick:newSheet},ic('plus')),me),
    E('div',{class:'sbox'},q),
    E('div',{id:'stories',class:'stories'}),
    E('div',{id:'convs'})
  ]
}

/* ---------- Ghi chú (lưu trên trình duyệt, 24 giờ) ---------- */
const NOTE_PRESETS=['Đi cà phê?','Đang bận','Vui quá','Đang đọc sách','Nghe nhạc'];
function noteOf(){
  try{const n=JSON.parse(localStorage.getItem('mynote')||'null');return n&&Date.now()-n.t<86400000?n:null}catch(e){return null}
}
function setNote(text){
  text=(text||'').trim().slice(0,60);
  if(text)localStorage.setItem('mynote',JSON.stringify({text,t:Date.now()}));
  else localStorage.removeItem('mynote');
  drawStories()
}
function noteSheet(){
  const input=E('input',{placeholder:'Bạn đang nghĩ gì?',maxlength:60,autocomplete:'off'});
  input.value=noteOf()?.text||'';
  const save=E('button',{class:'btn'},'Lưu ghi chú');
  const clear=E('button',{class:'btn s'},'Xóa ghi chú');
  const chips=E('div',{class:'chips'},NOTE_PRESETS.map(p=>E('button',{class:'chip',onclick:()=>{input.value=p;input.focus()}},p)));
  const s=sheet(E('h2',{},'Ghi chú'),E('div',{class:'sub'},'Ghi chú hiện trên avatar của bạn trong 24 giờ.'),input,chips,save,clear);
  save.onclick=()=>{setNote(input.value);s.remove()};
  clear.onclick=()=>{setNote('');s.remove()};
  input.onkeydown=e=>{if(e.key==='Enter')save.click()};
  setTimeout(()=>input.focus(),60)
}
function drawStories(){
  const st=$('#stories');if(!st)return;
  st.textContent='';
  const n=noteOf();
  st.append(E('button',{class:'story',onclick:noteSheet},
    E('div',{class:'note'+(n?'':' empty')},n?n.text:'Thêm ghi chú'),
    E('div',{class:'avwrap'},avatar(S.me.name,false,54,S.me.avatar),E('span',{class:'plus'},'+')),
    E('span',{},'Bạn')));
  S.convs.slice(0,8).forEach(c=>{
    const t=convTitle(c);
    st.append(E('button',{class:'story',onclick:()=>openConv(c)},
      E('div',{class:'note-space'}),
      avatar(t,c.type==='group',54,picOf(c)),
      E('span',{},t.split(' ').pop())))
  })
}

/* ---------- Danh sách chat ---------- */
function drawList(){
  const list=$('#convs');if(!list)return;
  list.textContent='';
  drawStories();
  if(!S.convs.length){
    list.append(E('div',{class:'empty'},mark(),E('h2',{},'Chưa có cuộc trò chuyện'),E('p',{},'Bấm + rồi nhập số điện thoại của bạn bè để bắt đầu.')));
    return
  }
  const rows=S.convs.filter(c=>!S.q||convTitle(c).toLowerCase().includes(S.q));
  rows.forEach(c=>{
    const title=convTitle(c),last=c.last;
    let preview='Chưa có tin nhắn';
    if(last){
      if(last.recalled)preview='Tin nhắn đã được thu hồi';
      else if(last.image&&!last.text)preview='📷 Đã gửi một ảnh';
      else if(last.video&&!last.text)preview='🎬 Đã gửi một video';
      else preview=last.text||'Tin nhắn';
      if(c.type==='group'&&last.sender){preview=getNickname(c.id,last.sender,(S.users[last.sender]||{}).name||'')+': '+preview}
    }
    list.append(E('button',{class:'cv'+(c.unread?' un':''),onclick:()=>openConv(c)},
      avatar(title,c.type==='group',48,picOf(c)),
      E('div',{class:'b'},
        E('div',{class:'n'},E('span',{class:'nm'},title),E('span',{class:'tm'},last?hhmm(last.created):'')),
        E('div',{class:'r'},E('span',{class:'p'},preview),c.unread?E('span',{class:'bd'},String(c.unread)):'')
      )))
  })
}

/* ---------- Kiếm tiền nạp ví (nhiều trò chơi) ---------- */
const EARN={
  streak:+(localStorage.getItem('earn:streak')||0),
  lastClaim:+(localStorage.getItem('earn:daily')||0),
  mineGrid:[0,0,0,0,0,0,0,0,0],
  minePicked:0,
  mineBomb:rnd(9),
  mineBusy:false,
  guessTarget:1+rnd(10),
  guessTries:3,
  guessMsg:'',
  mathA:12,mathB:18,mathAns:30,mathMsg:'',
  tapLeft:0,tapScore:0,tapActive:false,tapMsg:''
};
function rollMath(){
  EARN.mathA=8+rnd(25);EARN.mathB=7+rnd(24);EARN.mathAns=EARN.mathA+EARN.mathB;
}
rollMath();
function creditWallet(source,label,amount){
  viChange(amount);
  logBet({game:'Kiếm tiền · '+source,label,delta:amount,t:Date.now()});
  redrawBank();
}
function resetMines(){
  EARN.mineGrid=[0,0,0,0,0,0,0,0,0];
  EARN.minePicked=0;EARN.mineBomb=rnd(9);EARN.mineBusy=false;
}
function earnView(){
  if(S.wallet==null)loadWallet();
  const now=Date.now();
  const canDaily=now-EARN.lastClaim>=3600000;
  const dailyBtn=E('button',{class:'btn',disabled:!canDaily,onclick:()=>{
    EARN.lastClaim=Date.now();EARN.streak+=1;
    localStorage.setItem('earn:daily',String(EARN.lastClaim));
    localStorage.setItem('earn:streak',String(EARN.streak));
    const bonus=25000+Math.min(EARN.streak*5000,50000);
    creditWallet('Điểm danh',`Chuỗi ngày ${EARN.streak}`,bonus);
    alert(`Nhận +${fmt(bonus)} MC vào ví!`);mainUI('earn')
  }},canDaily?'Nhận thưởng giờ (+25k–75k MC)':'Đã nhận (quay lại sau)');

  const mineBox=E('div',{class:'panel',style:'align-items:stretch;gap:10px'});
  const mineGrid=E('div',{style:'display:grid;grid-template-columns:repeat(3,1fr);gap:8px'});
  for(let i=0;i<9;i++){
    const st=EARN.mineGrid[i];
    mineGrid.append(E('button',{
      class:'opt'+(st===1?' on':''),
      style:st===2?'background:#7F1D1D;border-color:var(--bad)':st===1?'background:#14532D;border-color:var(--ok)':'',
      disabled:st!==0||EARN.mineBusy,
      onclick:()=>{
        if(i===EARN.mineBomb){
          EARN.mineGrid[i]=2;EARN.mineBusy=true;
          alert('Trúng ô bom! Ván mới đã sẵn sàng.');
          setTimeout(()=>{resetMines();mainUI('earn')},650);
        }else{
          EARN.mineGrid[i]=1;EARN.minePicked+=1;
          const reward=8000*EARN.minePicked;
          creditWallet('Lật ô',`Ô an toàn #${EARN.minePicked}`,reward);
          if(EARN.minePicked>=4){alert('Xong 4 ô! Reset bàn mới.');resetMines()}
        }
        mainUI('earn')
      }
    },st===0?'?':st===1?'💎':'💣'));
  }
  mineBox.append(E('div',{class:'lbl',style:'margin:0'},'💎 Lật ô kiếm MC (tránh 💣)'),mineGrid,
    E('button',{class:'btn s',onclick:()=>{resetMines();mainUI('earn')}},'Làm mới 9 ô'));

  const gInput=E('input',{placeholder:'Nhập số 1–10',type:'number',min:1,max:10});
  const guessBox=E('div',{class:'panel',style:'align-items:stretch;gap:8px'},
    E('div',{class:'lbl',style:'margin:0'},`🎯 Đoán số bí mật (còn ${EARN.guessTries} lượt)`),
    gInput,
    E('button',{class:'btn',onclick:()=>{
      const v=Number(gInput.value);
      if(v<1||v>10)return alert('Nhập số từ 1 đến 10.');
      if(v===EARN.guessTarget){
        creditWallet('Đoán số',`Đoán đúng ${v}`,45000);
        EARN.guessTarget=1+rnd(10);EARN.guessTries=3;EARN.guessMsg='Chính xác! +45.000 MC vào ví.';
      }else{
        EARN.guessTries-=1;
        EARN.guessMsg=v<EARN.guessTarget?'Số bí mật LỚN hơn.':'Số bí mật NHỎ hơn.';
        if(EARN.guessTries<=0){EARN.guessTarget=1+rnd(10);EARN.guessTries=3;EARN.guessMsg='Hết lượt, đã đổi số mới.'}
      }
      mainUI('earn')
    }},'Kiểm tra số'),
    EARN.guessMsg?E('div',{class:'gold'},EARN.guessMsg):''
  );

  const mInput=E('input',{placeholder:'Nhập đáp án',type:'number'});
  const mathBox=E('div',{class:'panel',style:'align-items:stretch;gap:8px'},
    E('div',{class:'lbl',style:'margin:0'},`🧠 Giải nhanh: ${EARN.mathA} + ${EARN.mathB} = ?`),
    mInput,
    E('button',{class:'btn',onclick:()=>{
      if(Number(mInput.value)===EARN.mathAns){
        creditWallet('Giải toán',`${EARN.mathA}+${EARN.mathB}`,15000);
        EARN.mathMsg='Đúng rồi! +15.000 MC vào ví.';rollMath();
      }else EARN.mathMsg='Chưa đúng, thử lại nhé.';
      mainUI('earn')
    }},'Nhận thưởng 15k MC'),
    EARN.mathMsg?E('div',{class:'gold'},EARN.mathMsg):''
  );

  const tapBox=E('div',{class:'panel',style:'align-items:stretch;gap:8px'},
    E('div',{class:'lbl',style:'margin:0'},`⚡ Đua chạm kiếm MC (điểm: ${EARN.tapScore})`),
    E('button',{class:'btn',onclick:()=>{
      if(!EARN.tapActive){
        EARN.tapActive=true;EARN.tapScore=1;EARN.tapLeft=5;
        const iv=setInterval(()=>{
          EARN.tapLeft-=1;
          if(EARN.tapLeft<=0){
            clearInterval(iv);EARN.tapActive=false;
            const pay=EARN.tapScore*1500;
            creditWallet('Đua chạm',`${EARN.tapScore} chạm`,pay);
            alert(`Hết giờ! +${fmt(pay)} MC vào ví.`);
            EARN.tapScore=0;
          }
          if(S.tab==='earn')mainUI('earn')
        },1000);
      }else EARN.tapScore+=1;
      if(S.tab==='earn')mainUI('earn')
    }},EARN.tapActive?`CHẠM NGAY! (${EARN.tapLeft}s)`:'Bắt đầu chạm 5s')
  );

  return [
    E('div',{class:'hdr big'},E('h1',{},'Kiếm tiền')),
    E('div',{class:'gbody'},
      E('div',{class:'bal'},E('span',{},'Ví hiện tại (nạp thẳng khi thắng)'),E('b',{id:'walletBal'},walletText())),
      dailyBtn,
      E('div',{class:'earn-grid'},
        E('div',{class:'earn-card'},E('span',{class:'earn-tag'},'Nhanh'),E('b',{},'Lật ô 💎'),E('small',{},'Mỗi ô an toàn cộng 8k–32k MC')),
        E('div',{class:'earn-card'},E('span',{class:'earn-tag'},'+45k'),E('b',{},'Đoán số'),E('small',{},'3 lượt tìm số 1–10')),
        E('div',{class:'earn-card'},E('span',{class:'earn-tag'},'+15k'),E('b',{},'Giải toán'),E('small',{},'Cộng nhẩm nhận thưởng')),
        E('div',{class:'earn-card'},E('span',{class:'earn-tag'},'5s'),E('b',{},'Đua chạm'),E('small',{},'Càng chạm nhanh càng nhiều MC'))
      ),
      mineBox,guessBox,mathBox,tapBox
    )
  ]
}

/* ---------- Sòng ---------- */
function lobbyView(){
  const halls=[
    ['casino','Đỏ đen','Live dealer chia bài & xóc đĩa · Tài Xỉu · Bầu Cua · Xì Dách · Baccarat · Roulette · Slot','#B45309','#451A03'],
    ['sports','Thể thao','Bóng Đá tự mô phỏng sân đấu 2 đội · đội nào vào thì thắng','#7C3AED','#2E1065']
  ];
  return [
    E('div',{class:'hdr big'},E('h1',{},'Sòng')),
    E('div',{class:'sub',style:'padding:0 18px 10px'},'Điểm ảo MC chỉ dùng trong ứng dụng, không mua và không đổi được bằng tiền thật.'),
    E('div',{style:'padding:0 14px 8px'},hallPanel()),
    E('div',{class:'gcards'},halls.map(([k,n,b,c1,c2])=>E('button',{class:'gcard',style:`background:linear-gradient(135deg,${c1},${c2})`,onclick:()=>openHall(k)},E('b',{},n),E('span',{},b))))
  ]
}

const CASINO_GAMES=[
  ['taixiu','Tài Xỉu','Live dealer lắc 3 xúc xắc','#D97706','#7C2D12'],
  ['baucua','Bầu Cua Tôm Cá','Live dealer lắc linh vật','#E11D48','#4C0519'],
  ['xidach','Xì Dách','Live dealer chia bài, gần 21 điểm thắng','#0E7A63','#0B3B30'],
  ['baccarat','Baccarat','Live dealer chia Con / Nhà / Hòa','#1D4ED8','#0C1E4A'],
  ['xocdia','Xóc Đĩa','Live dealer xóc 4 đĩa chẵn/lẻ','#CA8A04','#422006'],
  ['roulette','Roulette','Live dealer quay vòng số 0–36','#DC2626','#450A0A'],
  ['slot','Slot Machine','Quay 3 ô, trúng hàng thì thắng','#F59E0B','#451A03']
];
const HALLS={
  bank:{title:'Ngân hàng',back:'lobby',body:bankBody},
  casino:{title:'Đỏ đen',back:'lobby',body:casinoBody},
  taixiu:{title:'Tài Xỉu',back:'casino',body:txBody},
  baucua:{title:'Bầu Cua Tôm Cá',back:'casino',body:bcBody},
  xidach:{title:'Xì Dách',back:'casino',body:xdBody},
  baccarat:{title:'Baccarat',back:'casino',body:bacBody},
  xocdia:{title:'Xóc Đĩa',back:'casino',body:xdiaBody},
  roulette:{title:'Roulette',back:'casino',body:rouBody},
  slot:{title:'Slot Machine',back:'casino',body:slotBody},
  sports:{title:'Thể thao',back:'lobby',body:sportsBody},
  bongda:{title:'Bóng Đá',back:'sports',body:bdBody}
};
function openHall(key){
  const h=HALLS[key];if(!h)return;
  S.hallKey=key;S.body=h.body;S.tab='lobby';
  if(key==='bank')S.wallet=null;
  app.textContent='';
  app.append(E('div',{class:'scr fwd'},
    E('div',{class:'hdr chatbar'},
      E('button',{class:'ic','aria-label':'Quay lại',onclick:()=>h.back==='lobby'?mainUI('lobby'):openHall(h.back)},ic('back')),
      E('div',{class:'tt'},E('h1',{},h.title))),
    E('div',{id:'gbody',class:'gbody'}),
    tabsBar('lobby')
  ));
  renderHall()
}
function renderHall(){
  const b=$('#gbody');if(!b||!S.body)return;
  b.textContent='';b.append(...S.body())
}
function bot(text,name){return E('div',{class:'bot'},E('b',{},name||'Bot'),text)}
function betRow(obj){
  const lock=!!obj.busy||obj.st==='play';
  const amt=a=>E('button',{class:'opt'+(!obj.all&&obj.amt===a?' on':''),disabled:lock,onclick:()=>{obj.all=false;obj.amt=a;renderHall()}},(a/1000)+'k');
  const all=E('button',{class:'opt'+(obj.all?' on':''),disabled:lock,onclick:()=>{obj.all=true;renderHall()}},'All in');
  return [E('div',{class:'lbl'},'Số điểm ảo đặt'+(obj.all?': '+fmt(lock?obj.amt:balance())+' MC':'')),E('div',{class:'row'},amt(10000),amt(50000),amt(100000),all)]
}
function takeStake(obj){
  if(obj.all)obj.amt=balance();
  if(obj.amt<=0||balance()<obj.amt){alert('Không đủ điểm ảo.');return false}
  setBalance(balance()-obj.amt);
  return true
}
const cauOf=k=>{try{return JSON.parse(localStorage.getItem('cau:'+k)||'[]')}catch(e){return[]}};
const addCau=(k,text,bg)=>localStorage.setItem('cau:'+k,JSON.stringify([...cauOf(k),[text,bg]].slice(-30)));
function cauView(k){
  const a=cauOf(k);
  return E('div',{class:'panel',style:'align-items:stretch'},
    E('div',{class:'lbl',style:'margin:0'},'Cầu'),
    a.length?E('div',{style:'display:flex;flex-wrap:wrap;gap:5px'},a.map(([t,bg])=>E('span',{style:`min-width:28px;height:28px;padding:0 6px;border-radius:14px;display:grid;place-items:center;font-size:12px;font-weight:700;color:#fff;background:${bg}`},t))):E('div',{class:'sub'},'Chưa có kết quả nào.'))
}
function animate(obj,frames,ms,draw,done){
  obj.busy=true;let t=0;
  const iv=setInterval(()=>{
    t++;draw(t);
    if(t>=frames){clearInterval(iv);done()}
    else if(S.hallKey)renderHall()
  },ms)
}

/* ---------- Ngân hàng ---------- */
const walletText=()=>viNow()==null?'…':fmt(viNow())+' MC';
function loadWallet(){
  api('/api/wallet').then(r=>{S.wallet=Number(r.balance)||0;redrawBank()}).catch(()=>{})
}
function redrawBank(){
  const v=$('#viBal');if(v)v.textContent=walletText();
  if(S.hallKey==='bank'){renderHall();return}
  if(S.tab==='wallet'||S.tab==='earn'){const b=$('#walletBal');if(b)b.textContent=walletText()}
}
function knownUsers(){
  const map=new Map();
  S.convs.forEach(c=>(c.members||[]).forEach(m=>{
    const id=Number(m.id);
    if(id!==Number(S.me.id)&&m.name&&!map.has(id))map.set(id,m)
  }));
  return [...map.values()]
}
function viLine(){
  if(S.wallet==null)loadWallet();
  return E('div',{class:'sub'},'Ví: ',E('b',{id:'viBal'},walletText()))
}
function hallPanel(){
  const amt=E('input',{placeholder:'Số điểm, ví dụ 50000',inputmode:'numeric',autocomplete:'off'});
  const msg=E('div',{class:'err'});
  const run=dir=>{
    msg.textContent='';
    const n=Math.floor(Number(amt.value.replace(/[.,\s]/g,'')));
    if(!n||n<=0)return msg.textContent='Nhập số điểm lớn hơn 0.';
    if(dir>0&&viNow()==null)return msg.textContent='Đang tải số dư ví, thử lại sau.';
    if(dir>0&&n>viNow())return msg.textContent='Số dư ví không đủ.';
    if(dir<0&&n>balance())return msg.textContent='Tiền trong sòng không đủ.';
    viChange(-dir*n);setBalance(balance()+dir*n);
    logBet({game:dir>0?'Nạp vào sòng':'Rút về ví',label:dir>0?'Ví → Sòng':'Sòng → Ví',delta:-dir*n,t:Date.now()});
    alert((dir>0?'Đã nạp ':'Đã rút ')+fmt(n)+' MC.');
    if(S.hallKey)renderHall();else mainUI('lobby')
  };
  return E('div',{class:'panel',style:'align-items:stretch;gap:10px'},
    E('div',{class:'lbl',style:'margin:0'},'Nạp / rút'),
    viLine(),
    E('div',{class:'sub'},'Trong sòng: '+fmt(balance())+' MC'),
    amt,
    E('div',{class:'row'},E('button',{class:'btn',onclick:()=>run(1)},'Nạp'),E('button',{class:'btn s',onclick:()=>run(-1)},'Rút')),
    msg)
}
function bankBody(){
  if(S.wallet==null)loadWallet();
  const rows=betLog();
  const to=E('input',{placeholder:'Gõ @ để chọn người nhận',autocomplete:'off',autocapitalize:'off',spellcheck:false});
  const list=E('div',{class:'sugg'});
  const amt=E('input',{placeholder:'Số điểm, ví dụ 50000',inputmode:'numeric',autocomplete:'off'});
  const msg=E('div',{class:'err'});
  const go=E('button',{class:'btn'},'Chuyển điểm');
  const hideList=()=>list.classList.remove('open');
  const pick=u=>{to.value='@'+u.name;hideList();amt.focus()};
  const drawSugg=()=>{
    const v=to.value;
    list.textContent='';
    if(!v.startsWith('@')){hideList();return}
    const q=v.slice(1).trim().toLowerCase();
    const items=knownUsers().filter(u=>!q||u.name.toLowerCase().includes(q)).slice(0,8);
    if(!items.length)list.append(E('div',{class:'sugg-empty'},'Không có người dùng phù hợp'));
    else items.forEach((u,i)=>list.append(E('button',{class:'sugg-item',style:`animation-delay:${i*40}ms`,onpointerdown:e=>e.preventDefault(),onclick:()=>pick(u)},
      avatar(u.name,false,36,u.avatar),
      E('div',{class:'sugg-txt'},E('b',{},'@'+u.name),u.phone?E('small',{},'+'+u.phone):'')
    )));
    list.classList.add('open')
  };
  to.oninput=drawSugg;to.onfocus=drawSugg;to.onblur=()=>setTimeout(hideList,150);
  go.onclick=async()=>{
    msg.textContent='';
    const name=to.value.trim().replace(/^@/,'');
    const n=Math.floor(Number(String(amt.value).replace(/[.,\s]/g,'')));
    if(!name)return msg.textContent='Chọn @tên người nhận.';
    if(!n||n<=0)return msg.textContent='Số điểm phải lớn hơn 0.';
    if(S.wallet!=null&&n>viNow())return msg.textContent='Số dư không đủ.';
    go.disabled=true;
    try{
      const r=await api('/api/wallet/transfer',{body:{to:name,amount:n}});
      S.wallet=typeof r.balance==='number'?r.balance:(S.wallet??0)-n;
      logBet({game:'Chuyển điểm',label:'Gửi tới @'+name,delta:-n,t:Date.now()});
      to.value='';amt.value='';
      alert('Đã chuyển '+fmt(n)+' MC cho @'+name+'.');
      redrawBank();
    }catch(e){msg.textContent=e.message}
    finally{go.disabled=false}
  };
  return [
    E('div',{class:'bal'},E('span',{},'Ví MikaBank (điểm ảo)'),E('b',{id:'walletBal'},walletText())),
    E('div',{class:'panel',style:'align-items:stretch;gap:10px'},
      E('div',{class:'lbl',style:'margin:0'},'Chuyển điểm'),
      to,list,amt,msg,go,
      E('div',{class:'sub'},'Gõ @ để xem danh sách, hoặc gõ tên để lọc.')),
    E('div',{class:'lbl'},'Lịch sử ván chơi và chuyển điểm trên máy này'),
    rows.length?E('div',{class:'wlist'},rows.map(r=>E('div',{class:'wrow'},
      E('div',{},E('b',{},r.game),E('small',{},r.label)),
      E('b',{style:'color:'+(r.delta>0?'var(--ok)':'var(--bad)')},(r.delta>0?'+':'')+fmt(r.delta))))):
      E('div',{class:'sub'},'Chưa có giao dịch nào.'),
    E('button',{class:'btn s',onclick:()=>openHall('casino')},'Đến sòng Đỏ đen')
  ]
}
function bankTabView(){
  return [
    E('div',{class:'hdr big'},E('h1',{},'Ngân hàng')),
    E('div',{class:'gbody',style:'flex:1;overflow-y:auto'},bankBody())
  ]
}

/* ---------- Đỏ đen (Live Dealer nữ chia bài / xóc đĩa) ---------- */
function casinoBody(){
  return [
    dealerBox('Mika Linh','Trưởng bàn Live',false,'Chào mừng bạn! Chọn bàn để mình chia bài hoặc xóc đĩa.'),
    E('div',{class:'sub'},'Chọn một trò để chơi bằng điểm ảo. Điểm ở sòng: '+fmt(balance())+' MC'),
    hallPanel(),
    E('div',{class:'gcards'},CASINO_GAMES.map(([k,n,b,c1,c2])=>
      E('button',{class:'gcard',style:`background:linear-gradient(135deg,${c1},${c2})`,onclick:()=>openHall(k)},E('b',{},n),E('span',{},b))))
  ]
}

/* Tài Xỉu */
const TX={side:'tai',amt:10000,dice:[3,5,6],prev:null,busy:false};
function txBody(){
  const pick=(v,t)=>E('button',{class:'opt'+(TX.side===v?' on':''),onclick:()=>{TX.side=v;renderHall()}},t);
  return [
    dealerBox('Vy Vy','Dealer Tài Xỉu',TX.busy,TX.busy?'Đang lắc bát 3 xúc xắc...':'Tổng 4–10 Xỉu, 11–17 Tài. Ba mặt giống nhau nhà ăn.'),
    E('div',{class:'panel'},E('div',{class:'dice'},TX.dice.map(x=>E('span',{},String(x)))),
      E('div',{class:'gold'},TX.prev?`Ván trước: ${TX.prev.sum}, ${TX.prev.res}`:'Chưa có ván trước')),
    cauView('taixiu'),
    E('div',{class:'row'},pick('tai','Tài'),pick('xiu','Xỉu')),
    ...betRow(TX),
    E('button',{class:'btn',disabled:TX.busy,onclick:rollTX},TX.busy?'Đang lắc…':'Lắc xúc xắc'),
    E('div',{class:'sub'},'Điểm chơi trên máy: '+fmt(balance())+' MC')
  ]
}
function rollTX(){
  if(TX.busy)return;
  if(!takeStake(TX))return;
  animate(TX,12,90,()=>{TX.dice=[rnd(6)+1,rnd(6)+1,rnd(6)+1]},()=>{
    const d=[rnd(6)+1,rnd(6)+1,rnd(6)+1],sum=d[0]+d[1]+d[2];
    const triple=d[0]===d[1]&&d[1]===d[2];
    const res=triple?'Ba mặt':sum>=11?'Tài':'Xỉu';
    const win=!triple&&((res==='Tài'&&TX.side==='tai')||(res==='Xỉu'&&TX.side==='xiu'));
    TX.dice=d;TX.prev={sum,res};TX.busy=false;
    addCau('taixiu',triple?'3':res==='Tài'?'T':'X',triple?'#15803D':res==='Tài'?'#B45309':'#1D4ED8');
    settleBet('Tài Xỉu',`${d.join('-')} = ${sum}, ${res}`,win?TX.amt:-TX.amt,win?TX.amt*2:0);
    renderHall()
  })
}

/* Bầu Cua */
const BC_NAMES=['Bầu','Cua','Tôm','Cá','Gà','Nai'];
const BC={pick:0,amt:10000,dice:[0,1,2],prev:null,busy:false};
function bcBody(){
  const pick=i=>E('button',{class:'opt'+(BC.pick===i?' on':''),onclick:()=>{BC.pick=i;renderHall()}},BC_NAMES[i]);
  return [
    dealerBox('Ngọc Anh','Dealer Bầu Cua',BC.busy,BC.busy?'Đang lắc 3 linh vật...':'Chọn linh vật rồi bấm lắc nhé.'),
    E('div',{class:'panel'},E('div',{class:'dice',style:'font-size:24px'},BC.dice.map(x=>E('span',{},BC_NAMES[x]))),
      E('div',{class:'gold'},BC.prev?`Ván trước: ${BC.prev.map(x=>BC_NAMES[x]).join(', ')}`:'Chưa có ván trước')),
    cauView('baucua'),
    E('div',{class:'lbl'},'Chọn linh vật'),
    E('div',{class:'row'},[0,1,2].map(pick)),
    E('div',{class:'row'},[3,4,5].map(pick)),
    ...betRow(BC),
    E('button',{class:'btn',disabled:BC.busy,onclick:rollBC},BC.busy?'Đang lắc…':'Lắc bầu cua'),
    E('div',{class:'sub'},'Điểm chơi trên máy: '+fmt(balance())+' MC')
  ]
}
function rollBC(){
  if(BC.busy)return;
  if(!takeStake(BC))return;
  animate(BC,12,90,()=>{BC.dice=[rnd(6),rnd(6),rnd(6)]},()=>{
    const d=[rnd(6),rnd(6),rnd(6)];
    const m=d.filter(x=>x===BC.pick).length;
    BC.dice=d;BC.prev=d;BC.busy=false;
    addCau('baucua',d.map(x=>['🎃','🦀','🦐','🐟','🐓','🦌'][x]).join(''),'#222F52');
    settleBet('Bầu Cua',`${BC_NAMES[BC.pick]} · ${d.map(x=>BC_NAMES[x]).join(', ')}`,m>0?BC.amt*m:-BC.amt,m>0?BC.amt*(m+1):0);
    renderHall()
  })
}

/* Xì Dách */
const XD={amt:10000,st:'idle',p:[],d:[],deck:[],msg:''};
const cardLabel=c=>['A','2','3','4','5','6','7','8','9','10','J','Q','K'][c%13];
const cardRed=c=>[1,2].includes(Math.floor(c/13));
const cardHtml=(c,hide)=>hide?E('div',{class:'card back'},'?'):E('div',{class:'card'+(cardRed(c)?' red':'')},cardLabel(c)+(['♠','♥','♦','♣'][Math.floor(c/13)]));
function xdScore(h){
  let s=0,ace=false;
  h.forEach(c=>{const r=c%13;if(r===0)ace=true;s+=r===0?1:(r>=10?10:r+1)});
  if(ace&&s+10<=21)s+=10;return s
}
function xdBody(){
  const hiddenDealer=XD.st==='play';
  const pScore=xdScore(XD.p),dScore=xdScore(XD.d);
  return [
    dealerBox('Hà My','Dealer Xì Dách',XD.st==='play',XD.st==='play'?'Đang chờ bạn rút hoặc dừng...':'Mình chia bài cho bạn đây!'),
    E('div',{class:'panel'},
      E('div',{class:'sub'},'Nhà cái'+(XD.d.length&&!hiddenDealer?` · ${dScore} điểm`:'')),
      E('div',{class:'cards'},XD.d.length?XD.d.map((c,i)=>cardHtml(c,hiddenDealer&&i===1)):[cardHtml(0,true)]),
      E('div',{class:'sub'},'Bạn'+(XD.p.length?` · ${pScore} điểm`:'')),
      E('div',{class:'cards'},XD.p.length?XD.p.map(c=>cardHtml(c)):[cardHtml(0,true)]),
      E('div',{class:'gold'},XD.msg||'Đặt cược rồi chia bài.')),
    cauView('xidach'),
    ...betRow(XD),
    XD.st==='play'
      ?E('div',{class:'row'},E('button',{class:'btn',onclick:xdHit},'Rút thêm'),E('button',{class:'btn s',onclick:xdStand},'Dừng'))
      :E('button',{class:'btn',onclick:xdDeal},'Chia bài'),
    E('div',{class:'sub'},'Điểm chơi trên máy: '+fmt(balance())+' MC')
  ]
}
function xdDeal(){
  if(!takeStake(XD))return;
  XD.deck=shuffle([...Array(52).keys()]);
  XD.p=[XD.deck.pop(),XD.deck.pop()];XD.d=[XD.deck.pop(),XD.deck.pop()];
  XD.msg='';XD.st='play';
  if(xdScore(XD.p)===21)xdStand();else renderHall()
}
function xdHit(){
  if(XD.st!=='play')return;
  XD.p.push(XD.deck.pop());
  if(xdScore(XD.p)>21)xdFinish('lose');
  else if(xdScore(XD.p)===21)xdStand();
  else renderHall()
}
function xdStand(){
  if(XD.st!=='play')return;
  while(xdScore(XD.d)<17)XD.d.push(XD.deck.pop());
  const p=xdScore(XD.p),d=xdScore(XD.d);
  xdFinish(p>21?'lose':d>21||p>d?'win':p===d?'push':'lose')
}
function xdFinish(res){
  XD.st='done';
  addCau('xidach',res==='win'?'T':res==='push'?'H':'B',res==='win'?'#15803D':res==='push'?'#64748B':'#B91C1C');
  const p=xdScore(XD.p),d=xdScore(XD.d),label=`Bạn ${p} · Nhà ${d}`;
  if(res==='win'){XD.msg='Bạn thắng!';settleBet('Xì Dách',label,XD.amt,XD.amt*2)}
  else if(res==='push'){XD.msg='Hòa, hoàn lại điểm cược.';settleBet('Xì Dách',label+' (hòa)',0,XD.amt)}
  else{XD.msg=p>21?'Quá 21, bạn thua.':'Nhà cái thắng.';settleBet('Xì Dách',label,-XD.amt,0)}
  renderHall()
}

/* Baccarat */
const BAC={side:'P',amt:10000,P:[],B:[],msg:'',busy:false};
const bacVal=c=>{const r=c%13;return r===0?1:(r<=8?r+1:0)};
const bacTot=h=>h.reduce((s,c)=>s+bacVal(c),0)%10;
function bacBody(){
  const pick=(v,t)=>E('button',{class:'opt'+(BAC.side===v?' on':''),onclick:()=>{BAC.side=v;renderHall()}},t);
  const pt=BAC.P.length?bacTot(BAC.P):null,bt=BAC.B.length?bacTot(BAC.B):null;
  return [
    dealerBox('Thảo Nhi','Dealer Baccarat',false,'Con thắng x2, Nhà thắng x2, Hòa trả x9.'),
    E('div',{class:'panel'},
      E('div',{class:'sub'},'Con'+(pt!==null?` · ${pt} điểm`:'')),
      E('div',{class:'cards'},BAC.P.length?BAC.P.map(c=>cardHtml(c)):[cardHtml(0,true),cardHtml(0,true)]),
      E('div',{class:'sub'},'Nhà'+(bt!==null?` · ${bt} điểm`:'')),
      E('div',{class:'cards'},BAC.B.length?BAC.B.map(c=>cardHtml(c)):[cardHtml(0,true),cardHtml(0,true)]),
      E('div',{class:'gold'},BAC.msg||'Đặt cược rồi chia bài.')),
    cauView('baccarat'),
    E('div',{class:'row'},pick('P','Con'),pick('T','Hòa'),pick('B','Nhà')),
    ...betRow(BAC),
    E('button',{class:'btn',onclick:bacPlay},'Chia bài'),
    E('div',{class:'sub'},'Điểm chơi trên máy: '+fmt(balance())+' MC')
  ]
}
function bacPlay(){
  if(!takeStake(BAC))return;
  const deck=shuffle([...Array(52).keys()]);
  BAC.P=[deck.pop(),deck.pop()];BAC.B=[deck.pop(),deck.pop()];
  let p=bacTot(BAC.P),b=bacTot(BAC.B);
  if(p<8&&b<8){
    let pThird=null;
    if(p<=5){pThird=deck.pop();BAC.P.push(pThird);p=bacTot(BAC.P)}
    const x=pThird===null?null:bacVal(pThird);
    const draws=pThird===null?b<=5:
      b<=2||(b===3&&x!==8)||(b===4&&x>=2&&x<=7)||(b===5&&x>=4&&x<=7)||(b===6&&(x===6||x===7));
    if(draws){BAC.B.push(deck.pop());b=bacTot(BAC.B)}
  }
  p=bacTot(BAC.P);b=bacTot(BAC.B);
  const outcome=p>b?'P':b>p?'B':'T';
  addCau('baccarat',{P:'C',B:'N',T:'H'}[outcome],{P:'#1D4ED8',B:'#B91C1C',T:'#15803D'}[outcome]);
  const label=`Con ${p} · Nhà ${b}`,names={P:'Con',B:'Nhà',T:'Hòa'};
  if(BAC.side===outcome){
    const mult=outcome==='T'?9:2;
    BAC.msg=`${names[outcome]} thắng. Bạn thắng!`;
    settleBet('Baccarat',label,BAC.amt*(mult-1),BAC.amt*mult)
  }else if(outcome==='T'&&BAC.side!=='T'){
    BAC.msg='Hòa. Cược Con/Nhà được hoàn lại.';
    settleBet('Baccarat',label+' (hòa)',0,BAC.amt)
  }else{
    BAC.msg=`${names[outcome]} thắng. Bạn thua.`;
    settleBet('Baccarat',label,-BAC.amt,0)
  }
  renderHall()
}

/* Xóc Đĩa */
const XDIA={amt:10000,side:'chan',disks:[0,0,0,0],res:null,busy:false};
function xdiaBody(){
  return [
    dealerBox('Minh Thư','Dealer Xóc Đĩa',XDIA.busy,XDIA.busy?'Đang xóc 4 đĩa...':'Chọn Chẵn hoặc Lẻ. 0 hoặc 4 ngửa nhà ăn.'),
    E('div',{class:'panel'},E('div',{class:'dice'},XDIA.disks.map(d=>E('span',{},d?'●':'○'))),E('div',{class:'gold'},XDIA.res||'Chưa có ván trước')),
    cauView('xocdia'),
    E('div',{class:'row'},
      E('button',{class:'opt'+(XDIA.side==='chan'?' on':''),onclick:()=>{XDIA.side='chan';renderHall()}},'Chẵn'),
      E('button',{class:'opt'+(XDIA.side==='le'?' on':''),onclick:()=>{XDIA.side='le';renderHall()}},'Lẻ')),
    ...betRow(XDIA),
    E('button',{class:'btn',disabled:XDIA.busy,onclick:rollXDia},XDIA.busy?'Đang xóc…':'Xóc đĩa'),
    E('div',{class:'sub'},'Điểm chơi trên máy: '+fmt(balance())+' MC')
  ]
}
function rollXDia(){
  if(XDIA.busy)return;
  if(!takeStake(XDIA))return;
  animate(XDIA,12,80,()=>{XDIA.disks=XDIA.disks.map(()=>rnd(2))},()=>{
    XDIA.disks=[0,0,0,0].map(()=>rnd(2));
    const ng=XDIA.disks.reduce((a,b)=>a+b,0),odd=ng%2===1;
    XDIA.res=`${ng} đĩa ngửa · ${odd?'Lẻ':'Chẵn'}`;
    XDIA.busy=false;
    addCau('xocdia',odd?'L':'C',odd?'#B45309':'#1D4ED8');
    if(ng===0||ng===4)settleBet('Xóc Đĩa',XDIA.res+' (nhà thắng)',-XDIA.amt,0);
    else if((XDIA.side==='le')===odd)settleBet('Xóc Đĩa',XDIA.res,XDIA.amt,XDIA.amt*2);
    else settleBet('Xóc Đĩa',XDIA.res,-XDIA.amt,0);
    renderHall()
  })
}

/* Roulette */
const RED_NUMS=[1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
const ROU={amt:10000,bet:'red',num:null,res:null,busy:false};
function rouBody(){
  const opt=(k,t)=>E('button',{class:'opt'+(ROU.bet===k?' on':''),onclick:()=>{ROU.bet=k;renderHall()}},t);
  return [
    dealerBox('Khánh Linh','Dealer Roulette',ROU.busy,ROU.busy?'Đang thả bi vào vòng quay...':'Đỏ/Đen/Chẵn/Lẻ trúng x2, số 0 nhà ăn.'),
    E('div',{class:'panel'},
      E('div',{class:'dice',style:'font-size:56px'},E('span',{style:`color:${ROU.num===0?'#4ADE80':ROU.num!==null&&RED_NUMS.includes(ROU.num)?'#F87171':'#EEF2FF'}`},ROU.num===null?'?':String(ROU.num))),
      E('div',{class:'gold'},ROU.res||'Chưa quay')),
    cauView('roulette'),
    E('div',{class:'row'},opt('red','Đỏ'),opt('black','Đen'),opt('even','Chẵn'),opt('odd','Lẻ')),
    ...betRow(ROU),
    E('button',{class:'btn',disabled:ROU.busy,onclick:rollRou},ROU.busy?'Đang quay…':'Quay'),
    E('div',{class:'sub'},'Điểm chơi trên máy: '+fmt(balance())+' MC')
  ]
}
function rollRou(){
  if(ROU.busy)return;
  if(!takeStake(ROU))return;
  animate(ROU,16,70,()=>{ROU.num=rnd(37)},()=>{
    const n=rnd(37);ROU.num=n;ROU.busy=false;
    const isRed=RED_NUMS.includes(n);
    addCau('roulette',String(n),n===0?'#15803D':isRed?'#B91C1C':'#111827');
    let win=false;
    if(n!==0){
      if(ROU.bet==='red')win=isRed;
      else if(ROU.bet==='black')win=!isRed;
      else if(ROU.bet==='even')win=n%2===0;
      else win=n%2===1
    }
    ROU.res=`${n} · ${color(n)} · ${n===0?'nhà thắng':win?'bạn thắng':'bạn thua'}`;
    const label=`Số ${n} (${color(n)})`;
    if(win)settleBet('Roulette',label,ROU.amt,ROU.amt*2);
    else settleBet('Roulette',label,-ROU.amt,0);
    renderHall()
  })
}
function color(n){return n===0?'Xanh lá':RED_NUMS.includes(n)?'Đỏ':'Đen'}

/* Slot Machine */
const SLOT_SYM=['🍒','🍋','🔔','⭐','7️⃣'];
const SLOT={amt:10000,reels:[0,1,2],res:null,busy:false};
function slotBody(){
  return [
    dealerBox('Mika Slot','Hỗ trợ bàn Slot',SLOT.busy,'3 ô giống nhau x10, 2 ô giống nhau x2.'),
    E('div',{class:'panel'},E('div',{class:'reel'},SLOT.reels.map(i=>E('span',{},SLOT_SYM[i]))),E('div',{class:'gold'},SLOT.res||'Chưa quay')),
    cauView('slot'),
    ...betRow(SLOT),
    E('button',{class:'btn',disabled:SLOT.busy,onclick:rollSlot},SLOT.busy?'Đang quay…':'Quay'),
    E('div',{class:'sub'},'Điểm chơi trên máy: '+fmt(balance())+' MC')
  ]
}
function rollSlot(){
  if(SLOT.busy)return;
  if(!takeStake(SLOT))return;
  animate(SLOT,14,70,()=>{SLOT.reels=[rnd(5),rnd(5),rnd(5)]},()=>{
    const r=[rnd(5),rnd(5),rnd(5)];
    SLOT.reels=r;SLOT.busy=false;
    const cnt=Math.max(...SYMCOUNT(r));
    const label=r.map(i=>SLOT_SYM[i]).join(' ');
    addCau('slot',cnt===3?'x10':cnt===2?'x2':'✕',cnt===3?'#B45309':cnt===2?'#15803D':'#64748B');
    if(cnt===3){SLOT.res='Trúng lớn! x10';settleBet('Slot Machine',label,SLOT.amt*9,SLOT.amt*10)}
    else if(cnt===2){SLOT.res='Trúng nhỏ! x2';settleBet('Slot Machine',label,SLOT.amt,SLOT.amt*2)}
    else{SLOT.res='Không trúng';settleBet('Slot Machine',label,-SLOT.amt,0)}
    renderHall()
  })
}
function SYMCOUNT(r){const c={};r.forEach(x=>c[x]=(c[x]||0)+1);return Object.values(c)}

/* ---------- Sàn thương mại ---------- */
const TOPICS=[
  ['Công nghệ','💻',[['📱','Điện thoại',200000],['💻','Laptop',500000],['🎧','Tai nghe',60000],['⌚','Đồng hồ thông minh',90000],['📷','Máy ảnh',300000],['🎮','Máy chơi game',250000]]],
  ['Thời trang','👕',[['👕','Áo thun',30000],['👖','Quần jean',60000],['👗','Đầm',80000],['👟','Giày',90000],['🧢','Nón',20000],['👜','Túi xách',70000]]],
  ['Ăn uống','🍜',[['🧋','Trà sữa',10000],['🍕','Pizza',40000],['🍜','Phở',15000],['🎂','Bánh kem',50000],['🍣','Sushi',60000],['🍗','Gà rán',25000]]],
  ['Gia dụng','🛋️',[['🛋️','Sofa',300000],['🛏️','Giường',400000],['💡','Đèn',25000],['📺','Tivi',350000],['🧊','Tủ lạnh',450000],['🪴','Cây cảnh',20000]]],
  ['Làm đẹp','💄',[['💄','Son môi',35000],['🧴','Kem dưỡng',45000],['🌸','Nước hoa',120000],['🪮','Lược',10000],['💅','Sơn móng',15000]]],
  ['Thể thao','⚽',[['⚽','Bóng đá',30000],['🏸','Vợt cầu lông',70000],['🚲','Xe đạp',200000],['🏀','Bóng rổ',35000],['🛹','Ván trượt',80000]]],
  ['Sách và đồ chơi','📚',[['📚','Sách',12000],['🧸','Gấu bông',40000],['🧩','Xếp hình',30000],['🎸','Đàn guitar',150000],['✏️','Bút vẽ',8000]]],
  ['Xe và nhà','🏠',[['🛵','Xe máy',800000],['🚗','Ô tô',5000000],['🏠','Nhà phố',12000000],['🏡','Biệt thự',20000000],['🛥️','Du thuyền',50000000]]]
];
const STYLES=['Mini','Cơ bản','Pro','Plus','Cao cấp','Sang trọng','Giới hạn'];
const COLORS=['đen','trắng','xanh','đỏ','hồng','vàng','tím','bạc'];
function goodAt(t,i){
  const base=TOPICS[t][2],[icon,name,price]=base[i%base.length];
  const v=Math.floor(i/base.length),st=v%STYLES.length,co=(v+i)%COLORS.length;
  return {id:t+'-'+i,icon,name:`${name} ${STYLES[st]} ${COLORS[co]} #${i+1}`,price:Math.round(price*(1+st*.25+((i*7)%5)*.05)/1000)*1000}
}
const SHOP={topic:0,count:20,q:''};
const owned=()=>{try{return JSON.parse(localStorage.getItem('owned')||'{}')}catch(e){return{}}};
function shopView(){
  const info=E('div',{class:'sub'}),grid=E('div',{style:'display:grid;grid-template-columns:1fr 1fr;gap:10px'}),chips=E('div',{class:'chips'});
  const q=E('input',{placeholder:'Tìm trong chủ đề...',oninput:e=>{SHOP.q=e.target.value.trim().toLowerCase();SHOP.count=20;draw()}});
  q.value=SHOP.q;
  const more=E('button',{class:'btn s',style:'flex:none',onclick:()=>{SHOP.count+=20;draw()}},'Xem thêm');
  const card=g=>{
    const have=owned()[g.id];
    return E('div',{class:'panel',style:'padding:12px;text-align:center'},
      E('div',{style:'font-size:44px'},g.icon),E('b',{style:'font-size:13.5px'},g.name),E('div',{class:'gold'},fmt(g.price)+' MC'),
      have?E('div',{class:'sub'},'Đã có: '+have):'',
      E('button',{class:'btn',style:'padding:9px;margin-top:auto',onclick:()=>{
        if(viNow()==null)return alert('Đang tải số dư ví, thử lại sau.');
        if(viNow()<g.price)return alert('Số dư ví không đủ.');
        if(!confirm('Mua '+g.name+' giá '+fmt(g.price)+' MC?'))return;
        viChange(-g.price);
        const o=owned();o[g.id]=(o[g.id]||0)+1;localStorage.setItem('owned',JSON.stringify(o));
        logBet({game:'Mua hàng',label:g.name,delta:-g.price,t:Date.now()});
        draw()
      }},'Mua'))
  };
  function draw(){
    info.textContent='';info.append('Hàng giả lập, không giao hàng thật.',viLine());
    chips.textContent='';
    chips.append(...TOPICS.map(([n,ic],t)=>E('button',{class:'chip',style:SHOP.topic===t?'border-color:var(--a2);background:#1E3170':'',onclick:()=>{SHOP.topic=t;SHOP.count=20;draw()}},ic+' '+n)));
    const list=[];
    for(let i=0;list.length<SHOP.count&&i<5000;i++){const g=goodAt(SHOP.topic,i);if(!SHOP.q||g.name.toLowerCase().includes(SHOP.q))list.push(g)}
    grid.textContent='';grid.append(...list.map(card));
    more.classList.toggle('hide',list.length<SHOP.count)
  }
  draw();
  return [E('div',{class:'hdr big'},E('h1',{},'Sàn')),E('div',{class:'gbody'},info,q,chips,grid,more)]
}

/* ---------- Thể thao: tự mô phỏng sân đấu 2 đội đá banh ---------- */
function sportsBody(){
  return [
    E('div',{class:'sub'},'Cược trận nào sẽ tự mô phỏng trực tiếp 2 đội đá banh — đội nào vào thì thắng.'),
    E('div',{class:'gcards'},[E('button',{class:'gcard',style:'background:linear-gradient(135deg,#7C3AED,#2E1065)',onclick:()=>openHall('bongda')},E('b',{},'Bóng Đá'),E('span',{},'Sân đấu 2 đội mô phỏng trực tiếp'))])
  ]
}
const TEAMS=['Aston Villa','Leeds','Everton','Sunderland','Newcastle','Man City','Arsenal','Chelsea','Liverpool','Tottenham','Brighton','Brentford'];
const G={matches:[],pending:[],activeMatchId:null};
try{Object.assign(G,JSON.parse(localStorage.getItem('games')||'{}'))}catch(e){}
G.matches=G.matches||[];G.pending=G.pending||[];
const saveG=()=>localStorage.setItem('games',JSON.stringify(G));
function newMatches(){
  const pool=[...TEAMS].sort(()=>Math.random()-.5),now=Date.now();
  G.matches=[0,1,2].map(i=>({
    id:'m'+Date.now()+i,home:pool[i*2],away:pool[i*2+1],
    kick:now+(i+1)*90000,res:null,live:false,score:[0,0]
  }));
  G.activeMatchId=G.matches[0]?.id||null;
  saveG()
}
function playMatchSim(m,bet){
  G.activeMatchId=m.id;m.live=true;m.score=[0,0];saveG();renderHall();
  const canvas=$('#pitchCanvas');
  const ctx=canvas?canvas.getContext('2d'):null;
  let frame=0,ballX=220,ballY=95,vx=4.5,vy=1.8,goalBanner='';
  const homeWins=bet?(bet.pick==='h'):rnd(2)===0;
  const iv=setInterval(()=>{
    frame++;
    ballX+=vx;ballY+=vy;
    if(ballY<22||ballY>168)vy*=-1;
    if(ballX<24||ballX>416)vx*=-1;
    if(frame===24){m.score[0]=1;goalBanner=`⚽ ${m.home} GHI BÀN!`;ballX=395;ballY=95;vx=-5.5;vy=1.2}
    if(frame===48){m.score[1]=1;goalBanner=`⚽ ${m.away} GỠ HÒA!`;ballX=45;ballY=95;vx=5.5;vy=-1.4}
    if(frame===72){
      if(homeWins){m.score=[2,1];goalBanner=`🔥 ${m.home} VÀO! CHIẾN THẮNG!`;ballX=408;ballY=95;vx=0;vy=0}
      else{m.score=[1,2];goalBanner=`🔥 ${m.away} VÀO! CHIẾN THẮNG!`;ballX=32;ballY=95;vx=0;vy=0}
    }
    if(ctx){
      ctx.clearRect(0,0,440,190);
      for(let i=0;i<10;i++){ctx.fillStyle=i%2?'#166534':'#14532d';ctx.fillRect(i*44,0,44,190)}
      ctx.strokeStyle='rgba(255,255,255,.65)';ctx.lineWidth=2;
      ctx.strokeRect(16,14,408,162);
      ctx.beginPath();ctx.moveTo(220,14);ctx.lineTo(220,176);ctx.stroke();
      ctx.beginPath();ctx.arc(220,95,28,0,Math.PI*2);ctx.stroke();
      ctx.strokeRect(6,68,14,54);ctx.strokeRect(420,68,14,54);
      const drawP=(x,y,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,8.5,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.stroke()};
      const t=frame*0.18;
      drawP(90+Math.sin(t)*28,55+Math.cos(t)*22,'#38bdf8');
      drawP(150+Math.cos(t)*30,130+Math.sin(t)*20,'#38bdf8');
      drawP(290+Math.sin(t+1)*30,60+Math.cos(t)*20,'#f87171');
      drawP(350+Math.cos(t+1)*26,135+Math.sin(t)*22,'#f87171');
      ctx.fillStyle='#facc15';ctx.beginPath();ctx.arc(ballX,ballY,6.5,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#111';ctx.lineWidth=1;ctx.stroke();
      if(goalBanner&&(frame>22&&frame<36||frame>46&&frame<60||frame>=72)){
        ctx.fillStyle='rgba(0,0,0,.62)';ctx.fillRect(70,74,300,42);
        ctx.fillStyle='#fde047';ctx.font='bold 16px system-ui';ctx.textAlign='center';
        ctx.fillText(goalBanner,220,101);
      }
    }
    const hud=$('#pitchHud');
    if(hud)hud.textContent=`${m.home} ${m.score[0]} - ${m.score[1]} ${m.away} · ${frame<72?`Phút ${Math.min(90,Math.round(frame*1.25))}'`:'HẾT GIỜ'}`;
    if(frame>=86){
      clearInterval(iv);m.live=false;m.res=[...m.score];
      if(bet){
        const out=m.score[0]>m.score[1]?'h':m.score[0]<m.score[1]?'a':'d';
        const win=out===bet.pick;
        settleBet('Bóng Đá',`${m.home} ${m.score[0]}-${m.score[1]} ${m.away}`,win?bet.amt:-bet.amt,win?bet.amt*2:0);
        G.pending=G.pending.filter(x=>x.mid!==m.id);
        alert(win?`Đội bạn cược đã vào! Thắng +${fmt(bet.amt*2)} MC.`:`Đội bạn cược không vào, thua ${fmt(bet.amt)} MC.`);
      }
      saveG();renderHall();
    }
  },55);
}
const BET_BD=10000;
function bdBody(){
  if(!G.matches.length)newMatches();
  const active=G.matches.find(x=>x.id===G.activeMatchId)||G.matches[0];
  const pitchBox=E('div',{class:'pitch-box'},
    E('canvas',{id:'pitchCanvas',class:'pitch-canvas',width:440,height:190}),
    E('div',{id:'pitchHud',class:'pitch-hud'},active?`${active.home} ${active.score[0]} - ${active.score[1]} ${active.away}`:'Chọn trận để đá')
  );
  return [
    bot('Cược trận nào sẽ tự mô phỏng trực tiếp 2 đội đá banh ngay trên sân — đội nào vào thì thắng.','Bot Bình Luận'),
    pitchBox,
    ...G.matches.map(m=>{
      const has=G.pending.find(b=>b.mid===m.id);
      const status=m.res?`Tỉ số ${m.res[0]}-${m.res[1]} (${m.res[0]>m.res[1]?m.home+' vào':m.res[1]>m.res[0]?m.away+' vào':'Hòa'})`:m.live?'Đang đá trực tiếp...':'Sẵn sàng đá';
      const pk=(v,t)=>E('button',{class:'opt',disabled:m.live||!!has||balance()<BET_BD,onclick:()=>betBD(m,v)},t);
      return E('div',{class:'match'},
        E('div',{class:'when'},status),
        E('div',{class:'teams'},`${m.home} – ${m.away}`),
        has?E('div',{class:'gold'},`Đã cược ${has.pick==='h'?m.home:has.pick==='a'?m.away:'Hòa'} (${fmt(has.amt)} MC)`):'',
        E('div',{class:'row'},pk('h',m.home),pk('d','Hòa'),pk('a',m.away)),
        E('button',{class:'btn s',onclick:()=>playMatchSim(m,has)},m.live?'Đang đá...':'Xem mô phỏng trận này')
      )
    }),
    E('button',{class:'btn s',onclick:()=>{newMatches();renderHall()}},'Tạo cặp trận mới'),
    E('div',{class:'sub'},'Mỗi lượt đoán: 10.000 MC · Điểm chơi trên máy: '+fmt(balance())+' MC')
  ]
}
function betBD(m,pick){
  if(balance()<BET_BD)return alert('Không đủ điểm ảo.');
  setBalance(balance()-BET_BD);
  const bet={mid:m.id,pick,amt:BET_BD,game:'Bóng Đá',label:`${m.home} – ${m.away}`,t:Date.now()};
  G.pending.push(bet);saveG();playMatchSim(m,bet);
}

/* ---------- Hồ sơ ---------- */
function meView(){
  return [
    E('div',{class:'hdr big'},E('h1',{},'Hồ sơ')),
    E('div',{class:'profile'},avatar(S.me.name,false,96,S.me.avatar),E('h2',{style:'margin:6px 0 0;font-size:20px'},S.me.name),E('div',{class:'sub'},'+'+S.me.phone)),
    E('div',{class:'list',style:'padding:0 14px'},
      E('button',{class:'btn s',onclick:accountSheet},'Chỉnh sửa tài khoản'),
      E('button',{class:'btn s',onclick:()=>setupPush(true)},'Bật thông báo'),
      E('button',{class:'btn s',onclick:()=>dip?dip.prompt():alert('Android/Chrome: menu ⋮ → Cài đặt ứng dụng.\niPhone/Safari: nút Chia sẻ → Thêm vào Màn hình chính.')},'Cài ứng dụng lên máy'),
      E('button',{class:'btn s',style:'color:var(--bad)',onclick:()=>logout()},'Đăng xuất'))
  ]
}

/* ---------- Chat: menu, biệt danh, hình nền, ghim ---------- */
function profileSheet(c,u){
  const nick=getNickname(c.id,u.id,u.name);
  sheet(E('div',{style:'display:flex;flex-direction:column;align-items:center;gap:8px'},
    avatar(u.name,false,96,u.avatar),E('h2',{},nick),
    nick!==u.name?E('div',{class:'sub'},'Tên tài khoản: '+u.name):'',
    u.phone?E('div',{class:'sub'},'+'+u.phone):''))
}
async function chatMenu(c){
  let roles;
  try{roles=await api(`/api/convs/${c.id}/roles`)}catch(e){return alert(e.message)}
  const meId=Number(S.me.id),isOwner=roles.owner===meId,isAdmin=isOwner||roles.admins.includes(meId);
  const act=async(path,body,reopen=true)=>{
    try{await api(path,{body});s.remove();await loadConvs();const fresh=S.convs.find(x=>x.id===c.id);
      if(reopen&&fresh)openConv(fresh);else listUI()}
    catch(e){alert(e.message)}
  };
  const other=otherOf(c),isBlocked=other&&roles.blocked.includes(Number(other.id));
  const extraBtn=c.type==='group'
    ?E('button',{class:'btn s',style:'color:var(--bad)',onclick:()=>{if(confirm('Rời khỏi nhóm này?'))act(`/api/convs/${c.id}/leave`,{},false)}},'Rời khỏi nhóm')
    :other&&other.phone?E('button',{class:'btn s',style:'color:var(--bad)',onclick:()=>{
      if(isBlocked||confirm('Chặn '+other.name+'? Hai người sẽ không nhắn được cho nhau.'))act('/api/block',{userId:other.id,on:!isBlocked})
    }},isBlocked?'Bỏ chặn':'Chặn'):'';
  const del=E('button',{class:'btn s',style:'color:var(--bad)'},'Xóa đoạn chat (chỉ phía bạn)');
  const rows=c.type==='group'?(c.members||[]).map(u=>{
    const name=E('button',{class:'lnk',style:'flex:1',onclick:()=>profileSheet(c,u)},getNickname(c.id,u.id,u.name));
    const uid=Number(u.id),uAdmin=roles.admins.includes(uid);
    if(uid===roles.owner)name.append(' · Trưởng nhóm');else if(uAdmin)name.append(' · Quản trị viên');
    const canKick=isAdmin&&uid!==meId&&uid!==roles.owner&&(isOwner||!uAdmin)&&!!u.phone;
    const role=isOwner&&uid!==meId&&u.phone?E('button',{class:'lnk',onclick:()=>act(`/api/convs/${c.id}/admin`,{userId:uid,on:!uAdmin})},uAdmin?'Gỡ QTV':'Thêm QTV'):'';
    const kick=canKick?E('button',{class:'lnk',style:'color:var(--bad)',onclick:async()=>{
      if(!confirm('Xóa '+u.name+' khỏi nhóm?'))return;
      try{await api(`/api/convs/${c.id}/remove`,{body:{userId:u.id}});s.remove();await loadConvs();const fresh=S.convs.find(x=>x.id===c.id);if(fresh)openConv(fresh)}catch(e){alert(e.message)}
    }},'Xóa'):'';
    return E('div',{style:'display:flex;align-items:center;gap:8px;flex:none'},name,role,kick)
  }):[];
  const s=sheet(
    E('h2',{},convTitle(c)),
    rows.length?E('div',{style:'max-height:36vh;overflow:auto;display:flex;flex-direction:column'},rows):'',
    privacyRows(c,()=>s),
    E('button',{class:'btn s',onclick:()=>{s.remove();bgSheet(c)}},'Đổi hình nền'),
    c.type==='group'&&isAdmin?E('button',{class:'btn s',onclick:async()=>{
      const phone=prompt('Số điện thoại thành viên mới:');if(!phone)return;
      try{await api(`/api/convs/${c.id}/add`,{body:{phone}});s.remove();await loadConvs();const fresh=S.convs.find(x=>x.id===c.id);if(fresh)openConv(fresh)}catch(e){alert(e.message)}
    }},'Thêm thành viên'):'',
    extraBtn,del
  );
  del.onclick=async()=>{
    if(!confirm('Xóa đoạn chat này ở phía bạn? Người khác vẫn còn tin nhắn.'))return;
    try{await api(`/api/convs/${c.id}/hide`,{body:{}});s.remove();await loadConvs();listUI()}catch(e){alert(e.message)}
  }
}
async function loadReacts(cid){
  try{const rows=await api(`/api/convs/${cid}/reactions`);if(!S.cur||S.cur.id!==cid)return;S.reacts=rows;drawMsgs(false)}catch(e){}
}
function reactSheet(m){
  const s=sheet(E('div',{style:'display:flex;justify-content:space-around'},
    ['👍','❤️','😂','😮','😢','😡'].map(emoji=>E('button',{style:'font-size:30px',onclick:async()=>{
      s.remove();try{await api(`/api/convs/${m.conv}/react`,{body:{messageId:m.id,emoji}})}catch(e){alert(e.message)}
    }},emoji))))
}
async function applyBg(cid){
  try{
    const r=await api(`/api/convs/${cid}/bg`);
    const box=$('#msgs');if(!box||!S.cur||S.cur.id!==cid)return;
    const v=r.bg;box.style.background=!v?'':v.startsWith('linear-')?v:`url("${v}") center/cover no-repeat`
  }catch(e){}
}
function bgSheet(c){
  const set=async v=>{try{await api(`/api/convs/${c.id}/bg`,{method:'PUT',body:{bg:v||''}});s.remove();applyBg(c.id)}catch(e){alert(e.message)}};
  const colors=['linear-gradient(160deg,#1f2a44,#2a3a6b)','linear-gradient(160deg,#3b2458,#6b2d5c)','linear-gradient(160deg,#0f3d3a,#1b5e4a)','linear-gradient(160deg,#2b1d0e,#5c3b12)'];
  const file=E('input',{type:'file',accept:'image/*',class:'hide'});
  file.onchange=async()=>{
    const f=file.files[0];if(!f)return;
    try{const blob=await shrink(f);if(blob.size>4*1024*1024)throw new Error('Ảnh vượt quá 4MB.');const up=await api('/api/upload',{raw:true,type:blob.type||f.type,body:blob});set(up.url)}catch(e){alert(e.message)}
  };
  const s=sheet(E('h2',{},'Hình nền'),E('div',{style:'display:flex;justify-content:space-around'},colors.map((v,i)=>E('button',{'aria-label':'Nền '+(i+1),style:`width:54px;height:54px;border-radius:50%;background:${v}`,onclick:()=>set(v)}))),E('button',{class:'btn s',onclick:()=>file.click()},'Chọn ảnh từ máy'),file,E('button',{class:'lnk',onclick:()=>set(null)},'Dùng nền mặc định'))
}
async function loadExtra(cid){try{const r=await api(`/api/convs/${cid}/extra`);if(!S.cur||S.cur.id!==cid)return;S.extra=r;drawMsgs(false)}catch(e){}}
const typingOff=cid=>{try{return !!localStorage.getItem('notype:'+cid)}catch(e){return false}};
function pinSheet(){
  const pins=S.extra?.pins||[];
  const s=sheet(E('h2',{},'Tin nhắn đã ghim'),E('div',{style:'max-height:50vh;overflow:auto;display:flex;flex-direction:column;gap:8px'},pins.length?pins.map(p=>E('button',{class:'btn s',style:'text-align:left',onclick:()=>{s.remove();jumpToMessage(p.id)}},replyContent(p))):E('div',{class:'sub'},'Chưa có tin nhắn nào được ghim.')))
}
function privacyRows(c,parent){
  const readOff=!!S.extra?.readOff;
  return [
    E('button',{class:'btn s',onclick:()=>{parent().remove();pinSheet()}},'Tin nhắn đã ghim'),
    E('button',{class:'btn s',onclick:async()=>{try{await api(`/api/convs/${c.id}/readoff`,{method:'PUT',body:{off:!readOff}});parent().remove()}catch(e){alert(e.message)}}},'Thông báo đã đọc: '+(readOff?'Tắt':'Bật')),
    E('button',{class:'btn s',onclick:()=>{try{if(typingOff(c.id))localStorage.removeItem('notype:'+c.id);else localStorage.setItem('notype:'+c.id,'1')}catch(e){}parent().remove()}},'Chỉ báo đang nhập: '+(typingOff(c.id)?'Tắt':'Bật'))
  ]
}
function mentionNodes(text){
  if(!S.cur||S.cur.type!=='group')return [text];
  const tags=(S.cur.members||[]).map(u=>'@'+u.name).sort((a,b)=>b.length-a.length).map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  if(!tags.length)return [text];
  return text.split(new RegExp('('+tags.join('|')+')')).map((p,i)=>i%2?E('b',{style:'background:var(--hot);color:var(--hotT);border-radius:6px;padding:0 4px'},p):p)
}
const hhmm=t=>{const d=new Date(t),n=new Date();return d.toDateString()===n.toDateString()?pad(d.getHours())+':'+pad(d.getMinutes()):pad(d.getDate())+'/'+pad(d.getMonth()+1)};
const clock=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())};
const dayKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate()};
function dayLabel(t){
  const n=new Date(),y=new Date(n);y.setDate(n.getDate()-1);
  const k=dayKey(t),d=new Date(t);
  if(k===dayKey(n))return 'Hôm nay';if(k===dayKey(y))return 'Hôm qua';
  return d.getDate()+'/'+(d.getMonth()+1)+(d.getFullYear()!==n.getFullYear()?'/'+d.getFullYear():'')
}
function getNickname(cid,uid,fallback){return S.nicknames[`${cid}:${uid}`]||fallback||'?'}
function convTitle(c){
  if(!c)return 'Cuộc trò chuyện';if(c.type==='group')return c.title||'Nhóm';
  const other=(c.members||[]).find(m=>Number(m.id)!==Number(S.me?.id));
  return other?getNickname(c.id,other.id,other.name):c.title||'Cuộc trò chuyện'
}
async function loadNicknames(c){
  const rows=await api(`/api/convs/${c.id}/nicknames`);
  Object.keys(S.nicknames).forEach(k=>{if(k.startsWith(c.id+':'))delete S.nicknames[k]});
  rows.forEach(x=>{S.nicknames[`${c.id}:${x.userId}`]=x.nickname})
}
function refreshNicknameUI(c){
  if(!S.cur){drawList();return}
  if(S.cur.id!==c.id)return;
  const title=$('.hdr .tt h1');if(title)title.textContent=convTitle(c);drawMsgs(false)
}
function nicknameSheet(c){
  const members=(c.members||[]).filter(m=>Number(m.id)!==Number(S.me.id));
  if(!members.length)return alert('Không tìm thấy thành viên để đặt biệt danh.');
  const err=E('div',{class:'err'}),select=E('select',{});
  members.forEach(m=>select.append(E('option',{value:String(m.id)},m.name||'Người dùng')));
  const input=E('input',{placeholder:'Nhập biệt danh riêng',maxlength:40,autocomplete:'off'});
  const save=E('button',{class:'btn'},'Lưu biệt danh'),clear=E('button',{class:'btn s'},'Xóa biệt danh');
  const updateInput=()=>{input.value=getNickname(c.id,Number(select.value),'');if(input.value==='?')input.value=''};
  select.onchange=updateInput;updateInput();
  const s=sheet(E('h2',{},'Biệt danh riêng'),E('div',{class:'sub'},'Tên này chỉ hiển thị với bạn trong cuộc trò chuyện này.'),members.length>1?select:'',input,err,save,clear);
  const saveNickname=async value=>{
    err.textContent='';save.disabled=true;clear.disabled=true;
    try{
      const uid=Number(select.value);
      const result=await api(`/api/convs/${c.id}/nickname`,{method:'PUT',body:{userId:uid,nickname:value}});
      const key=`${c.id}:${uid}`;
      if(result.nickname)S.nicknames[key]=result.nickname;else delete S.nicknames[key];
      s.remove();refreshNicknameUI(c)
    }catch(e){err.textContent=e.message;save.disabled=false;clear.disabled=false}
  };
  save.onclick=()=>saveNickname(input.value.trim());clear.onclick=()=>saveNickname('');
  input.onkeydown=e=>{if(e.key==='Enter')save.click()}
}

/* ---------- API, đăng nhập ---------- */
async function api(path,opt={}){
  const r=await fetch(path,{
    method:opt.method||(opt.body?'POST':'GET'),
    headers:{...(opt.raw?{'Content-Type':opt.type}:{'Content-Type':'application/json'}),...(S.token?{Authorization:'Bearer '+S.token}:{})},
    body:opt.raw?opt.body:(opt.body&&JSON.stringify(opt.body))
  });
  const j=await r.json().catch(()=>({}));
  if(r.status===401&&S.token)logout(true);
  if(!r.ok)throw new Error(j.error||'Lỗi '+r.status);
  return j
}
function logout(silent){
  try{if(!silent&&S.token)api('/api/logout',{body:{}}).catch(()=>{})}catch(e){}
  localStorage.removeItem('tok');S.token=null;S.ws&&S.ws.close();S.me=null;S.nicknames={};S.convs=[];S.users={};S.msgs=[];S.replyDraft=null;S.loadingOlder=false;S.hasOlder=true;S.nodes=new Map();S.wallet=null;loginUI()
}
function loginUI(mode){
  if(mode!=='register')mode='login';app.textContent='';const login=mode==='login';
  const err=E('div',{class:'err'}),
    ph=E('input',{type:'tel',placeholder:'Số điện thoại, ví dụ 0912345678',autocomplete:'tel'}),
    name=E('input',{placeholder:'Tên của bạn',maxlength:40,class:login?'hide':''}),
    em=E('input',{type:'email',placeholder:'Email khôi phục mật khẩu',autocomplete:'email',class:login?'hide':''}),
    pw=E('input',{type:'password',placeholder:login?'Mật khẩu':'Tạo mật khẩu (từ 6 ký tự)',autocomplete:login?'current-password':'new-password'}),
    go=E('button',{class:'btn'},login?'Đăng nhập':'Tạo tài khoản'),
    sw=E('button',{class:'lnk'},login?'Chưa có tài khoản? Đăng ký':'Đã có tài khoản? Đăng nhập'),
    fg=E('button',{class:'lnk'+(login?'':' hide')},'Quên mật khẩu?');
  sw.onclick=()=>loginUI(login?'register':'login');fg.onclick=()=>forgotUI(ph.value);
  go.onclick=async()=>{
    err.textContent='';go.disabled=true;
    try{const r=await api(login?'/api/login':'/api/register',{body:{phone:ph.value,password:pw.value,name:name.value,email:em.value}});S.token=r.token;localStorage.setItem('tok',r.token);S.me=r.user;boot()}
    catch(e){err.textContent=e.message;go.disabled=false}
  };
  pw.onkeydown=e=>{if(e.key==='Enter')go.click()};
  app.append(E('div',{class:'center'},mark(),E('h1',{},login?'Chào mừng trở lại':'Tạo tài khoản'),E('div',{class:'sub'},login?'Đăng nhập bằng số điện thoại để nhắn tin với bạn bè.':'Chỉ mất một phút. Email dùng để lấy lại mật khẩu khi bạn quên.'),ph,name,em,pw,err,go,fg,sw))
}
function forgotUI(phone){
  app.textContent='';
  const err=E('div',{class:'err'}),ph=E('input',{type:'tel',placeholder:'Số điện thoại của bạn',value:phone||'',autocomplete:'tel'}),send=E('button',{class:'btn'},'Gửi mã về email'),code=E('input',{inputmode:'numeric',maxlength:6,placeholder:'Mã 6 số trong email'}),np=E('input',{type:'password',placeholder:'Mật khẩu mới (từ 6 ký tự)',autocomplete:'new-password'}),ok=E('button',{class:'btn'},'Đặt lại mật khẩu'),back=E('button',{class:'lnk'},'Quay lại đăng nhập'),info=E('div',{class:'sub'});
  const step2=E('div',{class:'hide',style:'display:flex;flex-direction:column;gap:12px'},code,np,ok);
  back.onclick=()=>loginUI();
  send.onclick=async()=>{err.textContent='';send.disabled=true;try{const r=await api('/api/forgot',{body:{phone:ph.value}});info.textContent=r.message;step2.classList.remove('hide');send.textContent='Gửi lại mã'}catch(e){err.textContent=e.message}setTimeout(()=>send.disabled=false,30000)};
  ok.onclick=async()=>{err.textContent='';ok.disabled=true;try{const r=await api('/api/reset',{body:{phone:ph.value,code:code.value,password:np.value}});S.token=r.token;localStorage.setItem('tok',r.token);S.me=r.user;boot()}catch(e){err.textContent=e.message;ok.disabled=false}};
  app.append(E('div',{class:'center'},mark(),E('h1',{},'Quên mật khẩu'),E('div',{class:'sub'},'Mã đặt lại sẽ được gửi về email bạn đã đăng ký.'),ph,send,info,step2,err,back))
}
function nameUI(){
  app.textContent='';const n=E('input',{placeholder:'Tên hiển thị',maxlength:40}),err=E('div',{class:'err'}),go=E('button',{class:'btn'},'Tiếp tục');
  go.onclick=async()=>{try{await api('/api/me',{method:'PUT',body:{name:n.value}});boot()}catch(e){err.textContent=e.message}};
  app.append(E('div',{class:'center'},mark(),E('h1',{},'Bạn tên gì?'),E('div',{class:'sub'},'Bạn bè sẽ thấy tên này trong cuộc trò chuyện.'),n,err,go))
}
async function boot(){
  try{S.me=await api('/api/me')}catch(e){return}
  if(!S.me.name||S.me.name===('+'+S.me.phone))return nameUI();
  connect();await loadConvs();mainUI('chat');setupPush();
  if(location.hash.startsWith('#c')){const c=S.convs.find(x=>x.id==location.hash.slice(2));c&&openConv(c)}
}
async function loadConvs(){
  S.convs=await api('/api/convs');S.users={};
  S.convs.forEach(c=>c.members.forEach(m=>{S.users[m.id]=m}));
  await Promise.all(S.convs.map(c=>loadNicknames(c).catch(()=>{})))
}

/* ---------- Màn chat ---------- */
function replyContent(m){
  if(!m)return 'Tin nhắn';if(m.recalled)return 'Tin nhắn đã được thu hồi';
  if(m.image)return '📷 Ảnh';if(m.video)return '🎬 Video';return m.text||'Tin nhắn'
}
function startReply(m){
  if(!m||m.recalled||m.pending)return;S.replyDraft=m;
  const box=$('#replyBox'),info=$('#replyInfo');if(!box||!info)return;
  const sender=Number(m.sender)===Number(S.me.id)?'Bạn':getNickname(S.cur?.id,m.sender,(S.users[m.sender]||{}).name||'Người gửi');
  info.textContent='';info.append(E('div',{class:'reply-title'},'Đang trả lời '+sender),E('div',{class:'reply-content'},replyContent(m)));
  box.classList.remove('hide');const ta=$('.bar textarea');if(ta)ta.focus()
}
function cancelReply(){S.replyDraft=null;$('#replyBox')?.classList.add('hide')}
function jumpToMessage(id){
  const target=S.nodes.get(id);
  if(target){target.scrollIntoView({behavior:'smooth',block:'center'});target.style.outline='2px solid var(--a2)';setTimeout(()=>{target.style.outline=''},1300);return}
  alert('Tin nhắn gốc hiện không nằm trong phần lịch sử đang tải.')
}
async function openConv(c){
  S.cur=c;S.replyDraft=null;S.msgs=[];S.nodes=new Map();S.loadingOlder=false;S.hasOlder=true;S.hallKey=null;
  history.replaceState(null,'','#c'+c.id);
  const title=convTitle(c);
  const msgs=E('div',{id:'msgs'}),
    ty=E('div',{class:'typing',id:'ty'}),
    replyInfo=E('div',{class:'reply-info',id:'replyInfo'}),
    replyBox=E('div',{class:'reply-bar hide',id:'replyBox'},replyInfo,E('button',{type:'button','aria-label':'Hủy trả lời',onclick:cancelReply},'✕')),
    ta=E('textarea',{rows:1,placeholder:'Nhắn tin hoặc gõ /yapping…','aria-label':'Tin nhắn'}),
    file=E('input',{type:'file',accept:'image/*',multiple:'',class:'hide'}),
    videoFile=E('input',{type:'file',accept:'video/mp4,video/webm,video/quicktime',class:'hide'}),
    send=E('button',{class:'send idle','aria-label':'Gửi'},ic('send')),
    pic=E('button',{class:'ic','aria-label':'Gửi ảnh'},ic('image')),
    vid=E('button',{class:'ic','aria-label':'Gửi video'},ic('video')),
    back=E('button',{class:'ic','aria-label':'Quay lại',onclick:()=>{listUI();loadConvs().then(()=>{if(!S.cur)drawList()})}},ic('back')),
    editNick=E('button',{class:'ic','aria-label':'Đổi biệt danh',title:'Đổi biệt danh',onclick:()=>nicknameSheet(c)},'✎');
  const quickPresets=[{label:'/yapping',val:'/yapping - '},{label:'/stopyapping',val:'/stopyapping'},{label:'/help',val:'/help'}];
  const quickBar=E('div',{class:'quick-cmds'},quickPresets.map(p=>E('button',{type:'button',class:'qcmd',onclick:()=>{ta.value=p.val;grow();ta.focus()}},p.label)));

  app.textContent='';
  app.append(E('div',{class:'scr fwd'},
    E('div',{class:'hdr chatbar'},back,
      E('div',{role:'button','aria-label':'Xem hồ sơ',style:'cursor:pointer',onclick:()=>otherOf(c)?profileSheet(c,otherOf(c)):chatMenu(c)},avatar(title,c.type==='group',38,picOf(c))),
      E('div',{class:'tt'},E('h1',{},title),c.type==='group'?E('small',{},c.members.length+' thành viên'):''),
      editNick,E('button',{class:'ic','aria-label':'Tùy chọn',onclick:()=>chatMenu(c)},'⋯')),
    msgs,ty,replyBox,quickBar,
    E('div',{class:'bar'},E('div',{class:'field'},pic,vid,file,videoFile,ta),send)
  ));

  msgs.addEventListener('scroll',()=>{if(msgs.scrollTop<=80)loadOlder(c)},{passive:true});
  try{
    const initial=await api(`/api/convs/${c.id}/messages`);
    if(!S.cur||S.cur.id!==c.id)return;
    S.msgs=initial;S.hasOlder=initial.length>=50;
    drawMsgs(false,false,true);applyBg(c.id);S.reacts=[];loadReacts(c.id);S.extra=null;loadExtra(c.id);
    api(`/api/convs/${c.id}/read`,{body:{}});c.unread=0;
  }catch(e){
    msgs.append(E('div',{class:'empty'},E('p',{},'Không tải được tin nhắn. Hãy thử mở lại cuộc trò chuyện.')));return
  }

  const grow=()=>{ta.style.height='auto';ta.style.height=Math.min(120,ta.scrollHeight)+'px';send.classList.toggle('idle',!ta.value.trim())};
  if(S.draft){ta.value=S.draft;S.draft=null;grow()}
  const doSend=async(image=null,video=null)=>{
    const text=ta.value.trim(),reply=S.replyDraft;
    if(!text&&!image&&!video)return;
    ta.value='';sug.textContent='';grow();
    const tmp={id:'p'+(++S.pid),conv:c.id,sender:S.me.id,text,image:image||null,video:video||null,replyTo:reply?reply.id:null,reply:reply?{id:reply.id,sender:reply.sender,text:reply.text,image:reply.image,video:reply.video,recalled:reply.recalled}:null,recalled:false,created:Date.now(),pending:true};
    S.msgs.push(tmp);S.replyDraft=null;replyBox.classList.add('hide');drawMsgs(true);
    try{const real=await api(`/api/convs/${c.id}/messages`,{body:{text,image,video,replyTo:reply?reply.id:null}});settle(tmp.id,real)}
    catch(e){const k=S.msgs.findIndex(x=>x.id===tmp.id);if(k>=0)S.msgs.splice(k,1);S.replyDraft=reply;if(reply)startReply(reply);drawMsgs(false);ta.value=text;grow();alert(e.message)}
  };
  let lt=0;
  const sug=E('div',{style:'display:flex;gap:8px;overflow-x:auto;padding:0 12px;flex:none'});
  replyBox.before(sug);
  const suggest=()=>{
    sug.textContent='';if(c.type!=='group')return;
    const end=ta.selectionStart,hit=ta.value.slice(0,end).match(/(^|\s)@([^@\n]{0,40})$/);if(!hit)return;
    const key=hit[2].toLowerCase();
    (c.members||[]).filter(u=>Number(u.id)!==Number(S.me.id)&&u.name.toLowerCase().startsWith(key)).forEach(u=>{
      const b=E('button',{class:'btn s',style:'width:auto;flex:none;padding:7px 12px'},'@'+u.name);
      b.onpointerdown=e=>e.preventDefault();
      b.onclick=()=>{ta.setRangeText('@'+u.name+' ',end-hit[2].length-1,end,'end');sug.textContent='';grow();ta.focus()};
      sug.append(b)
    })
  };
  ta.oninput=()=>{grow();suggest();if(!typingOff(c.id)&&S.ws&&S.ws.readyState===1&&Date.now()-lt>2500){lt=Date.now();S.ws.send(JSON.stringify({type:'typing',conv:c.id}))}};
  ta.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!/Mobi|Android/i.test(navigator.userAgent)){e.preventDefault();doSend()}};
  send.addEventListener('pointerdown',e=>e.preventDefault());send.onclick=()=>doSend();
  pic.onclick=()=>file.click();vid.onclick=()=>videoFile.click();
  file.onchange=async()=>{
    const list=[...file.files];if(!list.length)return;if(list.length>10){alert('Mỗi lần chọn tối đa 10 ảnh.');file.value='';return}
    pic.style.opacity='.4';pic.disabled=true;const failed=[];
    for(const f of list){
      try{if(!f.type.startsWith('image/'))throw new Error('Tệp này không phải ảnh.');if(f.size>4*1024*1024)throw new Error('Ảnh vượt quá 4MB.');const blob=await shrink(f);const r=await api('/api/upload',{raw:true,type:blob.type||f.type,body:blob});if(!S.cur||S.cur.id!==c.id)break;await doSend(r.url)}
      catch(e){failed.push(f.name+': '+e.message)}
    }
    if(failed.length)alert('Không gửi được:\n'+failed.join('\n'));
    pic.style.opacity='';pic.disabled=false;file.value=''
  };
  videoFile.onchange=async()=>{
    const f=videoFile.files[0];if(!f)return;vid.style.opacity='.4';
    try{const allowed=['video/mp4','video/webm','video/quicktime'];if(!allowed.includes(f.type))throw new Error('Chỉ hỗ trợ video MP4, WebM hoặc MOV.');if(f.size>100*1024*1024)throw new Error('Video vượt quá 100MB.');const r=await api('/api/upload',{raw:true,type:f.type,body:f});await doSend(null,r.url)}
    catch(e){alert(e.message)}
    vid.style.opacity='';videoFile.value=''
  }
}
async function loadOlder(c){
  const box=$('#msgs');if(!box||!S.cur||S.cur.id!==c.id||S.loadingOlder||!S.hasOlder||!S.msgs.length)return;
  const first=S.msgs.find(m=>!m.pending);if(!first)return;S.loadingOlder=true;
  try{
    const older=await api(`/api/convs/${c.id}/messages?before=${encodeURIComponent(first.id)}`);
    if(!S.cur||S.cur.id!==c.id)return;
    if(!Array.isArray(older)||older.length===0){S.hasOlder=false;return}
    if(older.length<50)S.hasOlder=false;
    const existing=new Set(S.msgs.filter(m=>!m.pending).map(m=>String(m.id)));
    const newOlder=older.filter(m=>!existing.has(String(m.id)));
    if(!newOlder.length){S.hasOlder=false;return}
    S.msgs=[...newOlder,...S.msgs.filter(m=>!m.pending),...S.msgs.filter(m=>m.pending)];
    drawMsgs(false,true)
  }finally{S.loadingOlder=false}
}
async function recallMessage(m){
  if(!m||m.pending||m.recalled||Number(m.sender)!==Number(S.me.id))return;
  if(!confirm('Bạn muốn thu hồi tin nhắn này cho mọi người?'))return;
  try{
    const updated=await api(`/api/convs/${m.conv}/messages/${m.id}/recall`,{body:{}});
    const idx=S.msgs.findIndex(x=>String(x.id)===String(m.id));
    if(idx>=0){S.msgs[idx]=updated;drawMsgs(false)}
    loadConvs().then(()=>{if(!S.cur)drawList()}).catch(()=>{})
  }catch(e){alert(e.message)}
}
function shrink(f){
  return new Promise((ok,no)=>{
    if(f.type==='image/gif'||f.size<400e3)return ok(f);
    const i=new Image();
    i.onload=()=>{
      const k=Math.min(1,1600/Math.max(i.width,i.height)),c=document.createElement('canvas');
      c.width=i.width*k;c.height=i.height*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);
      c.toBlob(b=>b?ok(b):no(new Error('Không đọc được ảnh')),'image/jpeg',.82)
    };
    i.onerror=()=>no(new Error('Không đọc được ảnh'));i.src=URL.createObjectURL(f)
  })
}
function toBottom(box,smooth){requestAnimationFrame(()=>box.scrollTo({top:box.scrollHeight,behavior:smooth?'smooth':'auto'}))}

function drawMsgs(animate=false,preservePosition=false,forceBottom=false){
  const box=$('#msgs');if(!box||!S.cur)return;
  const oldHeight=box.scrollHeight,oldTop=box.scrollTop,near=oldHeight-oldTop-box.clientHeight<160;
  box.textContent='';S.nodes=new Map();
  const sorted=[...S.msgs].sort((a,b)=>{
    if(a.pending&&b.pending)return a.created-b.created;
    if(a.pending)return 1;if(b.pending)return -1;return Number(a.id)-Number(b.id)
  });
  let lastSender=null,lastNode=null,lastTime=0,lastDay=null;
  sorted.forEach(m=>{
    const me=Number(m.sender)===Number(S.me.id),dk=dayKey(m.created);
    if(dk!==lastDay){box.append(E('div',{class:'day'},dayLabel(m.created)));lastDay=dk;lastSender=null;lastNode=null}
    const cont=lastSender===m.sender&&lastNode&&m.created-lastTime<5*60000;
    const senderObj=S.users[m.sender]||{};
    const isBotCard=!me&&(/MikaBot|ChatBot/i.test(senderObj.name||'')||/DANH SÁCH LỆNH|🗣️ Đã bật yapping|🛑 Đã dừng yapping/i.test(m.text||''));
    if(!cont&&S.cur.type==='group'&&!me){
      const nm=getNickname(S.cur.id,m.sender,senderObj.name||'?');
      box.append(E('div',{class:'who w'+hue(nm),style:'display:flex;align-items:center;gap:6px;cursor:pointer',onclick:()=>senderObj.id&&profileSheet(S.cur,senderObj)},avatar(senderObj.name||nm,false,26,senderObj.avatar),nm))
    }
    if(cont&&lastNode)lastNode.classList.remove('tail');
    const isRecalled=!!m.recalled;
    const d=E('div',{class:'m tail'+(me?' me':'')+(cont?'':' first')+(m.pending?' pending':'')+(animate?'':' old')
      +(m.image&&!m.text?' pic':'')+(isRecalled?' recalled':'')+(isBotCard?' bot-card':'')});
    if(isRecalled){
      d.append(document.createTextNode('Tin nhắn đã được thu hồi'));
    }else{
      if(isBotCard)d.append(E('div',{class:'card-tag'},'🤖 MikaBot'));
      if(m.reply){
        const senderName=Number(m.reply.sender)===Number(S.me.id)?'Bạn':getNickname(S.cur.id,m.reply.sender,(S.users[m.reply.sender]||{}).name||'Người gửi');
        const preview=E('div',{class:'reply-preview'},E('strong',{},senderName+': '),replyContent(m.reply));
        preview.onclick=()=>{if(m.reply.id)jumpToMessage(m.reply.id)};
        d.append(preview)
      }
      if(m.image){
        const im=E('img',{src:m.image,loading:'lazy',alt:'Ảnh',decoding:'async'});
        im.onclick=()=>{const lb=E('div',{class:'lb',onclick:()=>lb.remove()},E('img',{src:m.image}));document.body.append(lb)};
        d.append(im)
      }
      if(m.video){
        const player=E('video',{controls:'',playsinline:'',preload:'metadata'});
        player.append(E('source',{src:m.video,type:m.video.endsWith('.webm')?'video/webm':m.video.endsWith('.mov')?'video/quicktime':'video/mp4'}));
        player.append('Trình duyệt không hỗ trợ phát video.');
        d.append(player)
      }
      if(m.text)d.append(...mentionNodes(m.text))
    }
    d.append(E('span',{class:'t'},clock(m.created)));
    if(!m.pending&&!isRecalled){
      const actions=E('div',{class:'actions'});
      const replyBtn=E('button',{type:'button'},'Trả lời');
      replyBtn.onclick=e=>{e.stopPropagation();startReply(m)};
      actions.append(replyBtn);
      const pinned=(S.extra?.pins||[]).some(p=>String(p.id)===String(m.id));
      actions.append(E('button',{type:'button',onclick:async e=>{e.stopPropagation();try{await api(`/api/convs/${m.conv}/pin`,{body:{messageId:m.id}})}catch(err){alert(err.message)}}},pinned?'Bỏ ghim':'Ghim'));
      actions.append(E('button',{type:'button',onclick:e=>{e.stopPropagation();reactSheet(m)}},'Thả icon'));
      if(me){
        const recall=E('button',{type:'button'},'Thu hồi');
        recall.onclick=e=>{e.stopPropagation();recallMessage(m)};
        actions.append(recall)
      }
      d.append(actions)
    }
    const count={};
    (S.reacts||[]).filter(r=>String(r.mid)===String(m.id)).forEach(r=>count[r.emoji]=(count[r.emoji]||0)+1);
    if(!isRecalled&&Object.keys(count).length){
      d.append(E('div',{style:'clear:both;font-size:14px'},Object.entries(count).map(([k,n])=>k+(n>1?n:'')).join(' ')))
    }
    box.append(d);S.nodes.set(m.id,d);
    lastSender=m.sender;lastNode=d;lastTime=m.created
  });
  const mine=sorted.filter(m=>!m.pending&&Number(m.sender)===Number(S.me.id)).pop();
  if(mine&&S.nodes.get(mine.id)){
    const who=(S.extra?.seen||[]).filter(x=>Number(x.last)>=Number(mine.id)&&S.users[x.uid]?.phone).map(x=>getNickname(S.cur.id,x.uid,S.users[x.uid].name));
    if(who.length)S.nodes.get(mine.id).after(E('div',{style:'align-self:flex-end;font-size:11px;color:var(--m)'},S.cur.type==='group'?'Đã xem: '+who.join(', '):'Đã xem'))
  }
  if(preservePosition){box.scrollTop=oldTop+(box.scrollHeight-oldHeight);return}
  if(forceBottom||near||animate)toBottom(box,animate);
}
function settle(tid,real){
  const i=S.msgs.findIndex(x=>x.id===tid),dup=S.msgs.findIndex(x=>String(x.id)===String(real.id));
  if(i<0){if(dup<0){S.msgs.push(real);drawMsgs(true)}return}
  if(dup>=0){S.msgs.splice(i,1);drawMsgs(false);return}
  S.msgs[i]=real;drawMsgs(false)
}

/* ---------- WebSocket ---------- */
function connect(){
  if(S.ws)S.ws.close();
  const ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws?token='+S.token);
  S.ws=ws;
  ws.onmessage=async e=>{
    let d;try{d=JSON.parse(e.data)}catch{return}
    if(d.type==='message'){
      const m=d.msg;
      if(S.cur&&String(S.cur.id)===String(m.conv)){
        if(!S.msgs.find(x=>String(x.id)===String(m.id))){
          const pend=m.sender===S.me.id&&S.msgs.find(x=>x.pending&&x.text===m.text&&(x.image||null)===(m.image||null)&&(x.video||null)===(m.video||null));
          if(pend)settle(pend.id,m);else{S.msgs.push(m);drawMsgs(true)}
          if(m.sender!==S.me.id&&document.visibilityState==='visible')api(`/api/convs/${m.conv}/read`,{body:{}})
        }
      }else{await loadConvs();if(!S.cur)drawList()}
    }else if(d.type==='recall'){
      const m=d.msg;
      if(S.cur&&String(S.cur.id)===String(d.conv)){const idx=S.msgs.findIndex(x=>String(x.id)===String(d.messageId));if(idx>=0){S.msgs[idx]=m;drawMsgs(false)}}
      await loadConvs();if(!S.cur)drawList()
    }else if(d.type==='extra'){if(S.cur&&S.cur.id===d.conv)loadExtra(d.conv)}
    else if(d.type==='bg'){if(S.cur&&S.cur.id===d.conv)applyBg(d.conv)}
    else if(d.type==='react'){if(S.cur&&S.cur.id===d.conv)loadReacts(d.conv)}
    else if(d.type==='conv'){await loadConvs();if(S.cur&&!S.convs.some(x=>x.id===S.cur.id)){listUI()}else if(!S.cur)drawList()}
    else if(d.type==='typing'&&S.cur&&S.cur.id===d.conv){
      const n=getNickname(S.cur.id,d.user,(S.users[d.user]||{}).name||'');
      const t=$('#ty');if(t){t.textContent=n+' đang nhập…';clearTimeout(S.tt);S.tt=setTimeout(()=>t.textContent='',3000)}
    }
  };
  ws.onclose=()=>{if(S.token)setTimeout(()=>{if(S.token&&S.ws===ws)connect()},2000)}
}
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible'&&S.token){if(!S.ws||S.ws.readyState>1)connect();if(S.cur)openConvRefresh();if(S.tab==='wallet'||S.tab==='earn'||S.hallKey==='bank')loadWallet()}
});
async function openConvRefresh(){
  if(!S.cur)return;const id=S.cur.id;
  try{
    const got=await api(`/api/convs/${id}/messages`);if(!S.cur||S.cur.id!==id)return;
    const pending=S.msgs.filter(x=>x.pending),byId=new Map();
    S.msgs.filter(x=>!x.pending).forEach(m=>byId.set(String(m.id),m));
    got.forEach(m=>byId.set(String(m.id),m));
    S.msgs=[...Array.from(byId.values()).sort((a,b)=>Number(a.id)-Number(b.id)),...pending];
    const box=$('#msgs'),oldTop=box?box.scrollTop:0,oldHeight=box?box.scrollHeight:0,wasNear=box?oldHeight-oldTop-box.clientHeight<160:true;
    drawMsgs(false);if(!wasNear&&box)box.scrollTop=oldTop+(box.scrollHeight-oldHeight)
  }catch(e){}
}

/* ---------- Sheet, tạo chat, tài khoản, thông báo ---------- */
function sheet(...kids){
  const s=E('div',{class:'sheet',onclick:e=>{if(e.target===s)s.remove()}},E('div',{},E('div',{class:'grab'}),...kids));
  document.body.append(s);const rm=s.remove.bind(s);let closing=false;
  s.remove=()=>{if(closing)return;closing=true;s.style.opacity=0;setTimeout(rm,160)};return s
}
function newSheet(){
  const err=E('div',{class:'err'}),ph=E('input',{type:'tel',placeholder:'Số điện thoại của bạn bè',autocomplete:'off'}),go=E('button',{class:'btn'},'Bắt đầu chat'),g=E('button',{class:'btn s'},'Tạo nhóm');
  const s=sheet(E('h2',{},'Chat mới'),E('div',{class:'sub'},'Bạn bè cần đã có tài khoản MikaChat.'),ph,err,go,g);
  go.onclick=async()=>{try{const c=await api('/api/convs',{body:{type:'dm',phones:[ph.value]}});await loadConvs();s.remove();openConv(S.convs.find(x=>x.id===c.id)||c)}catch(e){err.textContent=e.message}};
  g.onclick=()=>{
    s.remove();
    const err=E('div',{class:'err'}),t=E('input',{placeholder:'Tên nhóm',maxlength:40}),p=E('textarea',{rows:3,placeholder:'Số điện thoại các thành viên, cách nhau bằng dấu phẩy',style:'resize:none'}),go=E('button',{class:'btn'},'Tạo nhóm');
    const s2=sheet(E('h2',{},'Nhóm mới'),t,p,err,go);
    go.onclick=async()=>{try{const c=await api('/api/convs',{body:{type:'group',title:t.value,phones:p.value.split(/[,\n;]+/).map(x=>x.trim()).filter(Boolean)}});await loadConvs();s2.remove();openConv(S.convs.find(x=>x.id===c.id)||c)}catch(e){err.textContent=e.message}}
  }
}
function accountSheet(){
  const n=E('input',{value:S.me.name,maxlength:40,'aria-label':'Tên'}),sv=E('button',{class:'btn'},'Lưu tên'),lo=E('button',{class:'lnk',style:'color:var(--bad)'},'Đăng xuất'),nt=E('button',{class:'btn s'},'Bật thông báo'),ins=E('button',{class:'btn s'},'Cài ứng dụng lên máy');
  ins.onclick=()=>dip?dip.prompt():alert('Android/Chrome: menu ⋮ → Cài đặt ứng dụng.\niPhone/Safari: nút Chia sẻ → Thêm vào Màn hình chính.');
  const af=E('input',{type:'file',accept:'image/*',class:'hide'}),ab=E('button',{class:'btn s',onclick:()=>af.click()},'Đổi ảnh đại diện');
  af.onchange=async()=>{
    const f=af.files[0];if(!f)return;ab.disabled=true;
    try{const blob=await shrink(f);if(blob.size>4*1024*1024)throw new Error('Ảnh vượt quá 4MB.');const up=await api('/api/upload',{raw:true,type:blob.type||f.type,body:blob});await api('/api/me/avatar',{method:'PUT',body:{avatar:up.url}});S.me.avatar=up.url;s.remove();await loadConvs();mainUI(S.tab)}catch(e){alert(e.message)}ab.disabled=false
  };
  const em=E('input',{type:'email',placeholder:'Email khôi phục mật khẩu',value:S.me.email||'','aria-label':'Email'}),pwc=E('input',{type:'password',placeholder:'Mật khẩu hiện tại (để đổi email)',autocomplete:'current-password'}),esv=E('button',{class:'btn s'},'Lưu email'),emsg=E('div',{class:'sub'},S.me.email?'':'Chưa có email khôi phục.');
  esv.onclick=async()=>{try{const r=await api('/api/me/email',{method:'PUT',body:{email:em.value,password:pwc.value}});S.me.email=r.email;pwc.value='';emsg.textContent='Đã lưu email.'}catch(e){emsg.textContent=e.message}};
  const s=sheet(E('div',{style:'display:flex;align-items:center;gap:14px'},avatar(S.me.name,false,52,S.me.avatar),E('div',{},E('h2',{},'Tài khoản'),E('div',{class:'sub'},'+'+S.me.phone))),ab,af,n,sv,em,pwc,esv,emsg,nt,ins,lo);
  sv.onclick=async()=>{try{await api('/api/me',{method:'PUT',body:{name:n.value}});S.me.name=n.value.trim();s.remove();mainUI(S.tab)}catch(e){alert(e.message)}};
  lo.onclick=()=>{s.remove();logout()};nt.onclick=()=>setupPush(true)
}
async function setupPush(force=false){
  try{
    if(!('serviceWorker' in navigator))throw new Error('Trình duyệt không hỗ trợ Service Worker.');
    if(!('PushManager' in window)||!('Notification' in window))throw new Error('Thiết bị chưa hỗ trợ Web Push.');
    if(!window.isSecureContext)throw new Error('Ứng dụng cần chạy bằng HTTPS mới sử dụng được thông báo.');
    let permissionPromise=null;
    if(Notification.permission==='default'&&force)permissionPromise=Notification.requestPermission();
    if(Notification.permission==='default'&&!force){showBanner();return}
    if(Notification.permission==='denied')throw new Error('Quyền thông báo đang bị chặn.');
    let permission=Notification.permission;
    if(permissionPromise)permission=await permissionPromise;
    if(permission!=='granted')throw new Error('Bạn chưa cấp quyền thông báo cho ứng dụng.');
    const reg=await navigator.serviceWorker.ready;
    if(!reg||!reg.pushManager)throw new Error('Service Worker chưa sẵn sàng.');
    const result=await api('/api/vapid'),key=result&&result.key;
    if(!key)throw new Error('Máy chủ chưa cung cấp khóa Push.');
    const padding='='.repeat((4-key.length%4)%4),base64=key.replace(/-/g,'+').replace(/_/g,'/')+padding;
    const u8=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
    let sub=await reg.pushManager.getSubscription();
    if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u8});
    await api('/api/push',{body:{subscription:sub.toJSON()}});
    alert('Đã bật thông báo thành công!');
  }catch(e){
    if(force)alert('Không bật được thông báo: '+(e&&e.message?e.message:'Lỗi không xác định.'));
  }
}
function showBanner(){
  const sc=$('.scr');if(!sc||!$('#convs')||$('.banner'))return;
  const b=E('div',{class:'banner'},'Bật thông báo để không lỡ tin nhắn',E('button',{onclick:()=>{b.remove();setupPush(true)}},'Bật'));
  sc.insertBefore(b,sc.children[1]||null)
}
let dip;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();dip=e});
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
S.token?boot():loginUI();
</script>
</body>
</html>
