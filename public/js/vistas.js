/* Pantallas. */
function construirDetalle() {
  const d = ui.detalle;
  if (!d) return '';
  const e = db.entornos.find((x) => x.id === d.entornoId);
  if (!e) return '';
  const p = d.proyectoId ? e.proyectos.find((x) => x.id === d.proyectoId) : null;
  let titulo = '', filas = '';

  if (d.tipo === 'miembros') {
    const ids = p ? miembrosProyecto(e, p) : e.miembros.map((m) => m.userId);
    titulo = p ? `Miembros de ${p.nombre}` : `Miembros de ${e.nombre}`;
    filas = ids.map((id) => {
      const u = usuario(id);
      const m = e.miembros.find((x) => x.userId === id);
      return `<li><div><strong>${esc(u.nombre)}</strong><span>${esc(u.correo)}</span></div><span class="etiqueta">${m ? ROLES[m.rol] : 'Miembro'}</span></li>`;
    }).join('');
  } else {
    const tareas = p
      ? p.acts.map((a) => ({ a, p }))
      : e.proyectos.flatMap((proyecto) => proyecto.acts.map((a) => ({ a, p: proyecto })));
    const porTipo = {
      pendientes: ({ a }) => a.estado === 'PENDIENTE',
      progreso: ({ a }) => a.estado === 'EN_PROGRESO',
      completadas: ({ a }) => a.estado === 'COMPLETADA',
      vencidas: ({ a }) => a.estado !== 'COMPLETADA' && new Date(a.fin) < new Date(),
      todas: () => true,
    };
    const titulos = {
      pendientes: 'Tareas pendientes',
      progreso: 'Tareas en progreso',
      completadas: 'Tareas cumplidas',
      vencidas: 'Tareas vencidas',
      todas: 'Todas las tareas',
    };
    titulo = titulos[d.tipo] || 'Tareas';
    const seleccionadas = tareas.filter(porTipo[d.tipo] || porTipo.todas);
    filas = seleccionadas.map(({ a, p: proyecto }) => {
      const responsable = a.resp ? usuario(a.resp) : null;
      const puedeReagendar = d.tipo === 'vencidas' && puede('editar', e, a);
      const formularioReagendar = puedeReagendar ? `<details class="form-reagendar"${d.editandoId === a.id ? ' open' : ''}>
        <summary>Reagendar</summary>
        <form data-form="reagendar">
          <input type="hidden" name="actividadId" value="${esc(a.id)}">
          <label>Inicio<input name="ini" type="datetime-local" value="${aInput(a.ini)}" required></label>
          <label>Fin<input name="fin" type="datetime-local" value="${aInput(a.fin)}" required></label>
          <p class="error"></p><button>Guardar fechas</button>
        </form>
      </details>` : '';
      return `<li class="tarea-detalle">
        <div class="tarea-detalle-fila"><div><strong>${esc(a.nombre)}</strong><span>${responsable ? `Responsable: ${esc(responsable.nombre)} · ` : ''}Inicio: ${fecha(a.ini)} · Fin: ${fecha(a.fin)}</span></div>
          <span class="etiqueta est-${a.estado.toLowerCase()}">${ESTADOS[a.estado]}</span></div>
        ${formularioReagendar}
      </li>`;
    }).join('');
  }

  return `<div class="modal-fondo" data-cerrar-detalle>
    <section class="modal-detalle" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
      <header><h2>${esc(titulo)}</h2><button type="button" class="sec" data-cerrar-detalle aria-label="Cerrar">Cerrar</button></header>
      ${d.mensaje ? `<p class="aviso">${esc(d.mensaje)}</p>` : ''}
      ${filas ? `<ul class="lista-detalle">${filas}</ul>` : '<p class="suave">No hay elementos para mostrar.</p>'}
    </section>
  </div>`;
}

function vistaLogin() {
  return `<div class="login">
    <span class="logo">SIPROX</span>
    <p class="suave" style="text-align:center">Planificación y control de proyectos</p>
    <form class="tarjeta" data-form="login"><h3>Iniciar sesión</h3>
      <label>Correo<input name="correo" type="email" required></label>
      <label>Contraseña<input name="password" type="password" required></label>
      <p class="error"></p><button>Entrar</button></form>
    <form class="tarjeta" data-form="registro"><h3>Crear cuenta</h3>
      <label>Nombre<input name="nombre" required></label>
      <label>Correo<input name="correo" type="email" required></label>
      <label>Contraseña (8+ caracteres, una mayúscula y un número)<input name="password" type="password" required></label>
      <p class="error"></p><button class="sec">Registrarme</button></form></div>`;
}

