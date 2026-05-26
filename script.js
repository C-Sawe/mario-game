const C = document.getElementById('gc');
const cx = C.getContext('2d');
const W = 680, H = 400;
const TILE = 32;

let score = 0, coins = 0, lives = 3, timeLeft = 300, gameState = 'play', deathTimer = 0, winTimer = 0;
let camX = 0;
let particles = [];

const SKY = '#5c94fc', GROUND_TOP = '#e8b76a', GROUND_FILL = '#c8845a';
const BRICK_C = '#c8845a', QBLOCK_C = '#e8b76a', PIPE_C = '#5ba03c';

function px(n){ return String(n).padStart(6,'0'); }
function p2(n){ return String(n).padStart(2,'0'); }

const keys = {};
document.addEventListener('keydown', e=>{
  keys[e.code]=true;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
  if((e.code==='ArrowUp'||e.code==='KeyW'||e.code==='KeyZ'||e.code==='Space') && gameState==='play') tryJump();
  if(gameState==='dead' && deathTimer<=0) restartLevel();
  if(gameState==='win' && winTimer<=0) restartLevel();
});
document.addEventListener('keyup', e=>{ keys[e.code]=false; });

let player, platforms, enemies, items, flagPole, goalX;

function buildLevel(){
  camX=0;
  platforms=[];
  enemies=[];
  items=[];
  particles=[];
  timeLeft=300;

  const ground = [];
  for(let x=0;x<200;x++){
    if(x<60||x>62) ground.push({x:x*TILE, y:H-TILE, w:TILE, h:TILE, type:'ground'});
  }
  platforms.push(...ground);

  const bricks=[
    {x:15,y:7},{x:16,y:7},{x:19,y:7},{x:20,y:7},{x:21,y:7},
    {x:22,y:7},{x:36,y:7},{x:37,y:7},{x:38,y:7},
    {x:10,y:9},{x:11,y:9},{x:12,y:9},{x:13,y:9},
    {x:46,y:7},{x:47,y:7},{x:50,y:7},{x:51,y:7},
    {x:56,y:7},{x:57,y:7},{x:58,y:7},{x:59,y:7},
    {x:70,y:7},{x:71,y:7},{x:72,y:7},{x:73,y:7},{x:74,y:7},
    {x:80,y:9},{x:82,y:8},{x:84,y:7},
    {x:90,y:9},{x:91,y:9},{x:92,y:9},{x:93,y:9},
    {x:100,y:7},{x:101,y:7},{x:102,y:7},
    {x:110,y:7},{x:113,y:7},{x:120,y:9},{x:122,y:8},{x:124,y:7},{x:126,y:8},{x:128,y:9}
  ];
  for(let b of bricks){
    platforms.push({x:b.x*TILE, y:b.y*TILE, w:TILE, h:TILE, type:'brick'});
  }

  const qblocks=[
    {x:17,y:7,coin:true},{x:18,y:7,coin:false,mushroom:true},
    {x:35,y:7,coin:true},{x:39,y:7,coin:true},
    {x:49,y:7,coin:true},{x:77,y:7,coin:true},{x:95,y:5,coin:true},{x:105,y:7,coin:true}
  ];
  for(let q of qblocks){
    platforms.push({x:q.x*TILE, y:q.y*TILE, w:TILE, h:TILE, type:'qblock', used:false, coin:q.coin, mushroom:!!q.mushroom});
  }

  const pipes=[
    {x:28,h:2},{x:38,h:3},{x:55,h:2},{x:67,h:3},{x:86,h:2},{x:107,h:4},{x:118,h:2}
  ];
  for(let p of pipes){
    platforms.push({x:p.x*TILE, y:H-TILE*(p.h+1), w:TILE*2, h:TILE*(p.h+1), type:'pipe'});
  }

  goalX = 140*TILE;
  flagPole = {x:goalX, y:H-TILE*10, h:9*TILE, flagY:0};

  enemies = [
    {x:18*TILE,y:H-TILE*2,w:TILE,h:TILE,dx:-1.2,alive:true,type:'goomba'},
    {x:25*TILE,y:H-TILE*2,w:TILE,h:TILE,dx:-1,alive:true,type:'goomba'},
    {x:35*TILE,y:H-TILE*2,w:TILE,h:TILE,dx:-1.2,alive:true,type:'goomba'},
    {x:48*TILE,y:H-TILE*2,w:TILE,h:TILE,dx:-1,alive:true,type:'goomba'},
    {x:65*TILE,y:H-TILE*2,w:TILE,h:TILE,dx:-1.2,alive:true,type:'goomba'},
    {x:72*TILE,y:H-TILE*2,w:TILE,h:TILE,dx:-0.8,alive:true,type:'goomba'},
    {x:88*TILE,y:H-TILE*2,w:TILE,h:TILE,dx:-1,alive:true,type:'goomba'},
    {x:98*TILE,y:H-TILE*2,w:TILE,h:TILE,dx:-1.2,alive:true,type:'goomba'},
    {x:112*TILE,y:H-TILE*2,w:TILE,h:TILE,dx:-1,alive:true,type:'goomba'},
    {x:130*TILE,y:H-TILE*2,w:TILE,h:TILE,dx:-1.2,alive:true,type:'goomba'},
  ];

  items = [];

  player = {
    x:3*TILE, y:H-TILE*3,
    w:TILE-4, h:TILE-4,
    dx:0, dy:0,
    onGround:false,
    jumps:0,
    big:false,
    invincible:0,
    dead:false,
    animFrame:0,
    animTimer:0,
    facing:1
  };
}

