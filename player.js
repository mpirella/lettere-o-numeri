"use strict";
const $=id=>document.getElementById(id);
const fmt=s=>Math.floor(Math.round(s)/60)+":"+String(Math.round(s)%60).padStart(2,"0");
const pad=n=>String(n).padStart(2,"0");
const sideTracks=s=>TRACKS.filter(t=>t.side===s);
const total=l=>l.reduce((a,t)=>a+t.duration,0);
const sideTime=s=>fmt(total(sideTracks(s)));
let mounted=false, mounting=false;
let side="A", selected=TRACKS[0], detail=TRACKS[0], position=0, running=false, finished=false, flipping=false, rotation=0, flipStart=0, flipTarget="B", last=performance.now(), armAngle=0, renderAt=0, pendingTrack=null, pendingRun=false;
let drag=null,dragEnd=0,spin=0;
let cue=null, startingAudio=false, needleDown=false, needleHeight=1, playToken=0, playbackError="";
const canvas=$("deck"),ctx=canvas.getContext("2d"),W=1000,H=780,CX=375,CY=369, R=319,PX=832,PY=145,L=499;
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
const audio=new Audio();audio.preload="auto";
const active=()=>running||!!cue||startingAudio;
const ease=p=>p*p*(3-2*p);
const circle=(c,x,y,r,fill,stroke,width=1)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}};
function ring(c,x,y,r,w,color){circle(c,x,y,r,null,color,w)}
function radial(c,x,y,r,stops){const g=c.createRadialGradient(x-r*.22,y-r*.25,r*.05,x,y,r);stops.forEach(([a,b])=>g.addColorStop(a,b));return g}
function linear(c,x,y,x2,y2,stops){const g=c.createLinearGradient(x,y,x2,y2);stops.forEach(([a,b])=>g.addColorStop(a,b));return g}
function round(c,x,y,w,h,r,fill,stroke){c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.stroke()}}
function label(c,t,x,y,size=12,color="#c2c3c0",align="left",weight="500"){c.fillStyle=color;c.font=weight+" "+size+"px Arial";c.textAlign=align;c.textBaseline="middle";c.fillText(t,x,y)}
let seed=123456;function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
const background=document.createElement("canvas");background.width=W;background.height=H;
const bg=background.getContext("2d");
function makeBase(){
  round(bg,4,4,992,772,7,linear(bg,0,0,1000,780,[[0,"#515453"],[.11,"#303332"],[.6,"#232525"],[1,"#353837"]]),"#171818");
  // dense subtle powder-coat grain and the brushed edge of the metal chassis
  seed=10;for(let i=0;i<65000;i++){bg.fillStyle=rnd()>.5?"rgba(255,255,255,.025)":"rgba(0,0,0,.065)";bg.fillRect(7+rnd()*985,7+rnd()*766,1,1)}
  round(bg,5,5,990,770,6,null,"#737775");round(bg,12,12,976,756,4,null,"#181b1a");
  for(const [x,y] of [[22,22],[978,22],[22,758],[978,758]]){circle(bg,x,y,4,"#1b1d1d","#4f5353");bg.strokeStyle="#858988";bg.beginPath();bg.moveTo(x-2,y+2);bg.lineTo(x+2,y-2);bg.stroke()}
  // raised rotating aluminum platter, rubber mat, stroboscopic rim
  bg.save();bg.shadowBlur=16;bg.shadowOffsetX=4;bg.shadowOffsetY=9;bg.shadowColor="#000b";circle(bg,CX,CY,349,"#080a0a");bg.restore();
  circle(bg,CX,CY,344,linear(bg,30,40,700,745,[[0,"#9ea2a0"],[.2,"#e4e6e3"],[.39,"#6b6e6c"],[.56,"#d7dad8"],[.83,"#444948"],[1,"#a4a8a6"]]),"#171918",2);
  ring(bg,CX,CY,339,3,"#090b0b");ring(bg,CX,CY,330,3,"#151717");ring(bg,CX,CY,323,2,"#bdc1bd");
  for(let row=0;row<3;row++){const radius=326+row*5;for(let i=0;i<192;i++){const a=i/192*2*Math.PI+(row%2)*.012;const x=CX+Math.cos(a)*radius,y=CY+Math.sin(a)*radius;circle(bg,x,y,1.58,row===1?"#dce0dc":"#9fa3a1","#272b29",.65)}}
  circle(bg,CX,CY,321,radial(bg,CX,CY,321,[[0,"#262827"],[.4,"#202220"],[.93,"#181a19"],[1,"#0c0e0d"]]));
  // The actual empty platter: a dark rubber mat, not a second record.
  for(let r=46;r<=310;r+=52){ring(bg,CX,CY,r,2.1,"#0c0e0d");ring(bg,CX,CY,r+2,.9,"#333632")}
  circle(bg,CX,CY,27,"#252725","#111312");ring(bg,CX,CY,23,.9,"#3d413d");
  // 45 rpm adapter and its recess
  circle(bg,67,65,41,"#0f1211","#474b49",2);
  circle(bg,67,65,32,radial(bg,67,65,32,[[0,"#e0e1dc"],[.52,"#909693"],[1,"#c9ceca"]]),"#1b1e1d");
  for(let r=9;r<31;r+=1.2)ring(bg,67,65,r,.7,"rgba(255,255,255,.10)");
  circle(bg,67,65,5,"#1b1e1c");
  // Tonearm swivel assembly, machined steel
  bg.save();bg.shadowColor="#000a";bg.shadowBlur=8;bg.shadowOffsetY=5;circle(bg,PX,PY,89,"#111313");bg.restore();
  circle(bg,PX,PY,84,radial(bg,PX,PY,84,[[0,"#464a49"],[.72,"#313434"],[.87,"#111313"],[1,"#555754"]]),"#111",3);
  ring(bg,PX,PY,66,2,"#737773");ring(bg,PX,PY,58,4,"#101212");
  circle(bg,PX,PY,43,radial(bg,PX,PY,43,[[0,"#ced1cf"],[.4,"#969c98"],[.68,"#515653"],[1,"#c8cbc5"]]),"#111",2);
  for(let a=0;a<2*Math.PI;a+=Math.PI/7){const x=PX+Math.cos(a)*72,y=PY+Math.sin(a)*72;circle(bg,x,y,2,"#acb0ac")}
  circle(bg,946,242,19,radial(bg,946,242,19,[[0,"#c1c5c1"],[.5,"#666b68"],[1,"#303332"]]),"#858985");
  label(bg,"ANTI-SKATE",946,275,9,"#a7aaa6","center");
  // Rest for arm, cue lift and hardware
  round(bg,832,356,24,112,5,"#191b1a","#737774");round(bg,840,367,9,95,2,"#343937");
  circle(bg,812,400,16,radial(bg,812,400,16,[[0,"#f1f3f1"],[.4,"#9da19f"],[1,"#454b47"]]),"#111");
  round(bg,801,423,9,70,3,"#101312","#626764");
  // right-hand speed slider (visual hardware, fixed 33⅓)
  round(bg,915,348,42,242,3,"#141817","#6d706e");round(bg,932,370,7,200,2,"#080a0a");
  for(let i=0;i<13;i++){let y=370+i*16.5;bg.fillStyle="#a5a9a5";bg.fillRect(916,y,i===6?12:7,1)}
  round(bg,912,460,43,17,2,linear(bg,912,460,912,478,[[0,"#f1f2ed"],[.4,"#858b86"],[.52,"#d3d9d4"],[1,"#5c635f"]]),"#090b0a");
  label(bg,"PITCH",936,333,10,"#b6b9b5","center","bold");label(bg,"0",963,472,9);
  // speed selector, power and strobe
  // Separate physical control zones: the power dial is above START/STOP,
  // and the speed buttons sit below the platter with clearance on every side.
  circle(bg,91,648,25,radial(bg,91,648,25,[[0,"#3d4240"],[.8,"#0f1210"],[1,"#737974"]]),"#a8ada8");circle(bg,91,648,18,"#181b19");bg.fillStyle="#d4d7d4";bg.fillRect(89,629,3,9);
  label(bg,"POWER",91,685,10,"#a5a9a5","center");
  round(bg,175,730,56,28,2,linear(bg,175,730,175,758,[[0,"#cbd0cc"],[1,"#818782"]]),"#0a0c0b");
  round(bg,244,730,56,28,2,linear(bg,244,730,244,758,[[0,"#828884"],[1,"#414744"]]),"#0a0c0b");
  label(bg,"33⅓",203,744,12,"#222622","center","bold");label(bg,"45",272,744,12,"#202420","center","bold");
  circle(bg,203,719,3,"#bd4b32");circle(bg,272,719,2.5,"#151816");
  label(bg,"DIRECT DRIVE",738,727,14,"#d9dcd7","left","bold");label(bg,"33⅓ RPM    /    STEREO",738,744,10,"#a5aaa4");
}
makeBase();
function spans(s){const list=sideTracks(s),total=list.reduce((a,t)=>a+t.duration,0);let outer=R-10;return list.map(t=>{const width=(R-10-118)*t.duration/total;const item={t,outer,inner:outer-width};outer-=width;return item})}
const vinylCache={};
function makeVinyl(s){const d=document.createElement("canvas");d.width=d.height=R*2+4;const c=d.getContext("2d"),x=R+2,y=R+2;
  circle(c,x,y,R,"#0c0d0e","#353637",1.3);
  const grooves=spans(s);seed=s==="A"?248:856;
  // Hundreds of individually varied microgrooves and band separators.
  for(const sp of grooves){for(let r=sp.outer;r>=sp.inner;r-=.75){let v=Math.floor(23+rnd()*25);ring(c,x,y,r,.42,"rgb("+v+","+(v+1)+","+(v+2)+")")}ring(c,x,y,sp.inner,2.3,"#090a0b");ring(c,x,y,sp.inner-2,.6,"#555759")}
  for(let r=R-1;r>R-10;r-=1.4)ring(c,x,y,r,.6,"#434547");
  for(let r=118;r>100;r-=2.2)ring(c,x,y,r,.65,"#36383a");
  // Physical paper centre label
  const labelColor=s==="A"?"#f1dfbf":"#10334d",dark=s==="A"?"#10334d":"#f5e5c7",titleColor=s==="A"?"#b92b17":"#f5e5c7";
  circle(c,x,y,99,labelColor,"#b3a68e",.7);ring(c,x,y,97,.7,s==="A"?"#b2a68e":"#486173");
  seed=317;for(let i=0;i<3800;i++){const a=rnd()*Math.PI*2,r=Math.sqrt(rnd())*95;c.fillStyle=rnd()>.5?"#fff1":"#0001";c.fillRect(x+Math.cos(a)*r,y+Math.sin(a)*r,.7,.7)}
  label(c,"MARTINO PIRELLA",x,y-68,10,dark,"center","bold");label(c,"Lettere",x,y-42,24,titleColor,"center","bold");label(c,"o numeri",x,y-17,24,titleColor,"center","bold");
  c.strokeStyle=s==="A"?"#b92b17":"#f5e5c7";c.lineWidth=.6;c.beginPath();c.moveTo(x-73,y+8);c.lineTo(x+73,y+8);c.stroke();
  label(c,s,x,y+43,52,dark,"center","bold");label(c,"33⅓ RPM  •  "+sideTime(s),x,y+75,9,dark,"center");
  circle(c,x,y,5,"#151716","#645b4b",1);return d}
