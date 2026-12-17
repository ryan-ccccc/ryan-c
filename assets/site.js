// An abstract point cloud inspired by the scanner's 3D viewer.
const canvas = document.querySelector('.hero canvas');
if (canvas) {
  const ctx = canvas.getContext('2d');
  const tau = 2 * Math.PI;
  function draw(angle) {
    ctx.clearRect(0,0,1000,1000);
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(500,500,0,500,500,485);
    glow.addColorStop(0,'#302b8544');
    glow.addColorStop(1,'#1423ff00');
    ctx.fillStyle = glow;
    ctx.fillRect(0,0,1000,1000);
    for (let i=0;i<360;i++) {
      const u=tau*i/360, c=Math.cos(u), s=Math.sin(u);
      const wave=3*u+angle;
      const radius=295+58*Math.cos(wave);
      const depth=155*Math.sin(wave);
      ctx.fillStyle='hsl('+(226+44*c+14*s)+' 95% 67%)';
      for(let j=0;j<100;j++) {
        const v=tau*j/100;
        const r=radius+111*Math.cos(v);
        const x=r*c, y=r*s, z=depth+111*Math.sin(v);
        const h=.72*y+.694*z;
        const size=2.1+1.25*(.694*y-.72*z)/460;
        ctx.globalAlpha=.38+.44*(1+Math.cos(v+u*2))/2;
        ctx.beginPath();
        ctx.arc(500+.88*x+.475*h,500-.475*x+.88*h,size,0,tau);
        ctx.fill();
      }
    }
    ctx.globalAlpha=1;
  }
  draw(.55);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let frame;
    canvas.addEventListener('pointermove',event=>{
      if (event.pointerType !== 'mouse') return;
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>draw(2*event.offsetX/canvas.clientWidth-.45));
    });
  }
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