function vistaPerfil() {
  const u = yo();
  const foto = u.foto || '';
  return `<p><a data-go="entornos">← Mis entornos</a></p>
      <h1>Mi perfil</h1>
      <form class="tarjeta perfil-form" data-form="perfil">
        <div class="perfil-presentacion">
          ${foto ? `<img class="avatar avatar-grande" src="${esc(foto)}" alt="Foto de perfil">` : '<div class="avatar avatar-grande avatar-vacio" aria-hidden="true">?</div>'}
          <div><h2>${esc(u.nombre)}</h2><p class="suave">${esc(u.correo)}</p></div>
        </div>
        <label>Nombre<input name="nombre" value="${esc(u.nombre)}" maxlength="100" required></label>
        <label>Cargo<input name="cargo" maxlength="80" placeholder="Ej. Analista" value="${esc(u.cargo || '')}"></label>
        <label>Foto mediante enlace<input name="fotoUrl" type="url" maxlength="2048" placeholder="https://ejemplo.com/mi-foto.jpg" value="${foto.startsWith('http://') || foto.startsWith('https://') ? esc(foto) : ''}"></label>
        <label>O selecciona una imagen de tu dispositivo<input name="fotoArchivo" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label>
        <p class="suave peq">Formatos: PNG, JPG, WebP o GIF. Tamaño máximo: 2 MB. Al seleccionar un archivo, se usará en lugar del enlace.</p>
        <label class="perfil-quitar"><input name="quitarFoto" type="checkbox"> Quitar foto actual</label>
        <p class="error"></p><button>Guardar perfil</button>
      </form>`;
}

function vistaEntornos() {
  const entornos = miEntornos();
  const opcionesMiembros = db.usuarios.filter((u) => u.id !== db.sesion)
    .map((u) => `<option value="${esc(u.id)}">${esc(u.nombre)} · ${esc(u.correo)}</option>`).join('');
  const filaMiembro = `<div class="miembro-inicial">
    <label>Miembro disponible<select name="miembroUsuario">
      <option value="">Selecciona un miembro</option>${opcionesMiembros}
    </select></label>
    <label>Rol<select name="miembroRol"><option value="MIEMBRO">Miembro</option><option value="LIDER">Líder</option><option value="ADMIN">Administrador</option></select></label>
    <button type="button" class="sec" data-miembro="quitar" aria-label="Quitar miembro">Quitar</button>
  </div>`;
  const ahora = Date.now();
  const proyectosActivos = entornos.flatMap((e) => e.proyectos
    .filter((p) => new Date(p.ini).getTime() <= ahora && new Date(p.fin).getTime() >= ahora)
    .map((p) => ({ e, p })));
  const lista = entornos.map((e) => {
    const m = e.miembros.find((x) => x.userId === db.sesion);
    return `<a class="tarjeta" data-go="entorno" data-id="${e.id}"><strong>${esc(e.nombre)}</strong>
      <span class="etiqueta">${e.tipo === 'PERSONAL' ? 'Personal' : 'Empresarial'}</span>
      <p class="suave">${esc(e.descripcion)}</p>
      <span class="peq">${e.proyectos.length} proyecto(s) · tu rol: ${ROLES[m.rol]}</span></a>`;
  }).join('') || '<p class="suave">Crea tu primer entorno para empezar.</p>';
  const listaActivos = proyectosActivos.map(({ e, p }) => {
    const resumen = calcularPanel(p.acts);
    return `<details class="proyecto-activo"><summary>
      <span class="proyecto-activo-titulo"><strong>${esc(p.nombre)}</strong><small>${esc(e.nombre)}</small></span>
      <span class="avance-activo">${resumen.avance}%</span>
      <span class="barra"><i style="width:${resumen.avance}%"></i></span>
    </summary>
    <div class="resumen-proyecto">
      <button type="button" class="dato-proyecto" data-detalle="pendientes" data-entorno="${e.id}" data-proyecto="${p.id}"><span>Tareas pendientes</span><strong>${resumen.por.PENDIENTE}</strong></button>
      <button type="button" class="dato-proyecto" data-detalle="progreso" data-entorno="${e.id}" data-proyecto="${p.id}"><span>Tareas en proceso</span><strong>${resumen.por.EN_PROGRESO}</strong></button>
      <button type="button" class="dato-proyecto" data-detalle="completadas" data-entorno="${e.id}" data-proyecto="${p.id}"><span>Tareas cumplidas</span><strong>${resumen.por.COMPLETADA}</strong></button>
      <button type="button" class="dato-proyecto" data-detalle="miembros" data-entorno="${e.id}" data-proyecto="${p.id}"><span>Miembros</span><strong>${miembrosProyecto(e, p).length}</strong></button>
      <button type="button" class="dato-proyecto${resumen.vencidas.length ? ' dato-alerta' : ''}" data-detalle="vencidas" data-entorno="${e.id}" data-proyecto="${p.id}"><span>Tareas vencidas</span><strong>${resumen.vencidas.length}</strong></button>
    </div>
    <a class="enlace-proyecto" data-go="proyecto" data-id="${p.id}">Abrir proyecto</a>
    </details>`;
  }).join('') || '<p class="suave peq">No hay proyectos dentro de su periodo activo.</p>';
  return `<h1>Mis entornos de trabajo</h1>
    <p class="suave">Crea espacios de trabajo y consulta el progreso de tus equipos.</p>
    <div class="dashboard-entornos">
      <section>
        <form class="tarjeta form-entorno" data-form="entorno"><h2>Crear un entorno</h2>
          <p class="suave peq">Define el espacio de trabajo para organizar personas y proyectos.</p>
          <label>Nombre del entorno<input name="nombre" placeholder="Ej. Equipo de producto" required></label>
          <label>Descripción<textarea name="descripcion" rows="3" placeholder="¿Para qué se utilizará este entorno?" required></textarea></label>
          <label>Tipo de entorno<select name="tipo"><option value="PERSONAL">Personal</option><option value="EMPRESARIAL">Empresarial</option></select></label>
          <div class="miembros-iniciales">
            <h3>Agregar miembros</h3>
            <p class="suave peq">Opcional. Selecciona usuarios disponibles y asigna un rol a cada uno.</p>
            ${filaMiembro}
            <template data-plantilla-miembro>${filaMiembro}</template>
          </div>
          <button type="button" class="sec agregar-miembro" data-miembro="agregar">+ Agregar otro miembro</button>
          <p class="error"></p><button>Crear entorno</button>
        </form>
      </section>
          <aside class="lateral-entornos">
            <section class="dashboard-progreso">
              <h2>Progreso general</h2>
              <p class="suave peq">Selecciona un proyecto en curso para consultar su resumen.</p>
              ${listaActivos}
            </section>
            <section class="lista-entornos"><h2>Tus entornos</h2>${lista}</section>
      </aside>
    </div>`;
}