function tryJump(){
  if(player.dead) return;
  if(player.onGround){ player.dy=-14; player.onGround=false; player.jumps=1; }
  else if(player.jumps<2){ player.dy=-12; player.jumps++; }
}

function aabb(a,b){ return a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y; }

function resolvePlayer(){
  player.dy += 0.7;
  if(player.dy>18) player.dy=18;

  player.x += player.dx;
  if(player.x < camX) {
    player.x = camX;
    player.dx = 0;
  }

  for(let p of platforms){
    if(aabb(player,p)){
      if(player.dx>0) player.x=p.x-player.w;
      else if(player.dx<0) player.x=p.x+p.w;
      player.dx=0;
    }
  }

  player.y += player.dy;
  player.onGround=false;
  for(let p of platforms){
    if(aabb(player,p)){
      if(player.dy>0){
        player.y=p.y-player.h;
        player.dy=0; player.onGround=true; player.jumps=0;
      } else if(player.dy<0){
        player.y=p.y+p.h;
        player.dy=0;
        if(p.type==='qblock' && !p.used){
          p.used=true;
          if(p.coin){
            score+=200; coins++;
            document.getElementById('sc').textContent=px(score);
            document.getElementById('cn').textContent=p2(coins);
            particles.push({
              x: p.x + TILE/2,
              y: p.y - 8,
              vx: 0,
              vy: -9,
              timer: 25,
              type: 'coin'
            });
          }
          if(p.mushroom && !player.big){
            items.push({x:p.x,y:p.y-TILE,w:TILE,h:TILE,type:'mushroom',dx:1.5,dy:0,onGround:false});
          }
        } else if(p.type==='brick'){
          if(player.big){
            p.broken=true;
            score+=100;
            particles.push(
              {x: p.x + 8, y: p.y + 8, vx: -2.5, vy: -7, timer: 30, type: 'debris'},
              {x: p.x + 24, y: p.y + 8, vx: 2.5, vy: -7, timer: 30, type: 'debris'},
              {x: p.x + 8, y: p.y + 24, vx: -1.5, vy: -4, timer: 30, type: 'debris'},
              {x: p.x + 24, y: p.y + 24, vx: 1.5, vy: -4, timer: 30, type: 'debris'}
            );
          } else {
            score+=50;
          }
          document.getElementById('sc').textContent=px(score);
        }
      }
    }
  }
  platforms = platforms.filter(p => !p.broken);
}

