/* RSOA Entrepreneurship Development – shared behaviour */
(function(){
"use strict";
var KEY="rsoa-ent:";
function lsGet(k,d){try{var v=localStorage.getItem(KEY+k);return v===null?d:JSON.parse(v);}catch(e){return d;}}
function lsSet(k,v){try{localStorage.setItem(KEY+k,JSON.stringify(v));}catch(e){}}
window.RSOA={lsGet:lsGet,lsSet:lsSet};

/* ---------- Speech ---------- */
var voice=null,current=null;
function pickVoice(){
  if(!window.speechSynthesis)return;
  var vs=speechSynthesis.getVoices();if(!vs.length)return;
  voice=vs.find(function(v){return /en[-_]IN/i.test(v.lang);})||vs.find(function(v){return /en[-_](GB|US|AU)/i.test(v.lang);})||vs.find(function(v){return /^en/i.test(v.lang);})||null;
}
if(window.speechSynthesis){pickVoice();speechSynthesis.onvoiceschanged=pickVoice;}
function stopSpeak(){if(window.speechSynthesis)speechSynthesis.cancel();if(current){current.classList.remove("on");current=null;}}
function speak(text,btn,rate){
  if(!window.speechSynthesis){alert("আপনার ব্রাউজারে উচ্চারণ শোনার সুবিধা নেই (read-aloud not supported).");return;}
  if(current===btn){stopSpeak();return;}
  stopSpeak();
  var u=new SpeechSynthesisUtterance(text.replace(/…/g,""));
  u.lang=voice?voice.lang:"en-IN";if(voice)u.voice=voice;u.rate=rate||0.9;
  u.onend=u.onerror=function(){if(current===btn){btn.classList.remove("on");current=null;}};
  current=btn;btn.classList.add("on");speechSynthesis.speak(u);
}
document.addEventListener("click",function(e){
  var b=e.target.closest("[data-speak]");if(!b)return;
  var t=b.getAttribute("data-speak");
  if(t.charAt(0)==="#"){var el=document.querySelector(t);t=el?el.innerText:"";}
  speak(t,b,b.hasAttribute("data-slow")?0.7:0.9);
});
window.addEventListener("pagehide",stopSpeak);

/* ---------- Module page ---------- */
var M=window.MOD;
if(M){
  var pk="m"+M.n;
  /* outcomes */
  var oc=lsGet(pk+":oc",{});
  document.querySelectorAll("ul.outcomes input").forEach(function(cb,i){
    cb.checked=!!oc[i];cb.closest("li").classList.toggle("done",cb.checked);
    cb.addEventListener("change",function(){oc[i]=cb.checked;lsSet(pk+":oc",oc);cb.closest("li").classList.toggle("done",cb.checked);});
  });
  /* activities */
  var ac=lsGet(pk+":acts",{}),acts=document.querySelectorAll(".act"),total=0;
  acts.forEach(function(a){total+=+a.dataset.min;});
  function refreshActs(){
    var done=0;acts.forEach(function(a,i){var on=!!ac[i];a.classList.toggle("done",on);a.querySelector("input").checked=on;if(on)done+=+a.dataset.min;});
    var pct=total?Math.round(done*100/total):0;
    document.getElementById("actBar").style.width=pct+"%";
    document.getElementById("actText").textContent=done+" / "+total+" মিনিট সম্পন্ন ("+pct+"%)";
  }
  acts.forEach(function(a,i){
    a.querySelector("input").addEventListener("change",function(e){ac[i]=e.target.checked;lsSet(pk+":acts",ac);refreshActs();});
    var t=a.querySelector(".tbtn");if(t)t.addEventListener("click",function(){startTimer(+a.dataset.min,i+1);});
  });
  var rb=document.getElementById("actReset");
  if(rb)rb.addEventListener("click",function(){if(confirm("এই মডিউলের সব টিক মুছে ফেলবেন? (Clear all ticks?)")){ac={};lsSet(pk+":acts",ac);refreshActs();}});
  refreshActs();
  /* timer */
  var tb=document.getElementById("timerBar"),tc=document.getElementById("timerClock"),tl=document.getElementById("timerLabel"),tick=null,left=0,paused=false;
  function fmt(s){var m=Math.floor(s/60),x=s%60;return (m<10?"0":"")+m+":"+(x<10?"0":"")+x;}
  function beep(){try{var C=window.AudioContext||window.webkitAudioContext,c=new C(),o=c.createOscillator(),g=c.createGain();o.connect(g);g.connect(c.destination);o.frequency.value=880;g.gain.value=.15;o.start();setTimeout(function(){o.stop();c.close();},700);}catch(e){}}
  function startTimer(min,n){
    clearInterval(tick);left=min*60;paused=false;tb.classList.remove("end");tb.classList.add("show");
    tl.textContent="অ্যাক্টিভিটি "+n+" · "+min+" মিনিট";tc.textContent=fmt(left);document.getElementById("timerPause").textContent="বিরতি (Pause)";
    tick=setInterval(function(){if(paused)return;left--;tc.textContent=fmt(Math.max(left,0));
      if(left<=0){clearInterval(tick);tb.classList.add("end");tl.textContent="সময় শেষ (Time is up) – অ্যাক্টিভিটি "+n;beep();}},1000);
  }
  if(tb){
    document.getElementById("timerPause").addEventListener("click",function(){paused=!paused;this.textContent=paused?"চালু (Resume)":"বিরতি (Pause)";});
    document.getElementById("timerStop").addEventListener("click",function(){clearInterval(tick);tb.classList.remove("show");});
  }
  /* quiz */
  var qz=lsGet(pk+":quiz",null),box=document.getElementById("quiz");
  if(box&&M.quiz){
    var answered=0,score=0;
    function renderQuiz(){
      box.innerHTML="";answered=0;score=0;
      M.quiz.forEach(function(q,qi){
        var d=document.createElement("div");d.className="q";
        var h=document.createElement("div");h.className="q-text";h.textContent=(qi+1)+". "+q.q;d.appendChild(h);
        var fb=document.createElement("div");fb.className="fb";
        q.o.forEach(function(txt,oi){
          var b=document.createElement("button");b.type="button";b.className="opt";b.textContent=txt;
          b.addEventListener("click",function(){
            d.querySelectorAll(".opt").forEach(function(x,xi){x.disabled=true;if(xi===q.a)x.classList.add("right");});
            if(oi===q.a){score++;fb.textContent="✅ সঠিক (Correct)। "+q.e;fb.style.color="var(--ok)";}
            else{b.classList.add("wrong");fb.textContent="❌ ঠিক হয়নি (Not quite)। "+q.e;fb.style.color="var(--bad)";}
            answered++;
            if(answered===M.quiz.length){var s=document.getElementById("quizScore");s.textContent="আপনার স্কোর (Score): "+score+" / "+M.quiz.length;lsSet(pk+":quiz",{s:score,t:M.quiz.length});}
          });
          d.appendChild(b);
        });
        d.appendChild(fb);box.appendChild(d);
      });
      document.getElementById("quizScore").textContent=qz?"আগের স্কোর (Previous score): "+qz.s+" / "+qz.t:"";
    }
    renderQuiz();
    document.getElementById("quizRetry").addEventListener("click",function(){qz=lsGet(pk+":quiz",null);renderQuiz();});
  }
  /* video link */
  var vi=document.getElementById("vidUrl"),vf=document.getElementById("vidFrame");
  function toEmbed(u){
    u=(u||"").trim();if(!u)return "";
    var m=u.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);if(m)return "https://www.youtube.com/embed/"+m[1];
    m=u.match(/drive\.google\.com\/file\/d\/([\w-]+)/);if(m)return "https://drive.google.com/file/d/"+m[1]+"/preview";
    m=u.match(/[?&]id=([\w-]+)/);if(u.indexOf("drive.google.com")>-1&&m)return "https://drive.google.com/file/d/"+m[1]+"/preview";
    return /^https?:/i.test(u)?u:"";
  }
  function showVid(){var s=lsGet(pk+":video","");vi.value=s;var e=toEmbed(s);vf.style.display=e?"block":"none";if(e)vf.src=e;else vf.removeAttribute("src");}
  if(vi){
    document.getElementById("vidSave").addEventListener("click",function(){var e=toEmbed(vi.value);if(!e){alert("সঠিক YouTube বা Google Drive ভিডিও লিংক দিন।");return;}lsSet(pk+":video",vi.value.trim());showVid();});
    document.getElementById("vidClear").addEventListener("click",function(){lsSet(pk+":video","");showVid();});
    showVid();
  }
}

/* ---------- Home page progress ---------- */
var cards=document.querySelectorAll("[data-mod]");
if(cards.length){
  var sumMin=0,quizDone=0,tot=0;
  cards.forEach(function(c){
    var n=c.dataset.mod,mins=+c.dataset.mins,ac2=lsGet("m"+n+":acts",{}),done=0,q=lsGet("m"+n+":quiz",null);
    var arr=JSON.parse(c.dataset.list);arr.forEach(function(m,i){if(ac2[i])done+=m;});
    sumMin+=done;tot+=mins;if(q)quizDone++;
    var bar=c.querySelector(".bar i");if(bar)bar.style.width=Math.round(done*100/mins)+"%";
    var pt=c.querySelector(".ptxt");if(pt)pt.textContent=done+" / "+mins+" মিনিট"+(q?" · কুইজ "+q.s+"/"+q.t:"");
  });
  var h=document.getElementById("statHours");if(h)h.textContent=(Math.round(sumMin/6)/10)+" h";
  var qd=document.getElementById("statQuiz");if(qd)qd.textContent=quizDone+" / "+cards.length;
}

/* ---------- Business idea planner (hub page) ---------- */
var pl=document.getElementById("planner");
if(pl){
  var ps=lsGet("planner",{v:{},name:""}),rows=pl.querySelectorAll(".plan-row");
  var pn=document.getElementById("planName");pn.value=ps.name||"";pn.addEventListener("input",function(){ps.name=pn.value;lsSet("planner",ps);});
  rows.forEach(function(r,i){var ta=r.querySelector("textarea");ta.value=ps.v[i]||"";ta.addEventListener("input",function(){ps.v[i]=ta.value;lsSet("planner",ps);});});
  document.getElementById("planReset").addEventListener("click",function(){if(confirm("সব লেখা মুছে ফেলবেন? (Clear everything?)")){ps={v:{},name:""};lsSet("planner",ps);pn.value="";rows.forEach(function(r){r.querySelector("textarea").value="";});}});
  document.getElementById("planCopy").addEventListener("click",function(){
    var L=["Business Idea Plan – "+(ps.name||"")];
    rows.forEach(function(r,i){L.push(r.querySelector("b").textContent+": "+(ps.v[i]||"-"));});
    var t=L.join("\n");
    if(navigator.clipboard){navigator.clipboard.writeText(t).then(function(){alert("সারাংশ কপি হয়েছে (Copied).");});}else{prompt("Copy:",t);}
  });
}
/* ---------- Calculators (module 5) ---------- */
function num(id){var v=parseFloat((document.getElementById(id)||{}).value);return isNaN(v)?0:v;}
function stockCalc(){
  var o=num("sOpen"),r=num("sRecv"),s=num("sSold"),p=document.getElementById("sPhys").value,c=o+r-s;
  var out="Closing stock (শেষ স্টক) = "+o+" + "+r+" − "+s+" = <b>"+c+"</b>";
  if(p!==""){var d=parseFloat(p)-c;out+="<br>Physical count (বাস্তব গণনা): "+p+" → "+(d===0?"✅ মিলে গেছে (matches)":"⚠️ অমিল (discrepancy): "+(d>0?"+":"")+d+" — খতিয়ে দেখে জানান (investigate and report)");}
  document.getElementById("stockOut").innerHTML=out;
}
function profitCalc(){
  var rev=num("pRev"),buy=num("pBuy"),exp=num("pExp"),pr=rev-buy-exp;
  document.getElementById("profitOut").innerHTML="Revenue (আয়) "+rev+" − Purchase cost (ক্রয়মূল্য) "+buy+" − Expenses (খরচ) "+exp+" = Profit (মুনাফা) <b>"+pr+"</b>"+(pr<0?" ⚠️ ক্ষতি (loss)":"");
}
["sOpen","sRecv","sSold","sPhys"].forEach(function(id){var el=document.getElementById(id);if(el)el.addEventListener("input",stockCalc);});
["pRev","pBuy","pExp"].forEach(function(id){var el=document.getElementById(id);if(el)el.addEventListener("input",profitCalc);});
if(document.getElementById("sOpen")){stockCalc();profitCalc();}

if("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")){
  window.addEventListener("load", function(){
    var appScript = document.currentScript;
    var scripts = document.getElementsByTagName("script");
    var appScriptUrl = "";
    for (var i = 0; i < scripts.length; i++) {
      if (scripts[i].src && /(?:^|\/)app\.js(?:[?#].*)?$/.test(scripts[i].src)) {
        appScriptUrl = scripts[i].src;
        break;
      }
    }
    var swUrl = window.SW_PATH || new URL("sw.js", appScriptUrl || location.href).href;
    navigator.serviceWorker.register(swUrl, {scope: new URL("./", swUrl).pathname, updateViaCache: "none"})
      .catch(function(err){ console.warn("PWA service worker registration failed:", err); });
  });
}

/* ---------- PWA installation ---------- */
(function(){
  var deferredPrompt = null;
  var isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  var isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (isStandalone) return;

  var installBtn = document.createElement("button");
  installBtn.type = "button";
  installBtn.textContent = "অ্যাপ ইনস্টল করুন";
  installBtn.setAttribute("aria-label", "Install RSOA Entrepreneurship app");
  installBtn.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:9999;padding:12px 18px;border:0;border-radius:999px;background:#073b8f;color:#fff;font:600 15px sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.25);cursor:pointer;display:none";
  document.body.appendChild(installBtn);

  window.addEventListener("beforeinstallprompt", function(event){
    event.preventDefault();
    deferredPrompt = event;
    installBtn.style.display = "block";
  });
  window.addEventListener("appinstalled", function(){
    deferredPrompt = null;
    installBtn.style.display = "none";
  });
  if (isIos) installBtn.style.display = "block";

  installBtn.addEventListener("click", async function(){
    if (deferredPrompt) {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      installBtn.style.display = "none";
    } else if (isIos) {
      alert("iPhone/iPad-এ Safari দিয়ে এই ওয়েবসাইট খুলুন। Share বোতাম চাপুন, তারপর Add to Home Screen নির্বাচন করুন।");
    } else {
      alert("অ্যাপ ইনস্টল করতে সাইটটি HTTPS-এ খুলুন। Chrome/Edge-এর Address Bar-এর Install আইকন অথবা Browser Menu > Install app নির্বাচন করুন।");
    }
  });
})();

})();