vinylCache.A=makeVinyl("A");vinylCache.B=makeVinyl("B");
function targetRadius(){const sp=spans(side).find(v=>v.t.id===selected.id);return sp?sp.outer-2-(sp.outer-sp.inner-3)*Math.min(1,position/selected.duration):R-10}
function needleAngle(radius){const dx=CX-PX,dy=CY-PY,d=Math.hypot(dx,dy);const a=Math.atan2(dy,dx)-Math.acos(Math.max(-1,Math.min(1,(L*L+d*d-radius*radius)/(2*L*d))));return a-Math.PI/2}
function arm(c,angle,height){
  const down=height<=.001;
  c.save();c.translate(PX,PY);c.rotate(angle);
  // Counterweight
  c.save();c.shadowColor="#000a";c.shadowBlur=7;c.shadowOffsetX=4;c.shadowOffsetY=6;
  round(c,-29,-99,58,63,8,linear(c,-29,0,29,0,[[0,"#555b58"],[.18,"#bfc4c1"],[.39,"#eef0ee"],[.62,"#929994"],[.85,"#e2e5e1"],[1,"#555b57"]]),"#242825");c.restore();
  for(let y=-94;y<-43;y+=4){c.fillStyle="#32383570";c.fillRect(-28,y,56,1)}
  round(c,-16,-42,32,54,4,linear(c,-16,0,16,0,[[0,"#575e59"],[.25,"#d9dfd9"],[.6,"#858e87"],[.85,"#e9ede9"],[1,"#434a44"]]),"#303532");
  // S-curve arm: shadow, chrome edges, reflected highlights
  c.beginPath();c.moveTo(0,10);c.bezierCurveTo(3,110,43,231,20,325);c.bezierCurveTo(10,369,-13,421,0,465);
  c.save();c.shadowColor="#000b";c.shadowBlur=5+7*height;c.shadowOffsetX=3+4*height;c.shadowOffsetY=4+5*height;c.strokeStyle="#0a0b0b";c.lineWidth=17;c.lineCap="round";c.stroke();c.restore();
  c.strokeStyle=linear(c,-12,120,23,200,[[0,"#575e59"],[.27,"#d3d9d6"],[.44,"#f2f5f2"],[.58,"#969e99"],[.76,"#727b75"],[1,"#e3e7e3"]]);c.lineWidth=13;c.stroke();
  c.strokeStyle="#fbfff9b0";c.lineWidth=2.4;c.stroke();
  // The cartridge shadow approaches the record as the stylus lowers.
  c.save();c.shadowColor="#0009";c.shadowBlur=3+8*height;c.shadowOffsetX=2+7*height;c.shadowOffsetY=2+9*height;round(c,-19,470,38,33,3,"#171a17");c.restore();
  // Cartridge and headshell
  round(c,-15,449,30,22,4,linear(c,-15,0,15,0,[[0,"#777e78"],[.4,"#e0e4df"],[1,"#656d67"]]),"#303634");
  round(c,-19,470,38,33,3,linear(c,-19,0,19,0,[[0,"#080b0a"],[.38,"#343b36"],[.68,"#181d1a"],[1,"#090b0a"]]),"#111713");
  for(let i=-1;i<=1;i++)circle(c,8*i,482,2.4,"#b1b8b2","#131915");
  round(c,15,479,14,5,2,"#bfc4bf","#383d39");round(c,-10,499,20,9,1,"#9b4a32","#3d211b");
  if(down){circle(c,0,500,2.2,"#f2d6c6")}
  circle(c,0,0,22,radial(c,0,0,22,[[0,"#e1e4df"],[.48,"#a3aba3"],[.82,"#565e57"],[1,"#cdd3cb"]]),"#171c18",1.5);
  circle(c,0,0,11,"#282f29","#7c857d");circle(c,0,0,5,"#9ba79e");c.restore()
}
const restAngle=-.015;
function draw(now){ctx.clearRect(0,0,W,H);ctx.drawImage(background,0,0);
  let flipScale=1,raise=flipping;
  if(flipping){const p=Math.min(1,(now-flipStart)/(reduced?30:850));flipScale=Math.max(.025,Math.abs(Math.cos(Math.PI*p)));if(p>=.5&&side!==flipTarget){side=flipTarget;selected=pendingTrack||sideTracks(side)[0];position=0;finished=false;syncAll()}if(p>=1){flipping=false;pendingTrack=null;if(pendingRun){pendingRun=false;setPlaying(true)}else syncStatus()}}
  if(mounted){ctx.save();ctx.translate(CX,CY);ctx.scale(1,flipScale);ctx.rotate(rotation);ctx.drawImage(vinylCache[side],-R-2,-R-2);ctx.restore();}
  if(mounted&&!flipping){
    // Reflections of the stationary studio light on the rotating surface
    ctx.save();ctx.beginPath();ctx.arc(CX,CY,R,0,Math.PI*2);ctx.arc(CX,CY,102,0,Math.PI*2,true);ctx.clip("evenodd");
    const shine=ctx.createConicGradient(-.62,CX,CY);[[0,"#ffffff00"],[.04,"#e6eced30"],[.09,"#ffffff05"],[.22,"#ffffff00"],[.48,"#e1efff00"],[.54,"#e8eaf224"],[.61,"#ffffff00"],[1,"#ffffff00"]].forEach(([a,b])=>shine.addColorStop(a,b));ctx.fillStyle=shine;ctx.fillRect(CX-R,CY-R,R*2,R*2);ctx.restore();
    // selected track is indicated by the actual head position; band lines remain realistic.
  }
  circle(ctx,CX,CY,5.5,radial(ctx,CX,CY,5.5,[[0,"#fff"],[.55,"#a5aea7"],[1,"#535b53"]]),"#171916",.8);
  let contact=null;
  if(drag&&drag.moved&&!raise){
    armAngle=drag.angle;needleHeight=reduced?1:Math.min(1,needleHeight+.3);
  }else if(cue&&!raise){
    const elapsed=now-cue.started;
    const lift=cue.lift,move=cue.move,lower=cue.lower,total=lift+move+lower;
    if(reduced||elapsed>=total){
      armAngle=needleAngle(targetRadius());needleHeight=0;needleDown=true;
      contact=cue;cue=null;
    }else if(elapsed<lift){
      needleHeight=cue.fromHeight+(1-cue.fromHeight)*ease(elapsed/lift);
    }else if(elapsed<lift+move){
      const p=ease((elapsed-lift)/move);armAngle=cue.fromAngle+(needleAngle(targetRadius())-cue.fromAngle)*p;needleHeight=1;
    }else{
      armAngle=needleAngle(targetRadius());needleHeight=1-ease((elapsed-lift-move)/lower);
    }
  }else if((running||startingAudio||needleDown)&&!raise){
    const target=needleAngle(targetRadius());armAngle=reduced?target:armAngle+(target-armAngle)*.065;needleHeight=0;
  }else{
    needleHeight=reduced?1:Math.min(1,needleHeight+.22);
    armAngle=reduced?restAngle:armAngle+(restAngle-armAngle)*.065;
  }
  arm(ctx,armAngle,needleHeight);
  circle(ctx,36,660,7,"#4c211a","#0b0d0b");if(active()||contact){ctx.save();ctx.shadowColor="#f56d4a";ctx.shadowBlur=16;circle(ctx,36,660,5,"#f15d3b");ctx.restore()}else circle(ctx,36,660,4,"#7a3d2c");
  // The contact frame has actually been drawn before playback is allowed.
  if(contact)beginPlayback(contact.token);
}
function syncAll(){
 // The two sides have a different number of tracks: if the list is above the visible page, keep the page still.
 const above=$("tracklist").getBoundingClientRect().bottom<0,songs=document.querySelector(".songs-layout"),was=songs.getBoundingClientRect().top;renderTracks();
 const moved=songs.getBoundingClientRect().top-was;if(above&&Math.abs(moved)>1)window.scrollBy({top:moved,behavior:"instant"});
 syncStatus();renderAllTracks();$("sideA").classList.toggle("active",side==="A");$("sideB").classList.toggle("active",side==="B");$("sideA").setAttribute("aria-pressed",side==="A");$("sideB").setAttribute("aria-pressed",side==="B");$("sideDuration").textContent=sideTime(side)}
