const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');const path=require('node:path');
const css=fs.readFileSync(path.join(__dirname,'..','src/index.css'),'utf8');
test('papel #FFFCF5 sem bege/creme',()=>{assert.match(css,/#FFFCF5/);assert.doesNotMatch(css,/#FFF8EC|#FBE5BF/i)});
