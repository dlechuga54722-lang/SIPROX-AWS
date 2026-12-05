/* Demo de funciones principales de SIPROX */

let db = { sesion: null, usuarios: [], entornos: [] };
let ui = { vista: 'login', id: null, tab: 'panel', flash: null, detalle: null };

const vacio = () => ({ sesion: null, usuarios: [], entornos: [] });
function aplicar(estado) { db = { sesion: estado.yo, usuarios: estado.usuarios, entornos: estado.entornos }; }
async function accion(tipo, datos) { const r = await api('accion', { tipo, datos }); aplicar(r); return r; }

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fecha = (iso) => new Date(iso).toLocaleString('es-MX', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const fechaHora = (iso) => new Date(iso).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
const aInput = (iso) => { const d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const usuario = (id) => db.usuarios.find((u) => u.id === id);
const yo = () => usuario(db.sesion);

const miEntornos = () => db.entornos.filter((e) => e.miembros.some((m) => m.userId === db.sesion));
const buscarProyecto = (id) => { for (const e of db.entornos) { const p = e.proyectos.find((x) => x.id === id); if (p) return { e, p }; } };
const buscarActividad = (id) => { for (const e of db.entornos) for (const p of e.proyectos) { const a = p.acts.find((x) => x.id === id); if (a) return { e, p, a }; } };
const miembrosProyecto = (e, p) => p.miembros || e.miembros.map((m) => m.userId);
const opcionesResponsables = (e, p) => `<option value="">Sin asignar</option>` + miembrosProyecto(e, p).map((id) => {
  const u = usuario(id);
  return `<option value="${esc(u.id)}">${esc(u.nombre)}</option>`;
}).join('');

const puede = (accion, e, a) => permite(db.sesion, accion, e, a);

