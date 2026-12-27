// Build a portable, fictional-data-only preview by inlining Vite's JS and CSS.
// Opening via file:// selects HashRouter and the local demo automatically.
import {readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const dist = resolve('dist');
let html = await readFile(resolve(dist,'index.html'),'utf8');
const script = html.match(/<script type="module"[^>]+src="([^"]+)"[^>]*><\/script>/);
const style = html.match(/<link rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/);
if (!script || !style) throw Error('Unexpected Vite build output');
const js = await readFile(resolve(dist, script[1].replace(/^\//,'')),'utf8');
const css = await readFile(resolve(dist, style[1].replace(/^\//,'')),'utf8');
html = html.replace(script[0], () => '<script type="module">'+js.replace(/<\/script/gi,'<\\/script')+'</script>');
html = html.replace(style[0], () => '<style>'+css.replace(/<\/style/gi,'<\\/style')+'</style>');
await writeFile(resolve(dist,'voya-demo.html'),html);
console.log('Portable preview: dist/voya-demo.html');
