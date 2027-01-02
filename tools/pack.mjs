// Puts the game into ./dist for Cloudflare (wrangler runs this by itself, see wrangler.jsonc).
// Right after an update, Cloudflare can answer one file from the new version and the next from the old one. So every version
// keeps its files in a folder named after their content: a page finds all files of its own version, or none and tries again.
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
const at = p => fileURLToPath(new URL('../' + p, import.meta.url)), files = async d => (await readdir(at(d), { recursive: true, withFileTypes: true })).filter(f => f.isFile()).map(f => `${f.parentPath}/${f.name}`.slice(at('public').length + 1)).sort();
const hash = async L => { const h = createHash('sha256'); for (const f of L) h.update(f + '\0').update(await readFile(at('public/' + f))); return h.digest('hex').slice(0, 12); };
const js = await files('public/js'), lib = await files('public/vendor'), sfx = await files('public/sfx'), A = `sfx/${await hash(sfx)}`, T = `voice/${await hash(await files('public/voice'))}`, V = `v/${await hash([...js, 'style.css', 'facets.svg'])}`, L = `lib/${await hash(lib)}`;
let page = await readFile(at('public/index.html'), 'utf8'); const put = (a, b) => { if (page.split(a).length !== 2) throw new Error(`index.html should contain ${a} exactly once`); page = page.replace(a, () => b); };
put('href="style.css"', `href="/${V}/style.css"`); put('"./vendor/three.module.min.js"', `"/${L}/three.module.min.js"`); put('name="sfx" content="sfx/"', `name="sfx" content="/${A}/"`); put('name="voice" content="voice/"', `name="voice" content="/${T}/"`); put('src="js/main.js"', `src="/${V}/js/main.js"`);
put('</head>', [...lib.filter(f => f.endsWith('.js')).map(f => `/${L}/${f.slice(7)}`), ...js.map(f => `/${V}/${f}`)].map(f => `<link rel="modulepreload" href="${f}">`).join('\n') + '\n</head>'); // all files at once instead of one after another
await rm(at('dist'), { recursive: true, force: true }); await mkdir(at('dist/' + V), { recursive: true });
await cp(at('public/js'), at(`dist/${V}/js`), { recursive: true }); for (const f of ['style.css', 'facets.svg']) await cp(at('public/' + f), at(`dist/${V}/${f}`)); await cp(at('public/vendor'), at('dist/' + L), { recursive: true }); await cp(at('public/sfx'), at('dist/' + A), { recursive: true }); await cp(at('public/voice'), at('dist/' + T), { recursive: true }); await cp(at('public/net.json'), at('dist/net.json'));
// Named folders only: these headers also go on "not found" answers, and a browser must never keep one of those for a file of the next version
await writeFile(at('dist/_headers'), [V, L, A, T].map(d => `/${d}/*\n  Cache-Control: public, max-age=31536000, immutable\n`).join('')); await writeFile(at('dist/index.html'), page);
console.log(`dist: ${V} (${js.length + 1} files), ${L}, ${A}, ${T}`);