function vistaEntorno() {
  const e = db.entornos.find((x) => x.id === ui.id);
  const acts = e.proyectos.flatMap((p) => p.acts.map((a) => ({ p, a })));
  const panel = calcularPanel(acts.map(({ a }) => a));
  const proyectos = e.proyectos.map((p) => {
    const pn = calcularPanel(p.acts);
    return `<article class="tarjeta proyecto-card"><div class="fila-proyecto"><div>
      <a data-go="proyecto" data-id="${p.id}"><strong>${esc(p.nombre)}</strong></a>
      <p class="suave peq">${fecha(p.ini)} → ${fecha(p.fin)} · ${miembrosProyecto(e, p).length} miembro(s)</p></div>
      <span class="etiqueta">${pn.avance}% de avance</span></div>
      ${p.acts.length ? `<ul class="lista-actividades">${p.acts.map((a) => `<li><a data-go="actividad" data-id="${a.id}">${esc(a.nombre)}</a>
        <span class="etiqueta est-${a.estado.toLowerCase()}">${ESTADOS[a.estado]}</span></li>`).join('')}</ul>` : '<p class="suave peq">Sin actividades</p>'}
    </article>`;
  }).join('') || '<p class="suave">Aún no hay proyectos.</p>';
  const filas = e.miembros.map((m) => {
    const u = usuario(m.userId);
    const rol = puede('rol', e)
      ? `<select data-change="rol" data-uid="${u.id}">${Object.entries(ROLES).map(([k, v]) => `<option value="${k}"${k === m.rol ? ' selected' : ''}>${v}</option>`).join('')}</select>`
      : ROLES[m.rol];
    return `<tr><td>${esc(u.nombre)}</td><td>${esc(u.correo)}</td><td>${rol}</td></tr>`;
  }).join('');
  const opcionesMiembros = e.miembros.map((m) => {
    const u = usuario(m.userId);
    return `<option value="${u.id}">${esc(u.nombre)} · ${esc(u.correo)}</option>`;
  }).join('');
  const opcionesMiembrosEquipo = e.miembros.map((m) => {
    const u = usuario(m.userId);
    const seleccionado = e.proyectos.length && miembrosProyecto(e, e.proyectos[0]).includes(u.id);
    return `<option value="${u.id}"${seleccionado ? ' selected' : ''}>${esc(u.nombre)} · ${esc(u.correo)}</option>`;
  }).join('');
  const opcionesProyectos = e.proyectos.map((p) => `<option value="${p.id}">${esc(p.nombre)}</option>`).join('');
  const opcionesResponsablesIniciales = e.proyectos.length ? opcionesResponsables(e, e.proyectos[0]) : '<option value="">Sin asignar</option>';
  const puedeCrear = puede('crear', e), puedeAgregar = puede('agregar', e);
  const formulario = puedeCrear || puedeAgregar ? `<form class="tarjeta form-gestion" data-form="gestion">
    <h3>Gestión de recursos</h3>
    <label>¿Qué deseas hacer?<select name="accion" data-change="gestion-tipo">
      ${puedeCrear ? '<option value="proyecto">Crear proyecto</option>' : ''}
      ${puedeAgregar ? '<option value="miembro">Agregar miembro al entorno</option>' : ''}
      ${puedeCrear && e.proyectos.length ? '<option value="actividad">Agregar actividad a un proyecto</option><option value="equipo">Editar equipo de un proyecto</option>' : ''}
    </select></label>
    ${puedeCrear ? `<div data-campos="proyecto">
      <label>Nombre del proyecto<input name="nombre" required></label>
      <label>Inicio<input name="ini" type="datetime-local" required></label>
      <label>Fin<input name="fin" type="datetime-local" required></label>
      <label>Miembros del proyecto<select name="miembros" multiple size="4">${opcionesMiembros}</select></label>
      <p class="suave peq">Puedes elegir a los miembros del entorno que participarán. La selección se limpia al crear cada proyecto.</p>
    </div>` : ''}
    ${puedeAgregar ? `<div data-campos="miembro" hidden>
      <label>Correo de un usuario registrado<input name="correo" type="email" required disabled></label>
      <label>Rol<select name="rol" disabled><option value="MIEMBRO">Miembro</option>${puede('rol', e) ? '<option value="LIDER">Líder</option><option value="ADMIN">Administrador</option>' : ''}</select></label>
    </div>` : ''}
    ${puedeCrear && e.proyectos.length ? `<div data-campos="actividad" hidden>
      <label>Proyecto<select name="proyectoId" data-change="actividad-proyecto" required disabled>${opcionesProyectos}</select></label>
      <label>Nombre de la actividad<input name="nombre" required disabled></label>
      <label>Descripción<textarea name="descripcion" rows="3" placeholder="Describe brevemente la actividad…" disabled></textarea></label>
      <label>Miembro responsable<select name="resp" disabled>${opcionesResponsablesIniciales}</select></label>
      <label>Inicio<input name="ini" type="datetime-local" required disabled></label>
      <label>Fin<input name="fin" type="datetime-local" required disabled></label>
    </div><div data-campos="equipo" hidden>
      <label>Proyecto<select name="equipoProyectoId" data-change="equipo-proyecto" required disabled>${opcionesProyectos}</select></label>
      <label>Miembros del proyecto<select name="equipoMiembros" multiple size="4" disabled>${opcionesMiembrosEquipo}</select></label>
    </div>` : ''}
    <p class="error"></p><button>Guardar</button>
  </form>` : '';
  const panelRecursos = `<aside class="panel-recursos"><h2>Recursos</h2>
    <button type="button" class="recurso" data-detalle="miembros" data-entorno="${e.id}"><span>Miembros del entorno</span><strong>${e.miembros.length}</strong></button>
    <div class="recurso"><span>Proyectos</span><strong>${e.proyectos.length}</strong></div>
    <button type="button" class="recurso" data-detalle="todas" data-entorno="${e.id}"><span>Actividades</span><strong>${panel.total}</strong></button>
    <button type="button" class="recurso" data-detalle="pendientes" data-entorno="${e.id}"><span>Pendientes</span><strong>${panel.por.PENDIENTE}</strong></button>
    <button type="button" class="recurso" data-detalle="progreso" data-entorno="${e.id}"><span>En progreso</span><strong>${panel.por.EN_PROGRESO}</strong></button>
    <button type="button" class="recurso" data-detalle="completadas" data-entorno="${e.id}"><span>Cumplidas</span><strong>${panel.por.COMPLETADA}</strong></button>
    <button type="button" class="recurso${panel.vencidas.length ? ' recurso-alerta' : ''}" data-detalle="vencidas" data-entorno="${e.id}"><span>Vencidas</span><strong>${panel.vencidas.length}</strong></button>
  </aside>`;
  return `<h1>${esc(e.nombre)} <span class="etiqueta">${e.tipo === 'PERSONAL' ? 'Personal' : 'Empresarial'}</span></h1>
    <p class="suave">${esc(e.descripcion)}</p>
    <div class="workspace"><section>${formulario}<h2>Proyectos y actividades</h2>${proyectos}
      <h2>Miembros del entorno</h2><div class="scroll"><table><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th></tr></thead><tbody>${filas}</tbody></table></div>
      <p class="error" data-err="rol"></p></section>${panelRecursos}</div>`;
}

