/* Papo de Bruxo — comportamento do site (sem dependências) */
(function(){
  'use strict';
  var d=document, root=d.documentElement;
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mobile=matchMedia('(max-width: 800px)').matches;

  /* ano automático */
  var y=d.getElementById('year'); if(y) y.textContent=new Date().getFullYear();

  /* analytics: só envia se já existir dataLayer/gtag configurado (nenhum ID é inserido aqui) */
  function track(name,extra){
    try{
      var p=Object.assign({event:name},extra||{});
      if(window.dataLayer) window.dataLayer.push(p);
      if(typeof window.gtag==='function') window.gtag('event',name,extra||{});
    }catch(e){}
  }
  d.addEventListener('click',function(e){
    var a=e.target.closest('[data-track]'); if(a) track(a.getAttribute('data-track'),{link_url:a.href||undefined});
  });

  /* ===== Abertura em vídeo ===== */
  /* 1) O vídeo toca inteiro, sem nenhum efeito por cima: o nome "PAPO DE BRUXO" aparece completo.
     2) Só no FINAL (a partir de DISSOLVE_AT = 7,2 s do vídeo de 8 s, quando a fumaça densa já cobriu o nome) a fumaça do próprio
        vídeo começa a ficar menos densa (dissolve por luminosidade, usando os quadros ao vivo).
     3) O hero surge por trás dessa fumaça e um resto de fumaça (.smoke-after) se dissipa sobre ele,
        para vídeo e hero parecerem uma coisa só. */
  var intro=d.getElementById('intro'), vid=d.getElementById('introVideo'), skip=d.getElementById('introSkip'), cv=d.getElementById('introSmoke');
  var isDesktop = innerWidth>=900 && innerWidth>innerHeight;      /* desktop = paisagem e largura >= 900 px */
  var DISSOLVE_BEFORE_END = isDesktop ? 1.0 : 0.8;                  /* a fumaça começa a afinar X s antes do fim do vídeo */
  var DISSOLVE_MS = isDesktop ? 1000 : 3000, REVEAL_AT = isDesktop ? 0 : .12;
  var finished=false, dissolving=false, raf=0;
  function dissolveAt(){ return (vid.duration||8) - DISSOLVE_BEFORE_END; }
  function finishIntro(){
    if(finished) return; finished=true; cancelAnimationFrame(raf);
    root.classList.add('intro-reveal','intro-over');
    if(intro){ intro.classList.add('done'); }
    try{ sessionStorage.setItem('pdb-intro','1'); }catch(e){}
    if(vid){ try{ vid.pause(); }catch(e){} }
  }
  function ease(t){ return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2; }
  function startDissolve(){
    if(dissolving||finished) return; dissolving=true;
    var W=Math.max(60,Math.ceil(innerWidth/4)), H=Math.max(60,Math.ceil(innerHeight/4)), n=W*H;
    var ctx, img, lum=new Float32Array(n), fx=new Float32Array(W);
    var vw=vid.videoWidth||720, vh=vid.videoHeight||1280, land=!isDesktop && innerWidth>=innerHeight;
    var sc=land?H/vh:Math.max(W/vw,H/vh), dw=vw*sc, dh=vh*sc, dx=(W-dw)/2, dy=(H-dh)/2;
    for(var x=0;x<W;x++){ var u=(x-dx)/dw, f=!land?1:(u<=0||u>=1?0:Math.min(1,Math.min(u,1-u)/.22)); fx[x]=f*f*(3-2*f); }
    try{ cv.width=W; cv.height=H; ctx=cv.getContext('2d',{willReadFrequently:true}); ctx.drawImage(vid,0,0,2,2); ctx.getImageData(0,0,1,1); }catch(err){ ctx=null; }
    if(!ctx){ /* plano B: esmaecer a abertura inteira */
      intro.style.transition='opacity '+DISSOLVE_MS+'ms ease'; root.classList.add('intro-reveal');
      requestAnimationFrame(function(){ intro.style.opacity='0'; }); setTimeout(finishIntro,DISSOLVE_MS+100); return;
    }
    /* quadro atual do vídeo -> canvas (mesmo enquadramento do CSS) + luminosidade */
    function grab(){
      ctx.fillStyle='rgb(5,3,3)'; ctx.fillRect(0,0,W,H); ctx.drawImage(vid,dx,dy,dw,dh);
      img=ctx.getImageData(0,0,W,H); var dd=img.data;
      for(var y=0;y<H;y++){ for(var x=0;x<W;x++){
        var i=y*W+x, o=i*4, f=fx[x], r=dd[o], g=dd[o+1], b=dd[o+2];
        if(f<1){ r=5+(r-5)*f; g=3+(g-3)*f; b=3+(b-3)*f; dd[o]=r; dd[o+1]=g; dd[o+2]=b; }
        lum[i]=Math.min(1,(0.3*r+0.59*g+0.11*b)/95);
      }}
    }
    intro.classList.add('dissolving');
    var t0=performance.now(), shown=false;
    (function frame(now){
      if(finished) return;
      var p=Math.min(1,(now-t0)/DISSOLVE_MS), e=ease(p);
      if(!shown && p>=REVEAL_AT){ shown=true; root.classList.add('intro-reveal'); }
      grab(); var dd=img.data;
      for(var i=0;i<n;i++){
        /* fumaça mais densa/clara some por último; o vazio some primeiro */
        var a=1.7-2.35*e+1.25*(lum[i]-.5);
        dd[i*4+3]=a<=0?0:a>=1?255:(a*255)|0;
      }
      ctx.putImageData(img,0,0);
      if(p<1) raf=requestAnimationFrame(frame); else finishIntro();
    })(t0);
  }
  if(intro && vid && cv && root.classList.contains('has-intro')){
    if(isDesktop){ root.classList.add('intro-desktop'); intro.classList.add('is-desktop'); }
    else { vid.setAttribute('poster','assets/img/abertura-poster.jpg'); }
    vid.src = isDesktop ? 'assets/video/abertura-desktop.mp4' : 'assets/video/abertura-mobile.mp4';
    var watch=function(){
      if(finished||dissolving) return;
      if(vid.ended || vid.currentTime>=dissolveAt()){ startDissolve(); return; }
      raf=requestAnimationFrame(watch);
    };
    vid.addEventListener('ended',startDissolve);
    vid.addEventListener('error',finishIntro);
    skip.addEventListener('click',finishIntro);
    d.addEventListener('keydown',function(e){ if(e.key==='Escape') finishIntro(); });
    var pr=vid.play();
    if(pr && pr.then){ pr.then(function(){ raf=requestAnimationFrame(watch); }).catch(finishIntro); }
    else { raf=requestAnimationFrame(watch); }
    setTimeout(finishIntro,15000); /* segurança: nunca prender o visitante */
  } else {
    root.classList.add('intro-reveal','intro-over');
  }

/* ===== Header ===== */
  var header=d.getElementById('header');
  function onScrollHeader(){ header.classList.toggle('scrolled',window.scrollY>30); }
  onScrollHeader(); addEventListener('scroll',onScrollHeader,{passive:true});

  /* menu móvel */
  var mb=d.getElementById('menuBtn'), mn=d.getElementById('mobileNav');
  function setMenu(open){
    mb.setAttribute('aria-expanded',open); mb.setAttribute('aria-label',open?'Fechar menu':'Abrir menu');
    mn.classList.toggle('open',open);
  }
  mb.addEventListener('click',function(){ setMenu(mb.getAttribute('aria-expanded')!=='true'); });
  mn.addEventListener('click',function(e){ if(e.target.closest('a')) setMenu(false); });
  d.addEventListener('keydown',function(e){ if(e.key==='Escape'&&mb.getAttribute('aria-expanded')==='true'){ setMenu(false); mb.focus(); } });
  matchMedia('(min-width:1040px)').addEventListener('change',function(m){ if(m.matches) setMenu(false); });

  /* link ativo no menu */
  var links=[].slice.call(d.querySelectorAll('.nav a'));
  if('IntersectionObserver' in window){
    var map={}; links.forEach(function(a){ map[a.getAttribute('href').slice(1)]=a; });
    var so=new IntersectionObserver(function(es){
      es.forEach(function(en){ if(en.isIntersecting){ links.forEach(function(l){l.classList.remove('active')}); var a=map[en.target.id]; if(a) a.classList.add('active'); } });
    },{rootMargin:'-45% 0px -50% 0px'});
    Object.keys(map).forEach(function(id){ var s=d.getElementById(id); if(s) so.observe(s); });

    /* animações de entrada */
    var rv=[].slice.call(d.querySelectorAll('.rv'));
    var io=new IntersectionObserver(function(es){
      es.forEach(function(en){ if(en.isIntersecting){ en.target.classList.add('in'); io.unobserve(en.target); } });
    },{threshold:.12,rootMargin:'0px 0px -6% 0px'});
    rv.forEach(function(el){ io.observe(el); });
  } else {
    d.querySelectorAll('.rv').forEach(function(el){ el.classList.add('in'); });
  }

  /* ===== Parallax sutil (desktop, sem reduced-motion) ===== */
  if(!reduce && !mobile){
    var items=[].slice.call(d.querySelectorAll('[data-parallax]')), ticking=false;
    var update=function(){
      var vh=innerHeight;
      items.forEach(function(el){
        var r=el.parentElement.getBoundingClientRect();
        if(r.bottom<-200||r.top>vh+200) return;
        var f=parseFloat(el.getAttribute('data-parallax'))||0;
        var off=(r.top+r.height/2-vh/2)*f;
        el.style.transform='translate3d(0,'+off.toFixed(1)+'px,0)';
      });
      ticking=false;
    };
    addEventListener('scroll',function(){ if(!ticking){ ticking=true; requestAnimationFrame(update); } },{passive:true});
    update();
  }

  /* ===== FAQ acessível ===== */
  d.querySelectorAll('.faq-q').forEach(function(b){
    b.addEventListener('click',function(){
      var open=b.getAttribute('aria-expanded')==='true';
      b.setAttribute('aria-expanded',String(!open));
      b.closest('.faq-item').classList.toggle('open',!open);
    });
  });

  /* ===== Galeria ===== */
  var g=d.getElementById('gallery');
  function gal(dir){ g.scrollBy({left:dir*(g.firstElementChild.getBoundingClientRect().width+16),behavior:reduce?'auto':'smooth'}); }
  var gp=d.getElementById('galPrev'), gn=d.getElementById('galNext');
  if(gp) gp.addEventListener('click',function(){gal(-1)});
  if(gn) gn.addEventListener('click',function(){gal(1)});
  if(g) g.addEventListener('keydown',function(e){ if(e.key==='ArrowRight'){e.preventDefault();gal(1)} if(e.key==='ArrowLeft'){e.preventDefault();gal(-1)} });

  /* ===== YouTube: embed oficial só ao clicar (privacidade e performance) ===== */
  var box=d.getElementById('ytBox'), play=d.getElementById('ytPlay');
  if(box && play){
    play.addEventListener('click',function(){
      var id=box.getAttribute('data-id');
      var f=d.createElement('iframe');
      f.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0';
      f.title='Vídeo em destaque do canal Papo de Bruxo no YouTube';
      f.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      f.allowFullscreen=true; f.loading='lazy';
      box.replaceChildren(f);
      track('yt_video_play',{video_id:id});
    });
  }
})();
