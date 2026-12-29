'use strict';
// Original vector artwork. Canvas is shared by the stage preview and PNG exporter.
const Stage = (() => {
  function canvas() {
    const c = document.createElement('canvas');
    c.width=1920; c.height=1080;
    return c;
  }
  function harbor() {
    const c=canvas(), g=c.getContext('2d');
    let seed=343;
    function rand() { seed=(1664525*seed+1013904223)>>>0; return seed/4294967296; }
    function rect(color,x,y,w,h) { g.fillStyle=color;g.fillRect(x,y,w,h); }
    function gradient(y,h,stops) {
      const m=g.createLinearGradient(0,y,0,y+h);
      stops.forEach(([k,color])=>m.addColorStop(k,color));
      return m;
    }
    function circle(color,x,y,r) {
      g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=color;g.fill();
    }
    function path(color,d) { g.fillStyle=color;g.fill(new Path2D(d)); }
    rect(gradient(0,630,[[0,'#143151'],[.41,'#3f7a94'],[.76,'#ecac8b'],[1,'#ffda9e']]),0,0,1920,645);
    for(let i=0;i<142;i++) circle('#fffcdd99',rand()*1920,rand()*342,rand()*1.7);
    const sun=g.createRadialGradient(1240,402,60,1240,402,440);
    sun.addColorStop(0,'#ffcb85a0');sun.addColorStop(1,'#ffba6600');
    rect(sun,800,0,890,650);
    circle('#ffefbd',1240,402,115);
    for(let i=0;i<24;i++) {
      const x=rand()*2160-300, y=220+rand()*300, w=130+rand()*480;
      g.fillStyle=i%2?'#ffd5ac38':'#ffc19955';g.beginPath();
      g.ellipse(x,y,w,2+rand()*8,-.03,0,Math.PI*2);g.fill();
    }
    for(let i=0;i<5;i++){
      g.save();g.translate(880+i*63,230+Math.sin(i*1.6)*47-i*17);g.scale(.6+.12*i,.7+i*.13);
      path('#1c3b52','M-29 -8 Q-12 -10 0 0 Q10 -14 28 -13 Q12 -9 1 7 Q-9 -5 -29 -8');g.restore();
    }
    for(let i=0;i<3;i++){
      g.beginPath();g.moveTo(0,654);
      for(let x=0;x<=1940;x+=20){
        const y=590-Math.pow(Math.abs(x-1140)/1100,1.2)*(178-i*43+62*Math.sin(x/131+i)+30*Math.cos(x/61))+i*15+rand()*12;
        g.lineTo(x,y);
      }
      g.lineTo(1940,654);g.fillStyle=['#817589','#565e79','#28516a'][i];g.fill();
    }
    for(let i=0;i<95;i++) {
      const x=rand()*2100-60;
      if(x>850&&x<1390)continue;
      const h=rand()*72+12, y=626-h, w=rand()*36+14;
      rect('#234461',x,y,w,h);rect('#234461',x+8,y-6,w-15,6);
      if(i%4===1)rect('#234461',x+10,y-35,2,36);
      for(let k=0;k<h/10;k++)if(rand()>.49)rect('#ffca88',x+6,y+k*10+4,5,3);
    }
    rect(gradient(613,467,[[0,'#4a8a99'],[.38,'#1c536f'],[1,'#092c47']]),0,613,1920,467);
    for(let i=0;i<1650;i++){
      const x=rand()*1920, y=rand()*440;
      const hot=Math.abs(x-1240)<rand()*(135+y*.43);
      rect(hot?'#ffd99694':(i%2?'#a0d9cf36':'#152f523d'),x,615+y,(4+rand()*70)*(1+y/590),1+rand()*4);
    }
    const ink='#132e46';
    path(ink,'M0 385L155 445 190 512 330 547 430 531 573 563 670 623 813 701 835 716 492 790 0 900Z');
    path('#29465c','M0 385L155 445 190 512 330 547 430 531 573 563 670 623 511 589 309 609 130 547 0 606Z');
    path('#f2dbc0','M383 542L413 222 476 222 513 556Z');
    path('#9a7877','M383 542L413 222 442 222 431 551Z');
    path('#c85545','M402 327L487 312 498 409 394 428Z');
    path('#843f4b','M402 327L439 320 435 422 394 428Z');
    rect(ink,387,221,116,16);rect(ink,401,154,88,69);
    rect('#ffce76',408,159,74,53);
    for(const x of [427,456])rect(ink,x,157,5,58);
    path(ink,'M384 155L445 111 506 155Z');rect(ink,443,83,4,48);
    rect(ink,439,262,15,32);rect(ink,437,466,18,38);
    path('#ffe3ab38','M446 174 L1920 35 1920 345 446 198Z');
    circle('#fff6c1',445,185,13);
    const glow=g.createRadialGradient(445,185,10,445,185,104);
    glow.addColorStop(0,'#ffe190b0');glow.addColorStop(1,'#ffe19000');rect(glow,330,70,230,230);
    path(ink,'M0 533L238 519 313 574 468 569 550 644 676 679 810 785 0 1040Z');
    path('#11293a','M1505 631L1703 631 1662 655 1532 655Z');rect(ink,1591,437,5,194);
    path('#ffdfa4','M1582 453L1582 612 1495 612Z');path('#d97757','M1604 494L1604 613 1665 613Z');
    path('#b6493a','M1596 437L1640 446 1596 454Z');
    return c;
  }
  function panel() {
    const c=canvas(), g=c.getContext('2d');
    const gradient=g.createLinearGradient(0,704,0,1080);
    gradient.addColorStop(0,'#07182600');gradient.addColorStop(.24,'#081d2edb');gradient.addColorStop(1,'#07192bfa');
    g.fillStyle=gradient;g.fillRect(0,704,1920,376);
    g.fillStyle='#fac578';g.fillRect(104,789,5,180);
    g.beginPath();g.moveTo(1770,964);g.lineTo(1794,964);g.lineTo(1782,979);g.fill();
    return c;
  }
  function fit(img,portrait) {
    const c=canvas(), g=c.getContext('2d');
    const scale=portrait?Math.min(1070/img.height,1050/img.width):Math.max(1920/img.width,1080/img.height);
    const w=scale*img.width,h=scale*img.height;
    g.drawImage(img,(1920-w)/2,portrait?1080-h:(1080-h)/2,w,h);
    return c;
  }
  return {harbor,panel,fit};
})();