function syncStatus(){
 const engaged=active();
 $("nowSide").textContent="Lato "+side+" · Traccia "+pad(selected.id);$("nowTitle").textContent=selected.title;$("duration").textContent=fmt(selected.duration);
 $("seek").max=Math.round(selected.duration);$("seek").value=Math.floor(position);$("elapsed").textContent=fmt(position);$("start").classList.toggle("playing",engaged);
 $("start").setAttribute("aria-label",engaged?"Pausa":needleDown?"Riprendi":"Avvia il disco");$("deckStart").setAttribute("aria-pressed",engaged||needleDown);$("deckStart").setAttribute("aria-label",engaged||needleDown?"Stop: ferma il giradischi e riporta il braccio al suo posto":"Avvia il giradischi");$("lyricLink").href="#brano-"+selected.id;
 $("demoState").textContent=mounted?(selected.audio?"Audio · 33⅓ giri":"Audio in arrivo"):"Disco nella copertina";
 $("playStatus").textContent=flipping?"Sto girando il disco.":cue?"La puntina si sta posizionando…":startingAudio?"Puntina sul disco · attendo l’audio…":running?(selected.audio?"In riproduzione.":"Riproduzione simulata."):playbackError|| (finished?"Fine del lato. Gira il disco.":needleDown?"In pausa, la puntina è sul disco.":"Disco fermo.");
 syncSongButton();
}
function syncSongButton(){
 const here=selected.id===detail.id,on=here&&active(),text=on?"Solleva la puntina":here&&needleDown?"Riprendi":"Posa la puntina";
 $("songPlay").classList.toggle("playing",on);if($("songPlayText").textContent!==text)$("songPlayText").textContent=text;
}
// Play or stop from the lyrics without leaving them: the page stays where it is,
// even if the record has to be taken out of its sleeve and the deck above grows.
function playHere(t){
 const box=document.querySelector(".songs-layout"),before=box.getBoundingClientRect().top;
 if(mounted&&selected.id===t.id&&active())setPlaying(false,true);
 else if(mounted&&selected.id===t.id&&position>0&&!finished)setPlaying(true);
 else select(t,true);
 const shift=box.getBoundingClientRect().top-before;if(Math.abs(shift)>1)window.scrollBy({top:shift,behavior:"instant"});
 
}
function stopPlayback({keepNeedle=false}={}){
 ++playToken;cue=null;startingAudio=false;running=false;audio.pause();playbackError="";
 if(!keepNeedle)needleDown=false;
}
function prepareAudio(){
 if(!selected.audio)return;
 const src=new URL(selected.audio,location.href).href;
 if(audio.src!==src){audio.src=src;audio.load()}
 // Setting the seek before playback is intentional; the audio is silent until contact.
 try{audio.currentTime=position}catch{}
}
function beginPlayback(token){
 if(token!==playToken||!mounted||flipping||mounting||!needleDown)return;
 if(!selected.audio){running=true;last=performance.now();syncStatus();return}
 startingAudio=true;syncStatus();
 // No play() call anywhere before the needle-contact frame.
 try{audio.currentTime=position}catch{}
 Promise.resolve(audio.play()).then(()=>{
  if(token!==playToken)return;
  startingAudio=false;running=true;last=performance.now();syncStatus();announce();
 }).catch(()=>{
  if(token!==playToken)return;
  startingAudio=false;running=false;playbackError="Audio non avviato. Premi Play per riprovare.";syncStatus();
 });
}
function cuePlayback(continuous=false,inPlace=false){
 if(!mounted||flipping||mounting)return;
 playbackError="";prepareAudio();
 const token=++playToken;
  // Between consecutive tracks the needle is already on the record. With the page
 // hidden (locked phone, other tab) no frame is drawn, so nothing may wait for one.
 if(continuous||document.hidden){armAngle=needleAngle(targetRadius());needleHeight=0;needleDown=true;cue=null;beginPlayback(token);return}
 const alreadyDown=needleDown;
 needleDown=false;
 const lift=reduced?0:(alreadyDown||needleHeight<.99?180:0);
 const move=reduced?0:inPlace?220:Math.min(1050,Math.max(470,Math.abs(needleAngle(targetRadius())-armAngle)*1100));
 const lower=reduced?0:340;
 cue={token,started:performance.now(),fromAngle:armAngle,fromHeight:needleHeight,lift,move,lower};
 syncStatus();
}
// Pausing stops the platter and leaves the needle in the groove.
// "raise" lifts the arm instead and sends it back to its rest.
function setPlaying(v,raise=false){
 if(flipping||mounting)return;
 if(!mounted){if(v)mountRecord(TRACKS[0],true);return}
 if(!v){stopPlayback({keepNeedle:needleDown&&!raise});syncStatus();return}
 if(active())return;
 if(finished){selected=sideTracks(side)[0];position=0;finished=false;syncAll()}
 // If playback was blocked by the browser, the needle is already on the groove.
 if(needleDown&&Math.abs(armAngle-needleAngle(targetRadius()))<.002){prepareAudio();beginPlayback(++playToken);return}
 cuePlayback();
}
function select(t,play=true){
 if(flipping||mounting)return;
 if(!mounted){mountRecord(t,play,false);return}
 if(t.side!==side){flipTo(t.side,t,play);return}
 stopPlayback({keepNeedle:true});selected=t;position=0;finished=false;syncAll();if(play)cuePlayback();else needleDown=false;
}
function flipTo(s,t=null,play=false){
 if(flipping||mounting||s===side)return;
 if(!mounted){mountRecord(t||sideTracks(s)[0],play,false);return}
 stopPlayback();flipping=true;flipTarget=s;pendingTrack=t;pendingRun=play;flipStart=performance.now();syncStatus();
}
function finishTrack(){
 const list=sideTracks(side),i=list.findIndex(t=>t.id===selected.id);
 if(i+1<list.length){
  // On a physical side the needle stays down between consecutive tracks.
  stopPlayback({keepNeedle:true});selected=list[i+1];position=0;finished=false;syncAll();showDetail(selected,false);cuePlayback(true);
 }else{stopPlayback();finished=true;position=selected.duration;syncAll()}
}
function loop(now){
 let delta=Math.min(Math.max(0,(now-last)/1000),.1);last=now;
 if(running){if(selected.audio){position=Math.min(audio.currentTime,selected.duration)}else{position+=delta;if(position>=selected.duration)finishTrack()}}
 // The platter has some weight: it gathers speed and slows down instead of snapping.
 const turning=active()||drag&&drag.spinning;spin=turning?Math.min(1,spin+delta*2.6):Math.max(0,spin-delta*1.7);
 if(spin>0&&!reduced){rotation=(rotation+spin*delta*2*Math.PI*(33+1/3)/60)%(2*Math.PI)}
 if(now-renderAt>33||cue&&now-cue.started>=cue.lift+cue.move+cue.lower){draw(now);renderAt=now}
 if(running&&Math.floor(position)!==Number($("seek").value)){ $("seek").value=Math.floor(position)||0;$("elapsed").textContent=fmt(position)}
 requestAnimationFrame(loop)
}
function renderTracks(){$("tracklist").replaceChildren(...sideTracks(side).map(t=>{const li=document.createElement("li"),b=document.createElement("button");b.className="track"+(t.id===selected.id?" selected":"");b.type="button";b.setAttribute("aria-pressed",t.id===selected.id);const a=document.createElement("span");a.className="num";a.textContent=t.id===selected.id?"▶":pad(t.id);const n=document.createElement("span");n.className="track-title";n.textContent=t.title;const d=document.createElement("span");d.className="time";d.textContent=fmt(t.duration);b.append(a,n,d);b.onclick=()=>{select(t);showDetail(t,false)};li.append(b);return li}))}
function renderAllTracks(){$("allTracks").replaceChildren(...["A","B"].map(s=>{
 const col=document.createElement("div"),h=document.createElement("div");h.className="group-label";h.textContent="Lato "+s;col.append(h);
 for(const t of sideTracks(s)){const b=document.createElement("button"),n=document.createElement("span");b.type="button";n.textContent=pad(t.id);if(t.id===detail.id)b.className="selected";b.setAttribute("aria-pressed",t.id===detail.id);b.append(n,document.createTextNode(t.title));b.onclick=()=>{showDetail(t,true);history.replaceState(null,"","#brano-"+t.id)};col.append(b)}
 return col}))}