function vistaProyecto() {
  const { e, p } = buscarProyecto(ui.id);
  const pn = calcularPanel(p.acts);
  const acts = [...p.acts].sort((a, b) => new Date(a.ini) - new Date(b.ini));
  const opcionesResp = opcionesResponsables(e, p);
  const panel = `<div class="resumen">
      <div class="tarjeta"><span>Avance</span><strong>${pn.avance} %</strong><div class="barra"><i style="width:${pn.avance}%"></i></div></div>
      <button type="button" class="tarjeta resumen-boton" data-detalle="pendientes" data-entorno="${e.id}" data-proyecto="${p.id}"><span>Pendientes</span><strong>${pn.por.PENDIENTE}</strong></button>
      <button type="button" class="tarjeta resumen-boton" data-detalle="progreso" data-entorno="${e.id}" data-proyecto="${p.id}"><span>En progreso</span><strong>${pn.por.EN_PROGRESO}</strong></button>
      <button type="button" class="tarjeta resumen-boton" data-detalle="completadas" data-entorno="${e.id}" data-proyecto="${p.id}"><span>Cumplidas</span><strong>${pn.por.COMPLETADA}</strong></button>
      <button type="button" class="tarjeta resumen-boton${pn.vencidas.length ? ' alerta' : ''}" data-detalle="vencidas" data-entorno="${e.id}" data-proyecto="${p.id}"><span>Vencidas</span><strong>${pn.vencidas.length}</strong></button>
      <button type="button" class="tarjeta resumen-boton" data-detalle="miembros" data-entorno="${e.id}" data-proyecto="${p.id}"><span>Miembros</span><strong>${miembrosProyecto(e, p).length}</strong></button></div>
    ${pn.total === 0 ? '<p class="suave">Aún no hay actividades en este proyecto.</p>' : ''}
    <h2>Actividades</h2><div class="scroll"><table><thead><tr><th>Actividad</th><th>Responsable</th><th>Fin</th><th>Estado</th></tr></thead><tbody>
    ${acts.map((a) => `<tr><td><a data-go="actividad" data-id="${a.id}">${esc(a.nombre)}</a></td><td>${a.resp ? esc(usuario(a.resp).nombre) : '—'}</td>
      <td>${fecha(a.fin)}</td><td><span class="etiqueta est-${a.estado.toLowerCase()}">${ESTADOS[a.estado]}</span></td></tr>`).join('')}</tbody></table></div>`;
  const formActividad = puede('crear', e) ? `<form class="tarjeta" data-form="actividad"><h3>Nueva actividad</h3>
    <label>Nombre<input name="nombre" required></label>
    <label>Descripción<textarea name="descripcion" rows="3" placeholder="Describe brevemente la actividad…"></textarea></label>
    <label>Miembro responsable<select name="resp">${opcionesResp}</select></label>
    <label>Inicio<input name="ini" type="datetime-local" required></label>
    <label>Fin<input name="fin" type="datetime-local" required></label>
    <p class="error"></p><button>Agregar al proyecto</button></form>` : '';
  return `<p><a data-go="entorno" data-id="${e.id}">← ${esc(e.nombre)}</a></p><h1>${esc(p.nombre)}</h1>
    <p class="suave">${fecha(p.ini)} → ${fecha(p.fin)}</p>
    <div class="tabs"><button data-tab="panel" class="${ui.tab === 'panel' ? 'activa' : ''}">Panel de monitoreo</button>
    <button data-tab="cronograma" class="${ui.tab === 'cronograma' ? 'activa' : ''}">Cronograma</button></div>
    ${ui.tab === 'panel' ? panel : cronograma(acts)}${formActividad}`;
}

