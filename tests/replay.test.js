'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const kit=require('../replay.js');

test('UTF-8 BOM, blank lines and multiple separators', ()=>{
  const rows=kit.parse('\uFEFF旁白｜潮水退了。\r\n\n甲: 还有多久？\n乙\t看表。\n甲|好。');
  assert.deepEqual(rows.map(r=>r.id),['001','002','003','004']);
  assert.equal(rows[1].text,'还有多久？');
});

test('reject broken input without echoing unsafe engine instructions', ()=>{
  for(const line of ['','缺了分隔','a|','甲.左|话','甲|{NA;*4}','甲|<set>','甲|[meta]','甲|#行','甲|'+'字'.repeat(61)])
    assert.throws(()=>kit.parse(line));
  assert.throws(()=>kit.plan('甲|你好',25));
  assert.throws(()=>kit.plan('甲|你好',30,Infinity));
});

test('24 and 30 fps agree with cumulative engine frame rounding', ()=>{
  for(const fps of [24,30]){
    const t=kit.plan('甲|看灯。\n乙|看见了。',fps,5,new Map([['001',{seconds:2.415}]]));
    const frames=9+10+Math.ceil(t.lines[0].lock*fps);
    assert.equal(t.lines[0].start,14/fps);
    assert.equal(t.lines[1].start,(frames+5)/fps);
    assert.equal(t.frames,frames+10+Math.ceil(1.2*fps)+12);
    assert.equal(t.lines[1].voiced,false);
  }
});

test('SRT handles hour rollover and Chinese text', ()=>{
  assert.equal(kit.stamp(3599.9999),'01:00:00,000');
  assert.match(kit.subtitles(kit.plan('甲｜等船。')),/00:00:00,467 --> 00:00:01,667\n甲｜等船。/);
});

test('PCM duration checks size, bit depth and sample counts', ()=>{
  const buf=new ArrayBuffer(44+16000),v=new DataView(buf);
  const word=(n,k)=>v.setUint16(n,k,true),dword=(n,k)=>v.setUint32(n,k,true);
  const label=(n,k)=>new Uint8Array(buf,n,4).set(Buffer.from(k));
  label(0,'RIFF'); dword(4,buf.byteLength-8);label(8,'WAVE');label(12,'fmt ');dword(16,16);
  word(20,1);word(22,1);dword(24,8000);dword(28,16000);word(32,2);word(34,16);
  label(36,'data');dword(40,16000);
  assert.equal(kit.wavSeconds(buf),1);
  assert.throws(()=>kit.wavSeconds(buf.slice(0,100)));
  word(34,32);
  assert.throws(()=>kit.wavSeconds(buf));
});

test('project includes relative media names and handles missing audio', ()=>{
  const t=kit.plan('甲｜你好\n乙｜晚上好',30,5,new Map([['001',{seconds:2}]]));
  const p=kit.project(t,new Map([['甲','actor0']]));
  assert.equal(p.mediadef.actor0.filepath,'@/art/actor0.png');
  assert.equal(p.logfile.Replay[2].sound_set['*'].sound,"'@/audio/001.wav'");
  assert.equal(p.logfile.Replay[3].sound_set['*'].sound,'NA');
});

test('archive has ZIP headers and rejects parent paths', async()=>{
  const bytes=Buffer.from(await kit.zip(new Map([['demo.txt','你好']])).arrayBuffer());
  assert.equal(bytes.readUInt32LE(0),0x04034b50);
  assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);
  assert.throws(()=>kit.zip(new Map([['../outside','x']])));
});
