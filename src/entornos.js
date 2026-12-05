/* Entornos, proyectos, actividades y miembros. Todos los permisos se validan aquí. */
const { randomUUID } = require('node:crypto');
const { ESTADOS, ROLES, permite, vencida } = require('../public/js/reglas');
const { Fallo, exigir, texto, fechas } = require('./validar');

const esRol = (r) => Object.hasOwn(ROLES, r);
const SIN_PERMISO = 'No tienes permisos para realizar esta acción';

function crearEntorno(db, yo, d) {
  const miembros = [{ userId: yo, rol: 'ADMIN' }];
  exigir(d.miembros === undefined || Array.isArray(d.miembros), 'Dato no válido');
  for (const m of d.miembros || []) {
    exigir(m && db.usuarioPorId(String(m.userId)) && esRol(m.rol), 'Selecciona un miembro disponible válido');
    exigir(!miembros.some((x) => x.userId === m.userId), 'Un usuario aparece más de una vez');
    miembros.push({ userId: m.userId, rol: m.rol });
  }
  const e = {
    id: randomUUID(), nombre: texto(d.nombre, 100), descripcion: texto(d.descripcion, 500),
    tipo: d.tipo === 'PERSONAL' ? 'PERSONAL' : 'EMPRESARIAL', miembros, proyectos: [],
  };
  db.guardarEntorno(e);
  return e.id;
}

const equipo = (e, p) => p.miembros || e.miembros.map((m) => m.userId);
const soloMiembros = (e, ids) => (Array.isArray(ids) ? ids : []).filter((id) => e.miembros.some((m) => m.userId === id));
function proyecto(e, id) {
  const p = e.proyectos.find((x) => x.id === id);
  exigir(p, 'Selecciona un proyecto válido', 404);
  return p;
}
function actividad(e, id) {
  for (const p of e.proyectos) {
    const a = p.acts.find((x) => x.id === id);
    if (a) return { p, a };
  }
  throw new Fallo('No se encontró la actividad', 404);
}
const autorizar = (e, yo, accion, a) => exigir(permite(yo, accion, e, a), SIN_PERMISO, 403);

function cambiarFechas(e, yo, d) {
  const { a } = actividad(e, d.actividadId);
  autorizar(e, yo, 'editar', a);
  const r = fechas(d.ini, d.fin);
  a.historial.unshift({ ini: a.ini, fin: a.fin, cambio: new Date().toISOString() });
  Object.assign(a, r);
}