// Libretto: preserve the verses and distinguish speakers, musical numbers and
// the concertato's simultaneous voices in both the brano and booklet.
const LIBRETTO_NAMES={inventore:"L’Inventore",donna:"La Donna",insieme:"Insieme"};
function makeLyrics(t){
 const lyric=document.createElement("div");lyric.className="lyric";
 if(!t.libretto){lyric.textContent=t.lyrics;return lyric}
 lyric.classList.add("libretto");
 const cast=document.createElement("div");cast.className="libretto-cast";
 const heading=document.createElement("span");heading.className="cast-heading";heading.textContent="Personaggi";cast.append(heading);
 for(const [name,voice] of [["L’Inventore","baritono"],["La Donna","mezzosoprano"]]){
  const row=document.createElement("div");row.className="cast-row";
  const n=document.createElement("strong");n.textContent=name;const v=document.createElement("span");v.textContent=voice;row.append(n,v);cast.append(row)
 }
 lyric.append(cast);
 function turn(part,ensemble=false){
  const row=document.createElement("div");row.className="libretto-turn"+(ensemble?" in-ensemble":part.text.includes("\n")?"":" short-turn");
  const speaker=document.createElement("div");speaker.className="libretto-speaker "+part.voice;
  const name=document.createElement("strong");name.textContent=LIBRETTO_NAMES[part.voice];speaker.append(name);
  if(part.expression){const cue=document.createElement("em");cue.textContent="("+part.expression+")";speaker.append(cue)}
  const verse=document.createElement("div");verse.className="libretto-verse";verse.textContent=part.text;
  row.append(speaker,verse);return row
 }
 function stage(text){const e=document.createElement("div");e.className="libretto-stage";e.textContent=text;return e}
 for(const block of t.libretto){
 if(block.type==="stage")lyric.append(stage(block.text));
 else if(block.type==="part")lyric.append(turn(block));
 else if(block.type==="ensemble"){const group=document.createElement("section");group.className="libretto-ensemble";group.append(stage(block.title));const voices=document.createElement("div");voices.className="ensemble-voices";for(const part of block.parts)voices.append(turn(part,true));group.append(voices);lyric.append(group)}
 }
 return lyric
}
function makeNotes(t){
 const section=document.createElement("section");section.className="track-notes";section.setAttribute("aria-label","Note di accompagnamento");
 const h=document.createElement("h4");h.textContent="Il brano";
 const p=document.createElement("p");p.textContent=t.notes;
 section.append(h,p);
 return section;
}
function showDetail(t,scroll){detail=t;const d=$("songDetail");d.replaceChildren();let meta=document.createElement("div");meta.className="meta";meta.textContent="Lato "+t.side+" · "+pad(t.id)+" · "+fmt(t.duration);let h=document.createElement("h3");h.textContent=t.title;const under=[];if(t.subtitle){const u=document.createElement("p");u.className="song-subtitle";u.textContent=t.subtitle;under.push(u)}$("songArt").src=t.image;$("songArt").alt=t.alt;let lyric=makeLyrics(t);const line=document.createElement("div"),share=document.createElement("button");line.className="song-line";share.type="button";share.className="song-share";share.textContent="Condividi questo brano";share.onclick=()=>shareLink(publicAddress+t.slug+"/",t.title+" · Martino Pirella");line.append(meta,share);d.append(line,h,...under,lyric);$("songNotes").replaceChildren(...(t.notes?[makeNotes(t)]:[]));renderAllTracks();syncSongButton();
 // Chosen from the list: bring image and text into view, keeping the list visible on wide screens.
 if(scroll){const box=document.querySelector(".songs-layout"),y=box.getBoundingClientRect().top,goal=innerWidth<=720?16:innerHeight*.5;if(y>goal)window.scrollBy({top:y-goal,behavior:reduced?"instant":"smooth"})}
}
function route(){const m=location.hash.match(/^#brano-(\d+)$/),t=m&&TRACKS.find(t=>t.id===Number(m[1]));if(t){showDetail(t,false);document.querySelector(".songs-layout").scrollIntoView({block:"start"})}}
// Arriving from a shared link: settle again once everything above has its final height.
if(/^#brano-/.test(location.hash))window.addEventListener("load",()=>{if(!active())route()},{once:true});
// The end of a track is an audio event: it also arrives with the screen locked.
audio.addEventListener("ended",()=>{if(running&&selected.audio)finishTrack()});
// Paused from outside the page (headphones removed, phone call).
audio.addEventListener("pause",()=>{if(running&&selected.audio&&!audio.ended){position=Math.min(audio.currentTime,selected.duration);stopPlayback({keepNeedle:true});syncStatus()}});
// Phones allow sound only from a tap, while the needle lands a second later:
// the first tap plays a silent moment on the same element to obtain permission.
function silence(){const n=400,v=new DataView(new ArrayBuffer(44+n)),w=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));w(0,"RIFF");v.setUint32(4,36+n,true);w(8,"WAVEfmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,8000,true);v.setUint16(32,1,true);v.setUint16(34,8,true);w(36,"data");v.setUint32(40,n,true);for(let i=0;i<n;i++)v.setUint8(44+i,128);return URL.createObjectURL(new Blob([v],{type:"audio/wav"}))}
document.addEventListener("click",()=>{if(active()||!TRACKS.some(t=>t.audio))return;audio.src=silence();audio.play().catch(()=>{})},{capture:true,once:true});
// Title, cover and controls on the lock screen.
function announce(){
 if(!("mediaSession" in navigator)||typeof MediaMetadata==="undefined")return;
 navigator.mediaSession.metadata=new MediaMetadata({title:selected.title,artist:"Martino Pirella",album:"Lettere o numeri",artwork:[{src:new URL("assets/cover.jpg",location.href).href,sizes:"1254x1254",type:"image/jpeg"}]});
}
if("mediaSession" in navigator){
 const step=n=>()=>{const l=sideTracks(side),t=l[l.findIndex(x=>x.id===selected.id)+n];if(t){select(t,true);showDetail(t,false)}};
 for(const [k,f] of [["play",()=>setPlaying(true)],["pause",()=>setPlaying(false)],["previoustrack",step(-1)],["nexttrack",step(1)]])try{navigator.mediaSession.setActionHandler(k,f)}catch{}
}
{const all=total(TRACKS);$("albumTime").textContent="LP · 33⅓ giri · "+Math.floor(Math.round(all)/60)+" min "+pad(Math.round(all)%60)+" s";$("sideATime").textContent="7 brani · "+sideTime("A");$("sideBTime").textContent="6 brani · "+sideTime("B")}
$("start").onclick=()=>setPlaying(!active());
$("songPlay").onclick=()=>playHere(detail);
// START/STOP on the deck: with the needle on the record (playing or paused) it stops everything,
// the arm goes home and the track goes back to its beginning. The player below only pauses.
$("deckStart").onclick=()=>{
 if(!active()&&!needleDown){setPlaying(true);return}
 setPlaying(false,true);position=0;finished=false;syncStatus();
};
$("flip").onclick=()=>flipTo(side==="A"?"B":"A");$("sideA").onclick=()=>flipTo("A");$("sideB").onclick=()=>flipTo("B");
$("seek").oninput=e=>{
 const resume=active();stopPlayback({keepNeedle:resume||needleDown});position=Math.min(Number(e.target.value),selected.duration);finished=false;
 $("elapsed").textContent=fmt(position);if(resume)cuePlayback();else syncStatus();
};
canvas.addEventListener("click",e=>{if(flipping||mounting||!mounted||performance.now()-dragEnd<350)return;const {x,y}=deckPoint(e),r=Math.hypot(x-CX,y-CY);if(r<99){flipTo(side==="A"?"B":"A");return}const span=spans(side).find(t=>r<=t.outer&&r>=t.inner);if(span){select(span.t,true);showDetail(span.t,false)}});
// The arm can be moved by hand: grab it, carry it over the record, let it go on a groove.
function deckPoint(e){const rect=canvas.getBoundingClientRect();return {x:(e.clientX-rect.left)*W/rect.width,y:(e.clientY-rect.top)*H/rect.height}}
const pointAngle=p=>Math.atan2(PX-p.x,p.y-PY);
function onArm(p,touch){
 const dx=p.x-PX,dy=p.y-PY,c=Math.cos(armAngle),s=Math.sin(armAngle),x=dx*c+dy*s,y=dy*c-dx*s,m=touch?38:8;
 return y>45&&y<520+m&&x>-22-m&&x<34+m;
}
const innerLimit=needleAngle(112);
function grooveAt(angle){
 const nx=PX-Math.sin(angle)*L,ny=PY+Math.cos(angle)*L,r=Math.hypot(nx-CX,ny-CY);
 if(r>R)return null;
 // The needle always goes to the beginning of a track: the nearest one, so that
 // aiming at the gap between two tracks works from either side.
 return spans(side).reduce((a,b)=>Math.abs(b.outer-2-r)<Math.abs(a.outer-2-r)?b:a).t;
}
const canGrab=()=>mounted&&!mounting&&!flipping;
canvas.addEventListener("touchstart",e=>{if(canGrab()&&e.touches.length===1&&onArm(deckPoint(e.touches[0]),true))e.preventDefault()},{passive:false});
canvas.addEventListener("pointerdown",e=>{
 if(!canGrab()||e.button||drag)return;const p=deckPoint(e);if(!onArm(p,e.pointerType==="touch"))return;
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,offset:armAngle-pointAngle(p),angle:armAngle,moved:false,spinning:false};
 canvas.setPointerCapture(e.pointerId);canvas.style.cursor="grabbing";
});
canvas.addEventListener("pointermove",e=>{
 if(!drag){
  if(!canGrab()){canvas.style.cursor="";return}
  const p=deckPoint(e);canvas.style.cursor=onArm(p,false)?"grab":Math.hypot(p.x-CX,p.y-CY)<R?"pointer":"default";return;
 }
 if(e.pointerId!==drag.id)return;
 if(!drag.moved){
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
  const spinning=active();stopPlayback();drag.moved=true;drag.spinning=spinning;syncStatus();
 }
 drag.angle=Math.max(restAngle,Math.min(innerLimit,pointAngle(deckPoint(e))+drag.offset));
 const g=grooveAt(drag.angle);
 $("playStatus").textContent=g?"Rilascia la puntina: «"+g.title+"».":"Porta il braccio sul disco.";
});
function dropArm(e,cancelled){
 if(!drag||e.pointerId!==drag.id)return;
 const d=drag;drag=null;canvas.style.cursor="";
 if(!d.moved)return;
 dragEnd=performance.now();armAngle=d.angle;
 const g=cancelled?null:grooveAt(d.angle);
 if(!g){syncStatus();return}
 selected=g;position=0;finished=false;syncAll();showDetail(g,false);cuePlayback(false,true);
}
canvas.addEventListener("pointerup",e=>dropArm(e,false));
canvas.addEventListener("pointercancel",e=>dropArm(e,true));
$("lyricLink").onclick=e=>{e.preventDefault();history.replaceState(null,"","#brano-"+selected.id);route()};
window.addEventListener("hashchange",route);
// Share the public address, wherever the page was opened from. Without https the browser
// offers neither the share panel nor the clipboard: then an old-fashioned copy does the job.
function copyText(s){
 const a=document.createElement("textarea");a.value=s;a.readOnly=true;a.style.cssText="position:fixed;top:0;left:0;opacity:0;font-size:16px";
 const back=document.activeElement;document.body.append(a);a.focus({preventScroll:true});a.select();a.setSelectionRange(0,s.length);
 let ok=false;try{ok=document.execCommand("copy")}catch{}a.remove();back?.focus?.({preventScroll:true});return ok;
}
async function shareLink(url,title){
 if(navigator.share&&matchMedia("(pointer:coarse)").matches){try{await navigator.share({title,url});return}catch(e){if(e.name==="AbortError")return}}
 let ok=false;try{await navigator.clipboard.writeText(url);ok=true}catch{ok=copyText(url)}
 toast(ok?"Link copiato, ora puoi incollarlo dove vuoi.":url);
}
// The header shares the whole record; next to each title, the page of that song.
const publicAddress=document.querySelector("link[rel=canonical]").href;
$("share").onclick=()=>shareLink(publicAddress,document.title);
function toast(t){$("toast").textContent=t;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2600)}
// A single record artwork serves both the flying record and the platter.
function platterBox(){const rect=canvas.getBoundingClientRect();return {x:rect.left+CX*rect.width/W,y:rect.top+CY*rect.height/H,size:(R*2+4)*rect.width/W}}
function sleeveBox(){const rect=$("sleeveArt").getBoundingClientRect();return {x:rect.left+rect.width/2,y:rect.top+rect.height/2,size:rect.width*.92}}
async function flyRecord(s,from,to,angle=0,reverse=false){
 if(reduced||!Element.prototype.animate)return;
 const flight=document.createElement("canvas");flight.width=vinylCache[s].width;flight.height=vinylCache[s].height;flight.getContext("2d").drawImage(vinylCache[s],0,0);
 flight.className="record-flight";flight.setAttribute("aria-hidden","true");flight.style.width=to.size+"px";flight.style.height=to.size+"px";flight.style.left=(to.x-to.size/2)+"px";flight.style.top=(to.y-to.size/2)+"px";document.body.appendChild(flight);
 const dx=from.x-to.x,dy=from.y-to.y,scale=from.size/to.size;
 const start="translate("+dx+"px,"+dy+"px) scale("+scale+") rotate("+angle+"rad)";
 const lift="translate("+(dx*.51)+"px,"+(dy*.51-26)+"px) scale("+((scale+1)/2)+") rotate("+(reverse?-.15:.24)+"rad)";
 const end="translate(0px,0px) scale(1) rotate(0rad)";
 try{await flight.animate([{transform:start},{transform:lift,offset:.55},{transform:end}],{duration:930,easing:"cubic-bezier(.36,.03,.24,1)",fill:"both"}).finished}catch(e){}finally{flight.remove()}
}
function updateMounted(){
 $("sleevePanel").hidden=mounted;$("trackPanel").hidden=!mounted;$("playerControls").hidden=!mounted;$("playerHint").hidden=!mounted;
 $("deckStart").disabled=!mounted||mounting;canvas.parentElement.classList.toggle("mounted",mounted);
 syncStatus();canvas.setAttribute("aria-label",mounted?"Giradischi visto dall’alto: seleziona un solco del vinile oppure un brano dalla scaletta.":"Giradischi visto dall’alto, piatto vuoto. Seleziona la copertina per posare il vinile.");
}
async function mountRecord(t=TRACKS[0],play=false,animate=true){
 if(mounted||mounting)return;mounting=true;selected=t;side=t.side;position=0;rotation=0;finished=false;stopPlayback();flipping=false;needleHeight=1;armAngle=restAngle;
 $("mountDisc").setAttribute("aria-busy","true");$("mountDisc").disabled=true;
 if(animate){const from=sleeveBox(),to=platterBox();if(from.size&&to.size)await flyRecord(side,from,to)}
 mounted=true;mounting=false;updateMounted();syncAll();showDetail(t,false);draw(performance.now());
 $("mountDisc").removeAttribute("aria-busy");$("mountDisc").disabled=false;
 if(play)setPlaying(true);else if(animate){$("deckStart").focus({preventScroll:true});if(window.innerWidth<=720&&canvas.getBoundingClientRect().top<0){canvas.parentElement.scrollIntoView({behavior:reduced?"instant":"smooth",block:"start"})}}
}
async function returnRecord(){
 if(!mounted||mounting||flipping)return;const s=side,angle=rotation,from=platterBox();
 setPlaying(false,true);mounting=true;mounted=false;updateMounted();$("mountDisc").disabled=true;
 const to=sleeveBox();draw(performance.now());if(to.size)await flyRecord(s,from,to,angle,true);
 side="A";selected=TRACKS[0];position=0;rotation=0;finished=false;mounting=false;syncAll();updateMounted();$("mountDisc").disabled=false;$("mountDisc").focus({preventScroll:true});
}
$("mountDisc").onclick=()=>mountRecord();
$("returnRecord").onclick=returnRecord;
updateMounted();
syncAll();showDetail(TRACKS[0],false);route();requestAnimationFrame(loop);
