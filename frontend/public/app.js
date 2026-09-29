// Frontend del laboratorio. Todas las llamadas van a rutas relativas /api/...
// Nginx (en este mismo contenedor) las reenvía al backend privado usando la
// variable de entorno BACKEND_URL. Así el navegador nunca necesita acceso
// directo a la subred privada y no hay URLs fijas en el código.
const API = "/api";

const $ = (sel) => document.querySelector(sel);
const form = $("#form-producto");
const tbody = $("#tabla-body");
const btnGuardar = $("#btn-guardar");
const formError = $("#form-error");
let productos = [];
let ultimoId = null;

// ---------- Utilidades ----------
function toast(msg, tipo = "ok") {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "toast" + (tipo === "error" ? " error" : "");
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.hidden = true), 3500);
}

function escapar(texto) {
  const d = document.createElement("div");
  d.textContent = texto ?? "";
  return d.innerHTML;
}

const moneda = new Intl.NumberFormat("es-PA", { style: "currency", currency: "USD" });

function fecha(valor) {
  if (!valor) return "—";
  const d = new Date(valor);
  return isNaN(d) ? escapar(valor) : d.toLocaleString("es-PA", { dateStyle: "short", timeStyle: "short" });
}

async function pedir(ruta, opciones = {}) {
  const resp = await fetch(API + ruta, {
    headers: { "Content-Type": "application/json" },
    ...opciones,
  });
  let cuerpo = null;
  try { cuerpo = await resp.json(); } catch { /* respuesta sin JSON */ }
  if (!resp.ok) {
    const msg = (cuerpo && (cuerpo.error || cuerpo.message)) || `Error HTTP ${resp.status}`;
    throw new Error(msg);
  }
  return cuerpo;
}

// ---------- Estado de la API ----------
async function verificarApi() {
  const el = $("#api-status");
  try {
    await pedir("/health");
    el.className = "status status--ok";
    el.querySelector(".label").textContent = "API conectada";
  } catch {
    el.className = "status status--error";
    el.querySelector(".label").textContent = "API no disponible";
  }
}

// ---------- SELECT: listar ----------
async function cargarProductos() {
  try {
    const data = await pedir("/productos");
    // Acepta tanto un arreglo directo como { data: [...] }
    productos = Array.isArray(data) ? data : (data?.data ?? []);
    render();
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty">No se pudo cargar la lista: ${escapar(e.message)}</td></tr>`;
    $("#contador").textContent = "";
  }
}

function render() {
  const q = $("#buscar").value.trim().toLowerCase();
  const lista = productos.filter((p) =>
    !q || [p.nombre, p.categoria, String(p.id)].some((v) => String(v ?? "").toLowerCase().includes(q))
  );

  if (lista.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty">${productos.length ? "Sin coincidencias." : "Aún no hay productos. Registra el primero."}</td></tr>`;
  } else {
    tbody.innerHTML = lista.map((p) => `
      <tr class="${p.id === ultimoId ? "nuevo" : ""}">
        <td>${escapar(p.id)}</td>
        <td>${escapar(p.nombre)}</td>
        <td><span class="badge">${escapar(p.categoria)}</span></td>
        <td class="num">${moneda.format(Number(p.precio) || 0)}</td>
        <td class="num ${Number(p.stock) < 5 ? "stock-bajo" : ""}">${escapar(p.stock)}</td>
        <td>${fecha(p.creado_en)}</td>
      </tr>`).join("");
  }
  $("#contador").textContent = `${lista.length} de ${productos.length} registro(s)`;
}

// ---------- INSERT: registrar ----------
function validar(datos) {
  form.querySelectorAll(".invalid").forEach((el) => el.classList.remove("invalid"));
  const errores = [];
  const marcar = (name, msg) => { form.elements[name].classList.add("invalid"); errores.push(msg); };

  if (!datos.nombre) marcar("nombre", "El nombre es obligatorio.");
  if (!datos.categoria) marcar("categoria", "Selecciona una categoría.");
  if (!(datos.precio >= 0) || form.elements.precio.value === "") marcar("precio", "Precio inválido.");
  if (!Number.isInteger(datos.stock) || datos.stock < 0) marcar("stock", "Stock debe ser un entero ≥ 0.");
  return errores;
}

form.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const datos = {
    nombre: form.elements.nombre.value.trim(),
    categoria: form.elements.categoria.value,
    precio: parseFloat(form.elements.precio.value),
    stock: Number(form.elements.stock.value),
  };

  const errores = validar(datos);
  if (errores.length) {
    formError.textContent = errores.join(" ");
    formError.hidden = false;
    return;
  }
  formError.hidden = true;

  btnGuardar.disabled = true;
  btnGuardar.textContent = "Guardando…";
  try {
    const creado = await pedir("/productos", { method: "POST", body: JSON.stringify(datos) });
    ultimoId = creado?.id ?? creado?.data?.id ?? null;
    toast(`Producto guardado${ultimoId != null ? ` (ID ${ultimoId})` : ""}.`);
    form.reset();
    await cargarProductos(); // SELECT inmediato para demostrar el INSERT
  } catch (e) {
    toast("No se pudo guardar: " + e.message, "error");
  } finally {
    btnGuardar.disabled = false;
    btnGuardar.textContent = "Guardar producto";
  }
});

$("#btn-refrescar").addEventListener("click", () => { verificarApi(); cargarProductos(); });
$("#buscar").addEventListener("input", render);

verificarApi();
cargarProductos();
