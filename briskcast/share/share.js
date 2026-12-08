/* No analytics, cookies or automatic media/network requests. */
(function (root) {
  'use strict';
  function web(value) {
    if (!value || value.length > 4096) return null;
    try { const u = new URL(value); return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password ? u.href : null; }
    catch (_) { return null; }
  }
  function parse(value) {
    let u; try { u = new URL(value); } catch (_) { return null; }
    if (u.search && u.hash) return null;
    const q = u.hash ? new URLSearchParams(u.hash.slice(1)) : u.searchParams;
    if (u.href.length > 16384 || q.get('v') !== '1' || !['show', 'episode', 'clip'].includes(q.get('kind'))) return null;
    const seen = new Set();
    for (const [k,v] of q) { if (seen.has(k) || v.length > 4096) return null; seen.add(k); }
    for (const key of ['feed','audio','web','apple']) if(q.has(key) && !web(q.get(key))) return null;
    const kind = q.get('kind'), feed = web(q.get('feed')), audio = web(q.get('audio'));
    if (kind === 'show' ? !feed : !q.get('id') || (!feed && !(audio && q.get('title')))) return null;
    if (['start','end'].some(key => q.has(key) && !q.get(key).trim())) return null;
    const start = q.has('start') ? Number(q.get('start')) : null, end = q.has('end') ? Number(q.get('end')) : null;
    if ([start,end].some(x => x !== null && (!Number.isFinite(x) || x < 0 || x >= 2147483647))) return null;
    if (kind === 'clip' ? start === null || end === null || end <= start : start !== null || end !== null) return null;
    const custom = new URL('briskcast://' + kind); custom.hash = q.toString().replace(/\+/g, '%20');
    let source = null;
    for (const raw of [q.get('web'), q.get('apple')]) {
      const safe = web(raw); if (!safe) continue;
      const candidate = new URL(safe);
      if (candidate.hostname === 'podcasts.apple.com') {
        if (/\/id\d+(?:\/|$)/.test(candidate.pathname) && (kind === 'show' || /^\d+$/.test(candidate.searchParams.get('i') || ''))) { source = safe; break; }
      } else if (raw === q.get('web')) { source = safe; break; }
    }
    return { kind, title:q.get('title') || '', show:q.get('show') || '', audio, source, start, end, custom:custom.href };
  }
  const api = { parse, web };
  if (typeof module !== 'undefined') module.exports = api;
  if (!root.document) return;
  const d = root.document, content = parse(root.location.href);
  let lang = root.navigator.language.startsWith('cs') ? 'cs' : 'en';
  const banner = d.querySelector('meta[name="apple-itunes-app"]');
  if (banner && content) banner.content = 'app-id=6830345674, app-argument=' + root.location.href;
  const words = {
    cs:{show:'Sdílený pořad',episode:'Sdílená epizoda',clip:'Sdílený úsek',open:'Otevřít v BriskCastu',source:'Otevřít konkrétní obsah u vydavatele',install:'Získat BriskCast',note:'BriskCast je zatím v testování. Instalace vyžaduje pozvánku do TestFlight; veřejné stažení bude dostupné po vydání.',status:'Máte-li BriskCast nainstalovaný, otevřete obsah tlačítkem níže.',invalid:'Tento odkaz není úplný nebo platný. Požádejte o nové sdílení.',audio:'Poslechnout zde',support:'Podpora a soukromí',empty:'Obsah v BriskCastu'},
    en:{show:'Shared podcast',episode:'Shared episode',clip:'Shared clip',open:'Open in BriskCast',source:'Open this content on the publisher’s site',install:'Get BriskCast',note:'BriskCast is currently in testing. Installation requires a TestFlight invitation; public download will be available after release.',status:'If BriskCast is installed, open this content using the button below.',invalid:'This link is incomplete or invalid. Ask for a new share link.',audio:'Listen here',support:'Support and privacy',empty:'Content in BriskCast'}
  };
  function text(id,value) { d.getElementById(id).textContent = value; }
  function render() {
    const w=words[lang]; d.documentElement.lang=lang;
    text('title',content && content.title || w.empty); text('status',content ? w.status : w.invalid);
    text('install',w.install); text('installNote',w.note); text('language',lang==='cs'?'English':'Česky'); text('support',w.support);
    if (!content) return;
    text('kind',w[content.kind]); text('show',content.show); text('open',w.open);
    const open=d.getElementById('open'); open.href=content.custom; open.hidden=false;
    if(content.source){const source=d.getElementById('source');source.href=content.source;source.hidden=false;text('source',w.source);}
    if(content.start!==null){text('range',format(content.start)+'–'+format(content.end));d.getElementById('range').hidden=false;}
    if(content.audio){d.getElementById('listen').hidden=false;text('listenLabel',w.audio);}
  }
  function format(seconds){const s=Math.floor(seconds);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
  const audio=d.getElementById('audio');
  if(content && content.audio){
    // The browser loads media only after an explicit user interaction.
    d.getElementById('listenLabel').addEventListener('click',()=>{
      if(!audio.src) audio.src=content.audio;
      audio.play().catch(()=>{ text('status',lang==='cs'?'Zvuk se nepodařilo spustit. Zkuste odkaz u vydavatele nebo BriskCast.':'Audio could not be played. Try the publisher link or BriskCast.'); });
    });
    audio.addEventListener('loadedmetadata',()=>{if(content.start!==null) audio.currentTime=content.start;});
    audio.addEventListener('play',()=>{if(content.start!==null && (audio.currentTime<content.start || audio.currentTime>=content.end)) audio.currentTime=content.start;});
    audio.addEventListener('timeupdate',()=>{if(content.end!==null && audio.currentTime>=content.end){audio.pause();audio.currentTime=content.end;}});
  }
  d.getElementById('language').addEventListener('click',()=>{lang=lang==='cs'?'en':'cs';render();}); render();
})(typeof window==='undefined'?globalThis:window);