let timer60=0;
function updateTime(){
  timer60++;
  if(timer60>=60){
    timer60=0;
    timeLeft=Math.max(0,timeLeft-1);
    document.getElementById('tm').textContent=String(timeLeft).padStart(3,'0');
    if(timeLeft <= 0 && !player.dead) {
      killPlayer();
    }
  }
}

function updateEnemies(){
  for(let e of enemies){
    if(!e.alive) continue;
    e.dy = (e.dy||0) + 0.7;
    e.x += e.dx;
    e.y += e.dy;
    e.onGround=false;
    for(let p of platforms){
      if(aabb(e,p)){
        if(e.dy>0){ e.y=p.y-e.h; e.dy=0; e.onGround=true; }
        else if(e.dy<0){ e.y=p.y+p.h; e.dy=0; }
        else { e.dx=-e.dx; }
      }
    }
    if(e.x<0) e.dx=Math.abs(e.dx);
  }
}

function updateItems(){
  for(let it of items){
    it.dy = (it.dy||0)+0.7;
    it.x+=it.dx; it.y+=it.dy;
    it.onGround=false;
    for(let p of platforms){
      if(aabb(it,p)){
        if(it.dy>0){ it.y=p.y-it.h; it.dy=0; it.onGround=true; }
        else { it.y=p.y+p.h; it.dy=0; }
        if(!it.onGround || (it.dx!==0 && aabb({x:it.x+it.dx*2,y:it.y,w:it.w,h:it.h},p))){ it.dx=-it.dx; }
      }
    }
    if(aabb(player,it)){
      it.collected=true;
      if(it.type==='mushroom'){
        player.big=true;
        player.y -= TILE; // Offset up to avoid grounding issues
        score+=1000;
      }
      document.getElementById('sc').textContent=px(score);
    }
  }
  items=items.filter(i=>!i.collected && i.y<H+100);
}

function updateParticles(){
  particles.forEach(pt => {
    pt.x += pt.vx || 0;
    pt.y += pt.vy;
    pt.vy += 0.55; // gravity
    pt.timer--;
  });
  particles = particles.filter(pt => pt.timer > 0);
}

function checkCollisions(){
  if(player.invincible>0){ player.invincible--; }
  for(let e of enemies){
    if(!e.alive) continue;
    if(aabb(player,e)){
      if(player.dy>0 && player.y+player.h < e.y+e.h*0.75){
        e.alive=false; score+=100;
        document.getElementById('sc').textContent=px(score);
        player.dy=-8;
      } else {
        if(player.invincible<=0){
          if(player.big){ player.big=false; player.invincible=120; }
          else { killPlayer(); }
        }
      }
    }
  }
  if(player.x+player.w >= flagPole.x && gameState==='play'){
    gameState='win';
    winTimer=180;
    score+=5000;
    document.getElementById('sc').textContent=px(score);
  }
}

function killPlayer(){
  player.dead=true; player.dy=-15; gameState='dead'; deathTimer=120;
  lives--; document.getElementById('lv').textContent=lives;
}

function restartLevel(){
  if(lives<=0){
    lives=3; score=0; coins=0; timeLeft=300;
    document.getElementById('lv').textContent=lives;
    document.getElementById('sc').textContent=px(score);
    document.getElementById('cn').textContent=p2(coins);
  }
  gameState='play';
  buildLevel();
}

