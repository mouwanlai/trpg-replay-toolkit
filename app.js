'use strict';
const $ = id => document.getElementById(id);
const example = $('script').value;
const original = Stage.harbor(), panel = Stage.panel();
const audio = new Map(), portraits = new Map();
const ctx = $('screen').getContext('2d');
let stage=original, timeline, position=0, rowIndex=-1, playing=false, tickStart=0, raf;
let player=null, speaking=-1, target=null, revision=0;
const fmt = t => Replay.stamp(t).slice(3,8);
const problem = msg => { $('err').textContent = msg; };
const tag = (type, text) => {
  const e=document.createElement(type); e.textContent=text; return e;
};
function draw(row) {
  ctx.drawImage(stage,0,0);
  if (!row) return;
  if (portraits.has(row.name)) ctx.drawImage(portraits.get(row.name),0,0);
  ctx.drawImage(panel,0,0);
  ctx.textBaseline='top';
  ctx.font='bold 43px "Microsoft YaHei", sans-serif';
  ctx.fillStyle='#fbcb7d';ctx.fillText(row.name,150,784);
  ctx.font='50px "Microsoft YaHei", sans-serif';ctx.fillStyle='#f7f8f2';
  const chars=Array.from(row.text);
  ctx.fillText(chars.slice(0,30).join(''),150,853,1610);
  ctx.fillText(chars.slice(30).join(''),150,921,1610);
}
function silence() {
  if(player) {player.pause();player=null;}
  speaking=-1;
}
function show(t,force=false) {
  if (!timeline) return;
  position=Math.max(0,Math.min(t,timeline.duration));
  $('scrub').value=position;$('pos').value=fmt(position);
  const rows=timeline.lines;
  let i=rows.findLastIndex(row=>row.frame<=position*timeline.fps+.0001);
  if (position>=(timeline.frames-12)/timeline.fps) i=-1;
  const row=rows[i];
  if (force || i!==rowIndex) {
    $('lines').children[rowIndex]?.classList.remove('selected');
    $('lines').children[i]?.classList.add('selected');
    rowIndex=i;draw(row);
    $('active').textContent=row?'第 '+(i+1)+' 句 · '+row.name:(position<1?'场景渐入':'结束');
  }
  if (!playing || !row?.voiced || position<row.start || position>=row.end) {
    if(player) silence();
  } else if (speaking!==i) {
    silence();
    const wav=audio.get(row.id);
    speaking=i;
    if(position-row.start>=wav.seconds)return;
    player=new Audio(wav.url);player.currentTime=position-row.start;
    player.play().catch(e=>{if(e.name!=='AbortError')problem('浏览器无法播放音频，请检查格式。');});
  }
}
function pause() {
  playing=false;cancelAnimationFrame(raf);silence();
  $('play').textContent='▶';$('play').setAttribute('aria-label','播放');
}
function start() {
  if (!timeline) return;
  if(playing) {pause();return;}
  if(position>=timeline.duration) position=0;
  playing=true;tickStart=performance.now()-position*1000;
  $('play').textContent='Ⅱ';$('play').setAttribute('aria-label','暂停');
  function tick() {
    show((performance.now()-tickStart)/1000);
    if(position>=timeline.duration) pause();else raf=requestAnimationFrame(tick);
  }
  tick();
}
function jump(index) {
  if (!timeline) return;
  pause();
  const row=timeline.lines[Math.max(0,Math.min(timeline.lines.length-1,index))];
  show(row.frame/timeline.fps,true);
}
function clearSound() {
  silence(); for(const track of audio.values()) URL.revokeObjectURL(track.url);
  audio.clear();
}
function refresh() {
  pause();problem('');revision++;
  $('lines').replaceChildren();$('who').replaceChildren();
  timeline=null;rowIndex=-1;
  try {
    timeline=Replay.plan($('script').value,+$('fps').value,+$('cps').value,audio);
    const names=new Set(timeline.lines.map(r=>r.name));
    for(const name of names) $('who').add(new Option(name,name));
    for(const name of portraits.keys()) if(!names.has(name)) portraits.delete(name);
    $('scrub').max=timeline.duration;
    $('total').value=fmt(timeline.duration);
    $('summary').textContent=timeline.lines.length+' 句 · '+timeline.frames+' 帧';
    $('status').textContent=audio.size+' 句配音 · '+portraits.size+' 张立绘';
    timeline.lines.forEach((r,i)=>{
      const button=tag('button','');button.className='cue';
      button.append(tag('small',r.id),tag('time',Replay.stamp(r.start).slice(3)),tag('b',r.name),
        tag('span',r.text),tag('small',r.voiced?'已配音':'静音'));
      button.onclick=()=>jump(i);$('lines').append(button);
    });
    jump(0);
  } catch(e) {
    problem(e.message);draw(null);
    $('summary').textContent='请检查台本';$('active').textContent='等待台词';$('status').textContent='';
    $('pos').value=$('total').value='00:00';$('scrub').value=0;
  }
  for(const id of ['play','next','back','scrub','srt','save','voice','portrait']) $(id).disabled=!timeline;
}
$('script').oninput=()=>{clearSound();refresh();};
$('fps').onchange=$('cps').onchange=refresh;
$('scrub').oninput=e=>{pause();show(+e.target.value);};
$('play').onclick=start;
$('back').onclick=()=>jump(rowIndex<0&&position>1?timeline.lines.length-1:rowIndex-1);
$('next').onclick=()=>jump(rowIndex+1);
function reset() {clearSound();stage=original;portraits.clear();refresh();}
$('clear').onclick=reset;
$('example').onclick=()=>{
  if($('script').value!==example && !confirm('将替换当前台本并移除导入素材。继续吗？')) return;
  $('script').value=example;reset();
};
$('scene').onclick=()=>{target=null;$('pictures').accept='image/jpeg,image/png';$('pictures').click();};
$('portrait').onclick=()=>{target=$('who').value;$('pictures').accept='image/png';$('pictures').click();};
$('pictures').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  const actor=target, stamp=revision;
  try {
    if(file.size>25*1024*1024 || !['image/png','image/jpeg'].includes(file.type) ||
       (actor && file.type!=='image/png')) throw Error('请使用不大于 25 MiB 的背景 JPG/PNG 或透明 PNG 立绘。');
    const img=await createImageBitmap(file);
    try {
      if(stamp!==revision)return;
      if(actor && !portraits.has(actor) && portraits.size>=12)throw Error('单工程最多 12 张立绘。');
      if(actor) portraits.set(actor,Stage.fit(img,true));else stage=Stage.fit(img,false);
      refresh();
      if(actor) { $('who').value=actor;jump(timeline.lines.findIndex(x=>x.name===actor)); }
    }finally{img.close();}
  }catch(err){problem(err.message);}
};
$('voice').onclick=()=>$('voices').click();
$('voices').onchange=async e=>{
  const files=Array.from(e.target.files), stamp=revision;
  e.target.value='';if(!files.length)return;
  try {
    const batch=new Map();
    if(files.reduce((n,f)=>n+f.size,0)>200*1024*1024) throw Error('请分章导入，每章配音不超过 200 MiB。');
    for(const file of files) {
      const id=file.name.slice(0,3);
      if(!/^\d{3}\.wav$/i.test(file.name)||!timeline?.lines[Number(id)-1]||batch.has(id))
        throw Error('文件名需要唯一且对应有效台词，例如 001.wav。请检查 '+file.name);
      const raw=await file.arrayBuffer();
      const seconds=Replay.wavSeconds(raw);
      if(seconds>120)throw Error(id+' 超过 120 秒，请拆句。');
      batch.set(id,{raw,seconds,file});
    }
    if(stamp!==revision)return;
    const merged=new Map([...audio,...batch]);
    if([...merged.values()].reduce((sum,w)=>sum+w.raw.byteLength,0)>200*1024*1024)
      throw Error('本章配音总量超过 200 MiB，请分章导入。');
    for(const [id,wav] of batch) {
      if(audio.has(id)) URL.revokeObjectURL(audio.get(id).url);
      audio.set(id,{...wav,url:URL.createObjectURL(wav.file)});
    }
    refresh();
  }catch(err){problem(err.message);}
};
function download(name,blob) {
  const a=tag('a','');a.href=URL.createObjectURL(blob);a.download=name;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
const png=c=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b.arrayBuffer()):reject(Error('无法导出图片')),'image/png'));
$('srt').onclick=()=>download('Replay.srt',new Blob(['\uFEFF',Replay.subtitles(timeline)]));
$('txt').onclick=()=>download('script.txt',new Blob(['\uFEFF',$('script').value]));
$('save').onclick=async()=>{
  pause();problem('');
  const button=$('save'), label=button.textContent, stamp=revision;
  button.disabled=true;button.textContent='打包中…';
  try {
    const actors=new Map(), files=new Map();
    files.set('art/stage.png',await png(stage));files.set('art/panel.png',await png(panel));
    for (const [name,c] of portraits) {
      const id='actor'+actors.size;actors.set(name,id);files.set('art/'+id+'.png',await png(c));
    }
    if(stamp!==revision)throw Error('内容已更改，请重新导出。');
    for(const [id,w] of audio)files.set('audio/'+id+'.wav',w.raw);
    files.set('Replay.rgpj',JSON.stringify(Replay.project(timeline,actors),null,2));
    files.set('Replay.srt','\uFEFF'+Replay.subtitles(timeline));
    files.set('script.txt','\uFEFF'+$('script').value);
    files.set('timing.tsv','\uFEFFid\tstart\tend\tseconds\tvoice\n'+timeline.lines.map(r=>
      [r.id,Replay.stamp(r.start),Replay.stamp(r.end),r.lock,r.voiced?'wav':'silent'].join('\t')).join('\n'));
    download('Replay-project.zip',Replay.zip(files));
    $('status').textContent='已生成工程 · 解压后打开 Replay.rgpj';
  } catch(err){problem(err.message);}finally{button.disabled=!timeline;button.textContent=label;}
};
refresh();
