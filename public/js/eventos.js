/* Eventos de la interfaz y arranque. */
document.addEventListener('submit', async (ev) => {
  const f = ev.target.closest('form[data-form]'); if (!f) return;
  ev.preventDefault();
  const datos = new FormData(f);
  const valores = Object.fromEntries(datos);
  if (f.dataset.form === 'entorno') {
    valores.miembroUsuarios = datos.getAll('miembroUsuario');
    valores.miembroRoles = datos.getAll('miembroRol');
  }
  if (f.dataset.form === 'gestion') {
    valores.miembros = datos.getAll('miembros');
    valores.equipoMiembros = datos.getAll('equipoMiembros');
  }
  if (f.dataset.form === 'perfil') {
    valores.fotoArchivo = datos.get('fotoArchivo');
    valores.quitarFoto = datos.has('quitarFoto');
  }
  const caja = f.querySelector('.error');
  const botones = f.querySelectorAll('button');
  botones.forEach((b) => { b.disabled = true; });
  try {
    for (const campo of ['ini', 'fin']) if (valores[campo]) valores[campo] = new Date(valores[campo]).toISOString();
    const error = await formularios[f.dataset.form](valores);
    if (caja) caja.textContent = error || '';
  } catch (error) {
    if (caja) caja.textContent = error.message;
  } finally {
    botones.forEach((b) => { b.disabled = false; });
  }
});

document.addEventListener('change', async (ev) => {
  const s = ev.target.closest('select[data-change]'); if (!s) return;
  const tipo = s.dataset.change;
  if (tipo === 'gestion-tipo') {
    const f = s.closest('form');
    f.querySelectorAll('[data-campos]').forEach((grupo) => {
      const activo = grupo.dataset.campos === s.value;
      grupo.hidden = !activo;
      grupo.querySelectorAll('input,select,textarea').forEach((campo) => { campo.disabled = !activo; });
    });
  } else if (tipo === 'equipo-proyecto') {
    const f = s.closest('form');
    const equipo = f.querySelector('[name="equipoMiembros"]');
    const { p } = buscarProyecto(s.value);
    if (p) {
      const e = db.entornos.find((x) => x.id === ui.id);
      const seleccionados = miembrosProyecto(e, p);
      Array.from(equipo.options).forEach((opcion) => { opcion.selected = seleccionados.includes(opcion.value); });
    }
  } else if (tipo === 'actividad-proyecto') {
    const e = db.entornos.find((x) => x.id === ui.id);
    const p = e.proyectos.find((x) => x.id === s.value);
    const responsable = s.closest('form').querySelector('[name="resp"]');
    responsable.innerHTML = p ? opcionesResponsables(e, p) : '<option value="">Sin asignar</option>';
  } else {
    try {
      if (tipo === 'rol') {
        await accion('rol', { entornoId: ui.id, userId: s.dataset.uid, rol: s.value });
        hecho('Rol actualizado');
      } else if (s.value) {
        const { e, a } = buscarActividad(ui.id);
        await accion(tipo, { entornoId: e.id, actividadId: a.id, [tipo]: s.value });
        hecho(tipo === 'estado' ? 'Estado actualizado' : 'Responsable asignado');
      }
    } catch (error) { ui.flash = error.message; render(); }
  }
});

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && ui.detalle) {
    ui.detalle = null;
    render();
  }
});

document.addEventListener('click', async (ev) => {
  if (ev.target.matches('.modal-fondo') || ev.target.closest('button[data-cerrar-detalle]')) {
    ui.detalle = null;
    render();
    return;
  }
  const detalle = ev.target.closest('[data-detalle]');
  if (detalle) {
    ui.detalle = {
      tipo: detalle.dataset.detalle,
      entornoId: detalle.dataset.entorno,
      proyectoId: detalle.dataset.proyecto || null,
    };
    render();
    return;
  }
  const t = ev.target.closest('[data-go],[data-tab],[data-accion],[data-miembro]'); if (!t) return;
  ev.preventDefault();
  if (t.dataset.go) ir(t.dataset.go, t.dataset.id);
  else if (t.dataset.tab) { ui.tab = t.dataset.tab; render(); }
  else if (t.dataset.miembro === 'agregar') {
    const contenedor = t.closest('form').querySelector('.miembros-iniciales');
    const fila = contenedor.querySelector('template[data-plantilla-miembro]').content.firstElementChild.cloneNode(true);
    contenedor.insertBefore(fila, contenedor.querySelector('template[data-plantilla-miembro]'));
  } else if (t.dataset.miembro === 'quitar') t.closest('.miembro-inicial').remove();
  else if (t.dataset.accion === 'salir') {
    try { await api('logout', {}); cerrarLocal(); } catch (error) { ui.flash = error.message; render(); }
  } else if (t.dataset.accion === 'ejemplo') {
    try { await accion('ejemplo', {}); tocar(); ui.flash = 'Entorno de ejemplo creado'; ir('entornos'); } catch (error) { ui.flash = error.message; render(); }
  } else if (t.dataset.accion === 'recargar') {
    try { await cargarEstado(); ui.flash = 'Datos actualizados'; } catch (error) { ui.flash = error.message; }
    render();
  }
});

async function iniciar() {
  render();
  try { await cargarEstado(); ir('entornos'); } catch (error) {
    if (error.status !== 401) { ui.flash = error.message; render(); }
  }
}

window.addEventListener("DOMContentLoaded", iniciar);