function drawPlatform(p){
  const sx=p.x-camX;
  if(sx+p.w<0||sx>W) return;
  if(p.type==='ground'){
    cx.fillStyle=GROUND_TOP; cx.fillRect(sx,p.y,p.w,4);
    cx.fillStyle=GROUND_FILL; cx.fillRect(sx,p.y+4,p.w,p.h-4);
    cx.strokeStyle='#a05030'; cx.lineWidth=0.5; cx.strokeRect(sx,p.y,p.w,p.h);
  } else if(p.type==='brick'){
    cx.fillStyle=BRICK_C; cx.fillRect(sx,p.y,p.w,p.h);
    cx.fillStyle='#b06040';
    cx.fillRect(sx,p.y,p.w/2-1,p.h/2-1);
    cx.fillRect(sx+p.w/2+1,p.y+p.h/2+1,p.w/2-1,p.h/2-1);
    cx.strokeStyle='#804020'; cx.lineWidth=1; cx.strokeRect(sx,p.y,p.w,p.h);
    cx.beginPath(); cx.moveTo(sx,p.y+p.h/2); cx.lineTo(sx+p.w,p.y+p.h/2); cx.stroke();
    cx.beginPath(); cx.moveTo(sx+p.w/2,p.y); cx.lineTo(sx+p.w/2,p.y+p.h/2); cx.stroke();
    cx.beginPath(); cx.moveTo(sx,p.y+p.h/2); cx.lineTo(sx+p.w/2,p.y+p.h/2); cx.stroke();
  } else if(p.type==='qblock'){
    cx.fillStyle=p.used?'#888':'#e8b76a'; cx.fillRect(sx,p.y,p.w,p.h);
    if(!p.used){
      cx.fillStyle='#c8963a';
      cx.fillRect(sx+4,p.y+4,p.w-8,2); cx.fillRect(sx+4,p.y+p.h-6,p.w-8,2);
      cx.fillRect(sx+4,p.y+4,2,p.h-8); cx.fillRect(sx+p.w-6,p.y+4,2,p.h-8);
      cx.fillStyle='#fff'; cx.font='bold 18px monospace'; cx.textAlign='center'; cx.fillText('?',sx+p.w/2,p.y+p.h-7);
    }
    cx.strokeStyle='#a06000'; cx.lineWidth=1; cx.strokeRect(sx,p.y,p.w,p.h);
  } else if(p.type==='pipe'){
    cx.fillStyle='#3a8030'; cx.fillRect(sx,p.y,p.w,p.h);
    cx.fillStyle=PIPE_C; cx.fillRect(sx+2,p.y+TILE,p.w-4,p.h-TILE);
    cx.fillStyle='#7dd060'; cx.fillRect(sx-3,p.y,p.w+6,TILE);
    cx.fillStyle='#3a8030'; cx.fillRect(sx-1,p.y+2,p.w+2,TILE-4);
    cx.strokeStyle='#205020'; cx.lineWidth=1; cx.strokeRect(sx-3,p.y,p.w+6,TILE); cx.strokeRect(sx+2,p.y+TILE,p.w-4,p.h-TILE);
  }
}

function drawPlayer(){
  const sx=player.x-camX;
  const big=player.big;
  const ph=big?TILE*2-4:TILE-4;
  const pw=player.w;
  if(player.invincible>0 && Math.floor(player.invincible/4)%2===0) return;
  cx.save();
  if(player.facing===-1){ cx.scale(-1,1); }
  const ox = player.facing===-1 ? -(sx+pw) : sx;

  cx.fillStyle='#e83030'; cx.fillRect(ox,player.y,pw,ph*(big?0.5:0.45));
  cx.fillStyle='#f5a623'; cx.fillRect(ox+pw*0.1,player.y+ph*(big?0.5:0.45),pw*0.8,ph*(big?0.5:0.55));
  cx.fillStyle='#f5d5a0'; cx.fillRect(ox+pw*0.15,player.y+ph*0.12,pw*0.7,ph*0.28);
  cx.fillStyle='#111'; cx.fillRect(ox+pw*0.2,player.y+ph*0.15,3,3); cx.fillRect(ox+pw*0.6,player.y+ph*0.15,3,3);
  cx.fillStyle='#c04010'; cx.fillRect(ox+pw*0.25,player.y+ph*0.32,pw*0.5,ph*0.06);
  cx.fillStyle='#7a4010'; cx.fillRect(ox+pw*0.05,player.y,pw*0.9,ph*0.2);
  cx.fillStyle='#3050c8'; cx.fillRect(ox+pw*0.05,player.y+ph*0.55,pw*0.9,ph*0.35);
  cx.fillStyle='#503010'; cx.fillRect(ox,player.y+ph*0.88,pw*0.35,ph*0.12); cx.fillRect(ox+pw*0.65,player.y+ph*0.88,pw*0.35,ph*0.12);
  cx.restore();
}