const acciones = {
  proyecto(e, yo, d) {
    autorizar(e, yo, 'crear');
    e.proyectos.push({ id: randomUUID(), nombre: texto(d.nombre, 120), ...fechas(d.ini, d.fin), miembros: soloMiembros(e, d.miembros), acts: [] });
  },
  miembro(e, yo, d, db) {
    autorizar(e, yo, 'agregar');
    const u = db.usuarioPorCorreo(String(d.correo || '').trim().toLowerCase());
    exigir(u, 'No existe un usuario con ese correo', 404);
    exigir(!e.miembros.some((m) => m.userId === u.id), 'El usuario ya es miembro del entorno', 409);
    exigir(esRol(d.rol), 'Rol no válido');
    // Un líder solo puede dar de alta roles menores que el suyo.
    exigir(d.rol === 'MIEMBRO' || permite(yo, 'rol', e), 'Solo un administrador puede asignar ese rol', 403);
    e.miembros.push({ userId: u.id, rol: d.rol });
  },
  rol(e, yo, d) {
    autorizar(e, yo, 'rol');
    const m = e.miembros.find((x) => x.userId === d.userId);
    exigir(m && esRol(d.rol), 'Rol no válido');
    const admins = e.miembros.filter((x) => x.rol === 'ADMIN').length;
    exigir(!(m.rol === 'ADMIN' && d.rol !== 'ADMIN' && admins <= 1), 'El entorno debe conservar al menos un administrador');
    m.rol = d.rol;
  },
  equipo(e, yo, d) {
    autorizar(e, yo, 'crear');
    const p = proyecto(e, d.proyectoId), miembros = soloMiembros(e, d.miembros);
    exigir(!p.acts.some((a) => a.resp && !miembros.includes(a.resp)), 'No se puede quitar a un miembro que tiene actividades asignadas');
    p.miembros = miembros;
  },
  actividad(e, yo, d) {
    autorizar(e, yo, 'crear');
    const p = proyecto(e, d.proyectoId), resp = d.resp || null;
    exigir(!resp || equipo(e, p).includes(resp), 'El responsable debe pertenecer al equipo del proyecto');
    p.acts.push({
      id: randomUUID(), nombre: texto(d.nombre, 120), ...fechas(d.ini, d.fin), estado: 'PENDIENTE', resp,
      descripcion: texto(d.descripcion, 1000, false), detalle: '', historial: [],
    });
  },
  estado(e, yo, d) {
    const { a } = actividad(e, d.actividadId);
    exigir(permite(yo, 'estado', e, a), 'Solo el responsable puede cambiar el estado', 403);
    exigir(Object.hasOwn(ESTADOS, d.estado), 'Estado no válido');
    a.estado = d.estado;
  },
  resp(e, yo, d) {
    autorizar(e, yo, 'asignar');
    const { p, a } = actividad(e, d.actividadId);
    exigir(equipo(e, p).includes(d.resp), 'El responsable debe pertenecer al equipo del proyecto');
    a.resp = d.resp;
  },
  fechas: cambiarFechas,
  reagendar(e, yo, d) {
    exigir(vencida(actividad(e, d.actividadId).a), 'Solo se pueden reagendar tareas vencidas');
    cambiarFechas(e, yo, d);
  },
  detalle(e, yo, d) {
    const { a } = actividad(e, d.actividadId);
    autorizar(e, yo, 'editar', a);
    a.detalle = texto(d.detalle, 5000, false);
  },
};

function ejemplo(db, yo) {
  const dia = (n) => new Date(Date.now() + n * 86400000).toISOString();
  const acts = [['Definir requisitos', -20, -16, 'COMPLETADA'], ['Diseñar base de datos', -15, -10, 'COMPLETADA'],
    ['Implementar registro y login', -8, 2, 'EN_PROGRESO'], ['Probar autenticación', 3, 9, 'PENDIENTE'], ['Entregar prototipo', -10, -2, 'PENDIENTE']]
    .map(([nombre, i, f, estado]) => ({ id: randomUUID(), nombre, ini: dia(i), fin: dia(f), estado, resp: yo, descripcion: '', detalle: '', historial: [] }));
  db.guardarEntorno({
    id: randomUUID(), nombre: 'Equipo Desarrollo', descripcion: 'Espacio de trabajo del equipo', tipo: 'EMPRESARIAL',
    miembros: [{ userId: yo, rol: 'ADMIN' }], proyectos: [{ id: randomUUID(), nombre: 'App móvil', ini: dia(-20), fin: dia(25), acts }],
  });
}

function ejecutar(db, yo, tipo, d = {}) {
  if (tipo === 'entorno') return crearEntorno(db, yo, d);
  if (tipo === 'ejemplo') return ejemplo(db, yo);
  exigir(Object.hasOwn(acciones, tipo), 'Acción no válida');
  const e = db.entorno(String(d.entornoId));
  // RNF-03: nadie accede a entornos donde no colabora.
  exigir(e && permite(yo, 'ver', e), 'No tienes acceso a este entorno', 403);
  acciones[tipo](e, yo, d, db);
  db.guardarEntorno(e);
  return undefined;
}

const estadoDe = (db, yo) => ({
  yo,
  entornos: db.entornos().filter((e) => permite(yo, 'ver', e)),
  usuarios: db.usuarios().map((u) => (u.id === yo ? db.usuarioPorId(yo) : u)),
});

module.exports = { ejecutar, estadoDe };
