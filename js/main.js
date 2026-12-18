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
  var intro=d.getElementById('intro'), vid=d.getElementById('introVideo'), skip=d.getElementById('introSkip');
  var isDesktop=innerWidth >= 900 && innerWidth > innerHeight;
  var DISSOLVE_AT=7.2, DISSOLVE_MS=isDesktop ? 1000 : 3000, finished=false, dissolving=false, raf=0;
  function finishIntro(){
    if(finished) return; finished=true;
    if(raf){ cancelAnimationFrame(raf); raf=0; }
    root.classList.add('intro-reveal','intro-over');
    if(intro){ intro.classList.add('done'); }
    try{ sessionStorage.setItem('pdb-intro','1'); }catch(e){}
    if(vid){ try{ vid.pause(); }catch(e){} }
  }
  if(intro && vid && root.classList.contains('has-intro')){
    vid.src=isDesktop ? 'assets/video/abertura-desktop.mp4' : 'assets/video/abertura mobile.mp4';
    if(isDesktop){
      root.classList.add('intro-desktop');
      intro.classList.add('is-desktop');
      vid.removeAttribute('poster');
    }
    function finishDesktopIntro(){
      if(finished||dissolving) return;
      dissolving=true;
      root.classList.add('intro-reveal');
      intro.classList.add('desktop-complete');
      setTimeout(finishIntro,1000);
    }
    function startDissolve(){
      if(finished||dissolving) return;
      dissolving=true;
      var canvas=d.getElementById('introSmoke');
      try{
        if(!canvas) throw new Error('Canvas de fumaça indisponível');
        var W=Math.max(60,Math.ceil(innerWidth/4)), H=Math.max(60,Math.ceil(innerHeight/4));
        canvas.width=W; canvas.height=H;
        var ctx=canvas.getContext('2d',{willReadFrequently:true});
        if(!ctx) throw new Error('Contexto de canvas indisponível');
        var vw=vid.videoWidth||720, vh=vid.videoHeight||1280, drawX=0, drawY=0, drawW=W, drawH=H;
        if(isDesktop){
          var cover=Math.max(W/vw,H/vh);
          drawW=vw*cover; drawH=vh*cover; drawX=(W-drawW)/2; drawY=(H-drawH)/2;
        } else if(innerWidth<innerHeight){
          var cover=Math.max(W/vw,H/vh);
          drawW=vw*cover; drawH=vh*cover; drawX=(W-drawW)/2; drawY=(H-drawH)/2;
        } else {
          drawW=H*9/16; drawX=(W-drawW)/2;
        }
        ctx.fillStyle='rgb(5,3,3)'; ctx.fillRect(0,0,W,H);
        ctx.drawImage(vid,drawX,drawY,drawW,drawH);
        ctx.getImageData(0,0,W,H);
        intro.classList.add('dissolving');
        var started=performance.now();
        function dissolve(now){
          if(finished) return;
          var p=Math.min(1,(now-started)/DISSOLVE_MS), e=p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
          ctx.fillStyle='rgb(5,3,3)'; ctx.fillRect(0,0,W,H);
          ctx.drawImage(vid,drawX,drawY,drawW,drawH);
          var frame=ctx.getImageData(0,0,W,H), pixels=frame.data;
          for(var y=0;y<H;y++) for(var x=0;x<W;x++){
            var i=(y*W+x)*4, lum=Math.min(1,(.3*pixels[i]+.59*pixels[i+1]+.11*pixels[i+2])/95), edge=1;
            if(!isDesktop && innerWidth>=innerHeight){
              var px=x-drawX, fade=Math.max(1,drawW*.22);
              edge=Math.max(0,Math.min(1,px/fade,(drawW-px)/fade));
            }
            pixels[i+3]=Math.round(255*Math.max(0,Math.min(1,1.7-2.35*e+1.25*(lum-.5)))*edge);
          }
          ctx.putImageData(frame,0,0);
          if(isDesktop ? p>0 : p>.12) root.classList.add('intro-reveal');
          if(p>=1){ finishIntro(); return; }
          raf=requestAnimationFrame(dissolve);
        }
        raf=requestAnimationFrame(dissolve);
      }catch(e){
        root.classList.add('intro-reveal');
        intro.style.transition='opacity '+DISSOLVE_MS+'ms ease-in-out';
        intro.style.opacity='0';
        setTimeout(finishIntro,DISSOLVE_MS);
      }
    }
    function watch(){
      if(finished||dissolving) return;
      if(isDesktop){
        if(vid.ended){ finishDesktopIntro(); return; }
        raf=requestAnimationFrame(watch);
        return;
      }
      if(vid.ended||vid.currentTime>=DISSOLVE_AT){ startDissolve(); return; }
      raf=requestAnimationFrame(watch);
    }
    vid.addEventListener('ended',isDesktop ? finishDesktopIntro : startDissolve);
    vid.addEventListener('error',finishIntro);
    skip.addEventListener('click',function(){ cancelAnimationFrame(raf); finishIntro(); });
    d.addEventListener('keydown',function(e){ if(e.key==='Escape') finishIntro(); });
    var pr=vid.play();
    if(pr && pr.then){
      pr.then(function(){ raf=requestAnimationFrame(watch); }).catch(finishIntro);
    } else { raf=requestAnimationFrame(watch); }
    /* segurança: nunca prender o visitante na abertura */
    setTimeout(finishIntro,15000);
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
