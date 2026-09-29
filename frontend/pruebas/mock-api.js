// API SIMULADA solo para pruebas locales (NO va en la imagen Docker).
// Guarda los datos en memoria: se pierden al cerrar. Uso: node pruebas/mock-api.js
const http = require("http"), fs = require("fs"), path = require("path");
const PUERTO = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, "..", "public");
let db = [
  { id: 1, nombre: 'Monitor Dell 24"', categoria: "Electrónica", precio: 189.9, stock: 12, creado_en: new Date().toISOString() },
];
const json = (r, code, obj) => { r.writeHead(code, { "Content-Type": "application/json" }); r.end(JSON.stringify(obj)); };
const tipos = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript" };

http.createServer((req, res) => {
  console.log(req.method, req.url);
  if (req.url === "/api/health") return json(res, 200, { status: "ok" });
  if (req.url === "/api/productos" && req.method === "GET") return json(res, 200, db);
  if (req.url === "/api/productos" && req.method === "POST") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      try {
        const p = JSON.parse(body);
        const nuevo = { id: db.length + 1, ...p, creado_en: new Date().toISOString() };
        db.push(nuevo);
        json(res, 201, nuevo);
      } catch { json(res, 400, { error: "JSON inválido" }); }
    });
    return;
  }
  // Sirve también el frontend para probar sin Docker
  const archivo = path.join(PUBLIC, req.url === "/" ? "index.html" : req.url.split("?")[0]);
  fs.readFile(archivo, (e, d) => {
    if (e) return json(res, 404, { error: "No encontrado" });
    res.writeHead(200, { "Content-Type": tipos[path.extname(archivo)] || "application/octet-stream" });
    res.end(d);
  });
}).listen(PUERTO, () => console.log(`API simulada + frontend en http://localhost:${PUERTO}`));
