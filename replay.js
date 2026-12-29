// Portable timing, text parsing, WAV inspection and RplGen project output.
'use strict';
const Replay = (() => {
  const GAP = 10, INTRO = 9, OUTRO = 12;
  const requireOK = (ok, message) => { if (!ok) throw Error(message); };
  const pad = n => String(n).padStart(3, '0');

  function parse(source) {
    const lines = [];
    source.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, i) => {
      if (!raw.trim()) return;
      const where = '第 ' + (i + 1) + ' 行';
      const m = raw.trim().match(/^([^|｜:：\t]+)[|｜:：\t](.*)$/u);
      requireOK(m, where + ' 应为「角色｜台词」');
      const name = m[1].trim(), text = m[2].trim();
      requireOK(/^[\u3400-\u9fffA-Za-z_][\u3400-\u9fffA-Za-z_0-9]{0,11}$/.test(name),
        where + ' 的姓名请用 1–12 个汉字、字母、下划线或非开头数字');
      requireOK(text && !/[\x00-\x1f#^{}[\]<>\\]/.test(text), where + ' 台词为空或包含引擎保留符号');
      requireOK(Array.from(text).length <= 60, where + ' 太长，请在自然停顿处拆成两句（每句最多 60 字）');
      lines.push({id: pad(lines.length + 1), name, text});
    });
    requireOK(lines.length > 0 && lines.length <= 999, '每个工程请填入 1–999 句台词');
    return lines;
  }

  function wavSeconds(buffer) {
    const dv = new DataView(buffer);
    const u32 = p => dv.getUint32(p, true), u16 = p => dv.getUint16(p, true);
    const tag = p => String.fromCharCode(...new Uint8Array(buffer, p, 4));
    requireOK(buffer.byteLength >= 44 && tag(0) === 'RIFF' && tag(8) === 'WAVE', '需要标准 RIFF WAV');
    const limit = 8 + u32(4);
    requireOK(limit <= buffer.byteLength, 'WAV 不完整');
    let rate, align, size;
    for (let p = 12; p + 8 <= limit;) {
      const length = u32(p + 4), start = p + 8;
      requireOK(start + length <= limit, 'WAV 数据块被截断');
      if (tag(p) === 'fmt ') {
        requireOK(!rate && length >= 16 && u16(start) === 1 && u16(start + 14) === 16, '请导出 16 位 PCM WAV');
        const channels = u16(start + 2);
        rate = u32(start + 4);
        align = u16(start + 12);
        requireOK([1, 2].includes(channels) && align === 2 * channels && rate >= 8000 &&
          rate <= 96000 && u32(start + 8) === rate * align, '请检查声道、采样率和字节率');
      }
      if (tag(p) === 'data') {
        requireOK(size === undefined, '不支持多个 data 块');
        size = length;
      }
      p = start + length + (length % 2);
    }
    requireOK(rate && size > 0 && size % align === 0, '缺少有效的 PCM 数据');
    return size / rate / align;
  }

  function plan(source, fps = 30, cps = 5, audio = new Map()) {
    requireOK([24, 30].includes(fps) && Number.isFinite(cps) && cps >= 2 && cps <= 9, '检查帧率及阅读速度');
    let frame = INTRO;
    const lines = parse(source).map(line => {
      const track = audio.get(line.id);
      const reading = Array.from(line.text).length / cps;
      const minimum = Math.max(1.2, reading, track ? track.seconds : 0);
      requireOK(Number.isFinite(minimum) && minimum <= 120, line.id + ' 语音过长，请分句');
      const lock = Math.ceil(minimum * 10000) / 10000;
      const start = (frame + GAP / 2) / fps;
      const row = {...line, frame, start, lock, end: start + lock, voiced: Boolean(track)};
      frame += GAP + Math.ceil(lock * fps);
      return row;
    });
    return {lines, fps, frames: frame + OUTRO, duration: (frame + OUTRO) / fps};
  }

  function stamp(t) {
    const ms = Math.round(t * 1000);
    return [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
      .map(n => String(n).padStart(2, '0')).join(':') + ',' + pad(ms % 1000);
  }

  function subtitles(timeline) {
    return timeline.lines.map((row, i) =>
      [i + 1, stamp(row.start) + ' --> ' + stamp(row.end), row.name + '｜' + row.text, ''].join('\n')
    ).join('\n');
  }

  function project(timeline, actors = new Map()) {
    const config = {Name:'Replay', Cover:'./assets/cover.jpg', Width:1920, Height:1080,
      frame_rate:timeline.fps, Zorder:['BG2','BG1','Am3','Am2','Am1','AmS','Bb','BbS']};
    const font = (size, color, limit) => ({type:'Text',fontfile:'./assets/SourceHanSansCN-Regular.otf',
      fontsize:size,color,line_limit:limit});
    const mediadef = {
      stage: {type:'Background',filepath:'@/art/stage.png',pos:[0,0],scale:1},
      words: font(50,[247,248,242,255],30), speaker:font(43,[251,203,125,255],12),
      box: {type:'Bubble',filepath:'@/art/panel.png',Main_Text:'$words',Header_Text:'$speaker',
        pos:[0,0],ht_pos:[150,784],ht_target:'Name',mt_pos:[150,853],line_distance:1.35,line_num_est:2}
    };
    const chartab = {}, log = {};
    const put = row => { log[Object.keys(log).length] = row; };
    const background = (object, duration) => put({type:'background',
      bg_method:{method:'cross',method_dur:duration},object});
    put({type:'set',target:'asterisk_pause',value_type:'digit',value:GAP});
    background('stage', INTRO);
    for (const row of timeline.lines) {
      const portrait = actors.get(row.name);
      if (portrait) mediadef[portrait] = {type:'Animation',filepath:'@/art/' + portrait + '.png',
        pos:[0,0],scale:1};
      chartab[row.name + '.default'] = {Name:row.name,Subtype:'default',Animation:portrait || 'NA',
        Bubble:'box',Voice:'NA',SpeechRate:0,PitchRate:0};
      const sound = row.voiced ? "'@/audio/" + row.id + ".wav'" : 'NA';
      put({type:'dialog',charactor_set:{'0':{name:row.name,subtype:'default',alpha:null}},
        ab_method:{method:'black',method_dur:4},content:row.text,tx_method:{method:'all',method_dur:0},
        sound_set:{'*':{sound,time:row.lock}}});
    }
    background('black', OUTRO);
    return {config,mediadef,chartab,logfile:{Replay:log}};
  }

  // Uncompressed ZIP32 with UTF-8 file names. All paths are assigned by the exporter.
  function zip(files) {
    const enc = new TextEncoder(), head = [], central = [];
    const table = Array.from({length:256}, (_, x) => {
      for (let i=0; i<8; i++) x = (x >>> 1) ^ (x & 1 ? 0xedb88320 : 0);
      return x;
    });
    let offset=0, length=0;
    const header = (size, fields) => {
      const data = new DataView(new ArrayBuffer(size));
      fields.forEach(([at, value, bits = 16]) => data['setUint'+bits](at, value, true));
      return new Uint8Array(data.buffer);
    };
    for (const [path, source] of files) {
      requireOK(/^[a-zA-Z0-9_./-]+$/.test(path) && !path.startsWith('/') && !path.includes('..'), '无效导出路径');
      const name = enc.encode(path), bytes = typeof source === 'string' ? enc.encode(source) : new Uint8Array(source);
      requireOK(offset + bytes.length < 512 * 1024 * 1024, '素材超过 512 MiB，请拆成多个工程');
      let crc = -1;
      for (const val of bytes) crc = (crc >>> 8) ^ table[(crc ^ val) & 255];
      const common = [[4,20],[6,0x800],[12,33],[14,~crc,32],[18,bytes.length,32],[22,bytes.length,32],[26,name.length]];
      head.push(header(30,[[0,0x04034b50,32],...common]),name,bytes);
      central.push(header(46,[[0,0x02014b50,32],[4,20],...common.map(([p,x,b])=>[p+2,x,b]),[42,offset,32]]),name);
      offset += 30 + name.length + bytes.length;
      length += 46 + name.length;
    }
    return new Blob([...head,...central,header(22,[[0,0x06054b50,32],[8,files.size],[10,files.size],
      [12,length,32],[16,offset,32]])],{type:'application/zip'});
  }
  return {parse, plan, stamp, subtitles, wavSeconds, project, zip};
})();
if (typeof module !== 'undefined') module.exports = Replay;