function cronograma(acts) {
  if (!acts.length) return '<p class="suave">No hay actividades en el cronograma.</p>';
  const t = (x) => new Date(x).getTime(), hoy = Date.now();
  const ini = Math.min(...acts.map((a) => t(a.ini))), fin = Math.max(...acts.map((a) => t(a.fin)));
  const total = Math.max(fin - ini, 86400000);
  const marcas = [0, 25, 50, 75, 100].map((p) => `<span style="left:${p}%">${new Date(ini + total * p / 100).toLocaleDateString('es-MX', { day: '2-digit', month: 'short' })}</span>`).join('');
  const filas = acts.map((a) => {
    const s = t(a.ini), f = t(a.fin), vencida = a.estado !== 'COMPLETADA' && f < hoy;
    return `<div class="tl-fila"><div class="tl-nombre"><a data-go="actividad" data-id="${a.id}">${esc(a.nombre)}</a></div><div class="tl-pista">
      <a data-go="actividad" data-id="${a.id}" class="tl-barra ${a.estado.toLowerCase()}${vencida ? ' vencida' : ''}"
      style="left:${(s - ini) / total * 100}%;width:${Math.max((f - s) / total * 100, 1.5)}%" title="${ESTADOS[a.estado]}"></a>
      ${hoy >= ini && hoy <= fin ? `<span class="tl-hoy" style="left:${(hoy - ini) / total * 100}%"></span>` : ''}</div></div>`;
  }).join('');
  return `<div class="scroll"><div class="tl-fila tl-cab"><div class="tl-nombre">Actividad</div><div class="tl-pista">${marcas}</div></div>${filas}</div>
    <p class="suave peq">Gris: pendiente · Azul: en progreso · Verde: cumplida · Rojo: vencida · Línea roja: hoy</p>`;
}