function drawGoomba(e){
  const sx=e.x-camX;
  if(sx+e.w<0||sx>W) return;
  cx.fillStyle='#a05030'; cx.fillRect(sx,e.y,e.w,e.h);
  cx.fillStyle='#c8703a'; cx.fillRect(sx+4,e.y+4,e.w-8,e.h-8);
  cx.fillStyle='#fff'; cx.fillRect(sx+e.w*0.15,e.y+e.h*0.25,e.w*0.25,e.h*0.25); cx.fillRect(sx+e.w*0.6,e.y+e.h*0.25,e.w*0.25,e.h*0.25);
  cx.fillStyle='#000'; cx.fillRect(sx+e.w*0.2,e.y+e.h*0.3,4,4); cx.fillRect(sx+e.w*0.65,e.y+e.h*0.3,4,4);
  cx.fillStyle='#804020'; cx.fillRect(sx+e.w*0.15,e.y+e.h*0.6,e.w*0.7,3);
  cx.fillStyle='#603010'; cx.fillRect(sx,e.y+e.h*0.85,e.w*0.35,e.h*0.15); cx.fillRect(sx+e.w*0.65,e.y+e.h*0.85,e.w*0.35,e.h*0.15);
}

function drawMushroom(it){
  const sx=it.x-camX;
  cx.fillStyle='#e83030'; cx.beginPath(); cx.arc(sx+it.w/2,it.y+it.h*0.5,it.w*0.5,Math.PI,0); cx.fill();
  cx.fillStyle='#fff'; cx.fillRect(sx+4,it.y+it.h*0.5,it.w-8,it.h*0.5);
  cx.fillStyle='#f5d5a0'; cx.fillRect(sx+it.w*0.3,it.y+it.h*0.5,it.w*0.4,it.h*0.35);
  cx.fillStyle='#fff'; cx.fillRect(sx+it.w*0.2,it.y+it.h*0.1,8,8); cx.fillRect(sx+it.w*0.55,it.y+it.h*0.2,7,7);
}

function drawFlag(){
  const sx=flagPole.x-camX;
  if(sx<-10||sx>W+10) return;
  cx.fillStyle='#555'; cx.fillRect(sx,flagPole.y,3,flagPole.h);
  cx.fillStyle='#e83030'; cx.fillRect(sx+3,flagPole.y+2+flagPole.flagY,20,14);
  cx.fillStyle='#c8a040'; cx.beginPath(); cx.arc(sx+1,flagPole.y,5,0,Math.PI*2); cx.fill();
}

function drawParticles(){
  particles.forEach(pt => {
    if(pt.type === 'coin'){
      cx.fillStyle = '#ffd700';
      cx.beginPath();
      cx.ellipse(pt.x - camX, pt.y, 4, 8, 0, 0, Math.PI*2);
      cx.fill();
    } else if(pt.type === 'debris'){
      cx.fillStyle = '#c8845a';
      cx.fillRect(pt.x - camX, pt.y, 8, 8);
    }
  });
}

