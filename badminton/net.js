// ห้องแข่งออนไลน์ 2 คน: จับคู่ผ่าน Apps Script แล้วเครื่องผู้เล่นคุยกันตรงด้วย WebRTC
const API = 'https://script.google.com/macros/s/AKfycbz6bNqAn3mtXKOQTdm1J7D23Xg71eYgSIxGE4JJV0fDSiC-uAOm3G1Yx0_RNduEBeRr/exec';
const ICE = {iceServers: [{urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302']}]};
const wait = ms => new Promise(r => setTimeout(r, ms)), uid = () => Math.random().toString(36).slice(2, 12), fail = t => Object.assign(Error(t), {thai: t});
async function call(fn, o) { const r = await fetch(API, {method: 'POST', credentials: 'omit', body: JSON.stringify({fn, ...o})}); return r.json(); }
const ERR = {none: 'ไม่พบห้องนี้ โปรดตรวจรหัสกับเพื่อน', full: 'ห้องนี้มีผู้เล่นครบ 2 คนแล้ว', used: 'รหัสห้องนี้มีผู้ใช้อยู่ โปรดกดสร้างห้องใหม่อีกครั้ง'};
const ask = async (fn, o) => { const r = await call(fn, o); if (!r.ok) throw fail(ERR[r.err] || 'เข้าห้องไม่สำเร็จ โปรดลองอีกครั้ง'); return r; };
// รอเก็บเส้นทางเครือข่ายให้ครบ แล้วส่งครั้งเดียว
const gathered = pc => Promise.race([new Promise(r => { if (pc.iceGatheringState === 'complete') return r(); pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && r()); }), wait(2500)]);

async function join(code, host) {
  const key = uid(), me = {peer: key, kind: 'user', sameTab: true, presence: {}}; let other = null, link = null, hear = null, lost = null, closed = false;
  const tell = () => hear?.({peers: other ? [me, other] : [me]});
  const drop = l => { if (link !== l || !l) return; clearInterval(l.beat); link = null; try { l.pc.close(); } catch {} const had = other; other = null; if (closed) return; if (had) tell(); if (host) listen(); else if (had) lost?.(); };
  function open(l) {
    const ch = l.ch; let last = Date.now(); link = l; other = {peer: uid(), kind: 'user', sameTab: false, presence: {}};
    const send = o => { if (ch.readyState === 'open') ch.send(JSON.stringify(o)); }; l.send = send;
    ch.onmessage = e => { last = Date.now(); if (link !== l || e.data.length > 8000) return; let o; try { o = JSON.parse(e.data); } catch { return; } if (o && typeof o === 'object' && o.p && typeof o.p === 'object') { Object.assign(other.presence, o.p); tell(); } };
    ch.onclose = () => drop(l); l.pc.onconnectionstatechange = () => { if (/failed|closed/.test(l.pc.connectionState)) drop(l); };
    l.beat = setInterval(() => { send({}); if (Date.now() - last > 12000) drop(l); }, 1000); send({p: me.presence}); tell();
  }
  const ready = ch => new Promise((ok, no) => { if (ch.readyState === 'open') return ok(); ch.onopen = ok; setTimeout(() => no(fail('ต่อกับเครื่องเพื่อนไม่ได้ โปรดลองใช้ Wi-Fi เดียวกัน หรือสลับเครือข่าย')), 20000); });
  // เจ้าของห้องคอยรับผู้เล่นคนที่ 2
  let listening = false;
  async function listen() {
    if (listening) return; listening = true; const t0 = Date.now(); let bad = 0;
    while (!closed && !link) {
      if (Date.now() - t0 > 900000) { lost?.(); break; }
      await wait(2000); if (closed) break; let r; try { r = await call('poll', {code, key}); bad = 0; } catch { if (++bad > 8) { lost?.(); break; } continue; }
      if (!r.ok) { lost?.(); break; } if (!r.offer) continue;
      const pc = new RTCPeerConnection(ICE);
      try { const got = new Promise(ok => { pc.ondatachannel = e => ok(e.channel); }); await pc.setRemoteDescription({type: 'offer', sdp: r.offer}); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); await ask('answer', {code, key, sdp: pc.localDescription.sdp});
        const ch = await Promise.race([got, wait(20000).then(() => { throw Error('timeout'); })]); await ready(ch); if (closed) { pc.close(); break; } open({pc, ch}); }
      catch (e) { console.warn(e); pc.close(); }
    }
    listening = false;
  }
  if (host) { await ask('host', {code, key}); listen(); }
  else {
    const pc = new RTCPeerConnection(ICE), ch = pc.createDataChannel('g');
    try { await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); await ask('offer', {code, key, sdp: pc.localDescription.sdp}); let a = ''; const t0 = Date.now();
      while (!a) { if (Date.now() - t0 > 30000) throw fail('เจ้าของห้องไม่ตอบรับ โปรดให้เพื่อนเปิดหน้าห้องค้างไว้'); await wait(1200); a = (await ask('result', {code, key})).answer; }
      await pc.setRemoteDescription({type: 'answer', sdp: a}); await ready(ch); open({pc, ch}); } catch (e) { pc.close(); call('cancel', {code, key}).catch(() => {}); throw e; }
  }
  return {
    async presence(o) { Object.assign(me.presence, o); link?.send({p: o}); },
    onPeers(f, e) { hear = f; lost = e; setTimeout(tell); },
    async leave() { closed = true; const l = link; link = null; if (l) { clearInterval(l.beat); setTimeout(() => l.pc.close(), 300); } if (host) call('close', {code, key}).catch(() => {}); }
  };
}
export const room = {own: true, join};