function vistaActividad() {
  const { e, p, a } = buscarActividad(ui.id);
  const editar = puede('editar', e, a);
  const descripcion = a.descripcion ? `<p class="suave">${esc(a.descripcion)}</p>` : '';
  const opcionesResp = `<option value="">Sin asignar</option>` + miembrosProyecto(e, p).map((id) => {
    const u = usuario(id);
    return `<option value="${u.id}"${u.id === a.resp ? ' selected' : ''}>${esc(u.nombre)}</option>`;
  }).join('');
  const historial = a.historial.length
    ? `<div class="scroll"><table><thead><tr><th>Fechas anteriores</th><th>Cambio</th></tr></thead><tbody>${a.historial.map((h) =>
        `<tr><td>${fecha(h.ini)} → ${fecha(h.fin)}</td><td>${fechaHora(h.cambio)}</td></tr>`).join('')}</tbody></table></div>`
    : '<p class="suave peq">Sin cambios de fecha.</p>';
  return `<p><a data-go="proyecto" data-id="${p.id}">← ${esc(p.nombre)}</a></p><h1>${esc(a.nombre)}</h1>
    ${descripcion}
    <p class="suave">${fecha(a.ini)} → ${fecha(a.fin)}</p>
    <div class="dos"><section>
      <div class="tarjeta"><h3>Estado y responsable</h3>
        <label>Estado<select data-change="estado" ${puede('estado', e, a) ? '' : 'disabled'}>
          ${Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}"${k === a.estado ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
        ${puede('estado', e, a) ? '' : '<p class="suave peq">Solo el responsable puede cambiar el estado.</p>'}
        <label>Responsable<select data-change="resp" ${puede('asignar', e) ? '' : 'disabled'}>${opcionesResp}</select></label></div>
      <form class="tarjeta" data-form="fechas"><h3>Fechas</h3>
        <label>Inicio<input name="ini" type="datetime-local" value="${aInput(a.ini)}" ${editar ? '' : 'disabled'}></label>
        <label>Fin<input name="fin" type="datetime-local" value="${aInput(a.fin)}" ${editar ? '' : 'disabled'}></label>
        <p class="error"></p>${editar ? '<button>Guardar fechas</button>' : ''}
        <h3 style="margin-top:1rem">Historial de fechas</h3>${historial}</form></section>
    <section><form class="tarjeta" data-form="detalle"><h3>Detalles técnicos</h3>
      <textarea name="detalle" rows="10" placeholder="Decisiones, notas…" ${editar ? '' : 'disabled'}>${esc(a.detalle)}</textarea>
      <p class="error"></p>${editar ? '<button>Guardar</button>' : ''}</form></section></div>`;
}

