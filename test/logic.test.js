// Retirado en la 4.0: los tests del motor 3.0 ya no aplican.
// Tests vigentes: test/engine.test.js, test/art.test.js, test/audio.test.js.
const fs = require('fs');
const path = require('path');
['engine.test.js', 'art.test.js', 'audio.test.js'].forEach(f => {
  if (!fs.existsSync(path.join(__dirname, f))) throw new Error('falta ' + f);
});
console.log('logic.test.js retirado (3.0) — tests vigentes en engine/art/audio');