function drawBg(){
  cx.fillStyle=SKY; cx.fillRect(0,0,W,H);
  cx.fillStyle='#fff';
  const clouds=[[120,60,60,30],[300,40,80,35],[500,70,55,28],[700,50,70,32],[900,65,60,30],[1100,45,75,35]];
  for(let cl of clouds){
    const sx=cl[0]-camX*0.5;
    if(sx>-100&&sx<W+100){ cx.beginPath(); cx.ellipse(sx,cl[1],cl[2],cl[3],0,0,Math.PI*2); cx.fill(); }
  }
  cx.fillStyle='#7dd060';
  const hills=[[200,H-40,80,50],[600,H-40,110,65],[1200,H-40,90,55],[1800,H-40,100,60],[2400,H-50,80,50]];
  for(let h of hills){
    const sx=h[0]-camX*0.8;
    if(sx>-150&&sx<W+150){ cx.beginPath(); cx.ellipse(sx,h[1],h[2],h[3],0,0,Math.PI*2); cx.fill(); }
  }
}

function drawOverlay(){
  if(gameState==='dead'){
    cx.fillStyle='rgba(0,0,0,0.6)'; cx.fillRect(0,0,W,H);
    cx.fillStyle='#fff'; cx.font='bold 32px monospace'; cx.textAlign='center';
    cx.fillText('GAME OVER',W/2,H/2-20);
    if(deathTimer<=0){ cx.font='16px monospace'; cx.fillText(lives>0?'press any key to continue':'press any key to restart',W/2,H/2+20); }
  }
  if(gameState==='win'){
    cx.fillStyle='rgba(0,0,0,0.5)'; cx.fillRect(0,0,W,H);
    cx.fillStyle='#f8e71c'; cx.font='bold 32px monospace'; cx.textAlign='center';
    cx.fillText('LEVEL CLEAR!',W/2,H/2-20);
    cx.fillStyle='#fff'; cx.font='16px monospace'; cx.fillText('Score: '+px(score),W/2,H/2+16);
    if(winTimer<=0) cx.fillText('press any key to play again',W/2,H/2+44);
  }
}

let frame=0;
function loop(){
  frame++;
  if(gameState==='play'){
    updateTime();
    let ax=0;
    if(keys['ArrowLeft']||keys['KeyA']) ax=-1;
    if(keys['ArrowRight']||keys['KeyD']) ax=1;
    player.dx += ax*0.9;
    player.dx *= 0.78;
    if(Math.abs(player.dx)>5.5) player.dx=Math.sign(player.dx)*5.5;
    if(ax!==0) player.facing=ax;

    if(!player.dead){
      resolvePlayer();
      checkCollisions();
    } else {
      player.y+=player.dy; player.dy+=0.8;
    }
    updateEnemies();
    updateItems();
    updateParticles();

    if(!player.dead){
      if(player.x<camX+80 && camX>0) camX=Math.max(0,player.x-80);
      if(player.x>camX+W*0.5) camX=player.x-W*0.5;
      if(player.y>H+100) killPlayer();
    }
    if(player.dead){ deathTimer--; }
  } else {
    if(deathTimer>0) deathTimer--;
    if(winTimer>0) {
      winTimer--;
      if(gameState==='win'){
        if(flagPole.flagY < flagPole.h - 24){
          flagPole.flagY += 2;
          player.x = flagPole.x - 8;
          player.y = flagPole.y + flagPole.flagY;
        } else {
          player.dx = 2.0;
          player.x += player.dx;
          player.onGround = true;
          player.y = H - TILE * 2 - 4; // Stay grounded as walking right
        }
      }
    }
  }

  drawBg();
  for(let p of platforms) drawPlatform(p);
  drawFlag();
  for(let e of enemies) if(e.alive) drawGoomba(e);
  for(let it of items) if(!it.collected) drawMushroom(it);
  drawParticles();
  if(!player.dead||(player.dead&&player.y<H+100)) drawPlayer();
  drawOverlay();

  requestAnimationFrame(loop);
}

buildLevel();
loop();