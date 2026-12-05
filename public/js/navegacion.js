/* Dibujo y navegación. */
function render() {
  if (!db.sesion) ui.vista = 'login';
  let html;
  if (ui.vista === 'login') html = vistaLogin();
  else {
    // Acceso solo a lo propio: si el recurso no pertenece a un entorno del usuario, se vuelve al inicio
    const ctx = ui.vista === 'entorno' ? { e: db.entornos.find((x) => x.id === ui.id) } : ui.vista === 'proyecto' ? buscarProyecto(ui.id) : ui.vista === 'actividad' ? buscarActividad(ui.id) : {};
    if (ui.vista !== 'entornos' && ui.vista !== 'perfil' && (!ctx || !ctx.e || !puede('ver', ctx.e))) ui = { ...ui, vista: 'entornos' };
    const cuerpo = { entornos: vistaEntornos, entorno: vistaEntorno, proyecto: vistaProyecto, actividad: vistaActividad, perfil: vistaPerfil }[ui.vista]();
    html = `<header class="topbar"><span class="logo" data-go="entornos">SIPROX</span><span class="espacio"></span>
      ${yo().foto ? `<img class="avatar" src="${esc(yo().foto)}" alt="">` : ''}
      <button type="button" class="sec" data-go="perfil">Mi perfil</button><span>${esc(yo().nombre)}</span><button class="sec" data-accion="salir">Cerrar sesión</button></header>
      <main>${ui.flash ? `<p class="aviso">${esc(ui.flash)}</p>` : ''}${cuerpo}
      <p class="suave peq" style="margin-top:2rem"><a data-accion="recargar">Actualizar datos</a> · <a data-accion="ejemplo">Crear entorno de ejemplo</a></p></main>`;
  }
  if (ui.vista === 'login' && ui.flash) html = html.replace('<div class="login">', `<div class="login"><p class="aviso">${esc(ui.flash)}</p>`);
  ui.flash = null;
  document.getElementById('app').innerHTML = html;
  if (ui.detalle) document.getElementById('app').insertAdjacentHTML('beforeend', construirDetalle());
}

/* ---------- Acciones ---------- */
const ir = (vista, id) => { ui.vista = vista; ui.id = id || null; ui.tab = 'panel'; render(); window.scrollTo(0, 0); };
function tocar() { ultimoAviso = Date.now(); }
function hecho(texto) { tocar(); ui.flash = texto || null; render(); }
async function cargarEstado() { aplicar(await api('estado')); tocar(); }

