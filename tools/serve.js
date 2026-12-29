/** Serves dist/ for a look: node tools/serve.js [port] */
const fs = require('fs');
const http = require('http');
const path = require('path');
const dist = path.join(__dirname, '..', 'dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.xml': 'application/xml', '.txt': 'text/plain' };
module.exports = port => new Promise(done => {
  const server = http.createServer((req, res) => {
    let file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(dist)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    const found = fs.existsSync(file);
    res.writeHead(found ? 200 : 404, { 'content-type': TYPES[path.extname(found ? file : '.html')] || 'application/octet-stream' });
    fs.createReadStream(found ? file : path.join(dist, '404.html')).pipe(res);
  }).listen(port, () => done(server));
});
if (require.main === module) module.exports(Number(process.argv[2] || 8000)).then(s => console.log(`http://localhost:${s.address().port}/`));
