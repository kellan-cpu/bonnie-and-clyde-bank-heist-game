'use strict';
/* Fetch the 3D library, then the game's own scripts in order. */
(() => {
  const SRI = 'sha384-RRHfJ6w1mTlKUBMYT/hvnRiOzEB/vyRV3DrQOseb6oYfvaZSfdd0byS4bHps0k2R';
  const LIBS = [
    ['https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js', { integrity: SRI, crossOrigin: 'anonymous' }],
    ['https://unpkg.com/three@0.149.0/build/three.min.js', { integrity: SRI, crossOrigin: 'anonymous' }],
    ['js/three.min.js', {}] /* a copy beside the page, for playing offline */
  ];
  const FILES = ['util', 'paint', 'sky', 'lake', 'film', 'ridge', 'city', 'streets', 'plants', 'motes', 'models', 'world', 'places', 'day', 'drive', 'audio', 'ui', 'cast', 'town', 'bank', 'chase', 'roam', 'album', 'main'];
  const add = (src, o = {}) => new Promise((ok, no) => {
    const s = document.createElement('script'); Object.assign(s, o); s.async = false; s.src = src;
    s.onload = ok; s.onerror = () => { s.remove(); no(new Error('Could not load ' + src)); };
    document.head.append(s);
  });
  const library = async () => {
    for (const [src, o] of LIBS) { try { await add(src, o); if (window.THREE) return; } catch (e) { /* try the next place */ } }
    throw new Error('no library');
  };
  const stop = t => { document.getElementById('load-t').textContent = t; document.getElementById('load-bar').hidden = true; };
  library().then(() => Promise.all(FILES.map(f => add(`js/${f}.js`)))).catch(() => stop('The game files did not all load. Check the connection and reload the page.'));
})();
