// Project a rippling ring of scan points into the hero.
const canvas = document.querySelector('.hero canvas');
if (canvas) {
  const ctx = canvas.getContext('2d');
  const {sin, cos, PI} = Math;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hero = canvas.closest('.hero');
  const stage = canvas.parentElement;
  const intro = hero.querySelector('.intro');
  const nav = document.querySelector('nav');
  const clamp = n => Math.max(0,Math.min(1,n));
  const smooth = n => n*n*(3-2*n);
  let travel, dx, dy, scale, previous;
  function reveal() {
    const p = clamp(window.scrollY / travel);
    if (previous === p) return;
    previous = p;
    const start = reduced.matches ? (p < .5 ? 1 : 0) : 1-smooth(clamp(p/.84));
    const fade = reduced.matches ? (p < .5 ? 0 : 1) : smooth(clamp((p-.49)/.43));
    const style = document.body.style;
    style.setProperty('--cloud', 'translate3d('+dx*start+'px,'+dy*start+'px,0) scale('+(1+scale*start)+')');
    style.setProperty('--rise', (1-fade)*36+'px');
    style.setProperty('--reveal', fade);
    style.setProperty('--nav-shift', (fade-1)*100+'%');
    intro.style.pointerEvents = nav.style.pointerEvents = fade < .15 ? 'none' : '';
  }
  function measure() {
    document.body.classList.add('opening');
    const size = canvas.offsetWidth;
    travel = Math.max(1,hero.offsetHeight-stage.offsetHeight);
    dx = stage.clientWidth/2 - canvas.offsetLeft - size/2;
    dy = window.innerHeight/2 - canvas.offsetTop - size/2;
    scale = Math.min(window.innerWidth*.94,window.innerHeight*.86,920)/size-1;
    previous = null;
    reveal();
  }
  window.addEventListener('scroll',reveal,{passive:true});
  window.addEventListener('resize',measure);
  new ResizeObserver(measure).observe(stage);
  measure();
  let time = 0, last = 0, frame = 0, visible = false;
  let x = 0, y = 0, targetX = 0, targetY = 0;
  const rings = Array.from({length: 320}, (_,i) => {
    const u = 2*PI*i/320;
    return {u, c:cos(u), s:sin(u)};
  });
  const section = Array.from({length: 84}, (_,i) => {
    const v = 2*PI*i/84;
    return {c:cos(v), s:sin(v)};
  });
  canvas.style.background = 'radial-gradient(closest-side, #30247b55, transparent)';
  function draw() {
    const pitch = .74 + .15*sin(time*.43) + .38*y;
    const roll = -.49 + .22*sin(time*.32) + .48*x;
    const cp = cos(pitch), sp = sin(pitch), cr = cos(roll), sr = sin(roll);
    ctx.clearRect(0,0,1000,1000);
    ctx.globalCompositeOperation = 'lighter';
    for (const {u,c,s} of rings) {
      const wave = 3*u + .55 + time*.5 + .9*x;
      const radius = 276 + 53*cos(wave);
      const depth = 144*sin(wave) + 16*cos(2*u-time*.67);
      const tube = 97 + 13*sin(2*u-time*.8);
      const twist = .48*sin(wave+time*.24);
      const a = cos(twist), b = sin(twist);
      const hue = 227 + 48*c + 12*s + 10*sin(time*.6+u);
      const glint = Math.pow((1+cos(u-time*.72))/2,16);
      ctx.fillStyle = 'hsl('+hue+' 97% '+(65+glint*10)+'%)';
      for (const p of section) {
        const r = radius + tube*(a*p.c-b*p.s);
        const z = depth + tube*(b*p.c+a*p.s);
        const h = cp*r*s + sp*z;
        const near = (sp*r*s-cp*z)/460;
        const size = 3.25 + 1.35*near + .45*glint;
        ctx.globalAlpha = .54 + .21*near + .14*p.c + .1*glint;
        ctx.fillRect(500+cr*r*c-sr*h,500+sr*r*c+cr*h,size,size);
      }
    }
    ctx.globalAlpha = 1;
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (last && now-last < 1000/60-1) return;
    const dt = last ? Math.min((now-last)/1000,.05) : 0;
    last = now;
    time += dt;
    const ease = 1-Math.exp(-5*dt);
    x += (targetX-x)*ease;
    y += (targetY-y)*ease;
    draw();
  }
  function sync() {
    previous = null;
    reveal();
    cancelAnimationFrame(frame);
    last = 0;
    if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(tick);
  }
  function release() { targetX = targetY = 0; }
  function steer(event) {
    const box = canvas.getBoundingClientRect();
    targetX = 2*(event.clientX-box.left)/box.width-1;
    targetY = 2*(event.clientY-box.top)/box.height-1;
  }
  canvas.addEventListener('pointermove',steer);
  canvas.addEventListener('pointerdown',steer);
  canvas.addEventListener('pointerleave',release);
  canvas.addEventListener('pointercancel',release);
  canvas.addEventListener('pointerup',e=>{ if(e.pointerType!=='mouse') release(); });
  reduced.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  draw();
  new IntersectionObserver(([entry])=>{
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
}
const article=document.querySelector('article');
if(article){
  const picker=document.querySelector('.tools select');
  const headings=article.querySelectorAll('h1,h2,h3');
  headings.forEach((heading,index)=>{
    if(index===0) heading.classList.add('first');
    if(!heading.id) heading.id='section-'+index;
    if(heading.tagName==='H3' && article.querySelectorAll('h2').length>3) return;
    picker.add(new Option(heading.textContent.trim(),heading.id));
  });
  picker.hidden=picker.length<3;
  picker.addEventListener('change',()=>{
    if(picker.value) location.hash=picker.value;
    picker.selectedIndex=0;
  });
}