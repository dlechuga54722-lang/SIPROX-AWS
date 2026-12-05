const test = require('node:test');
const assert = require('node:assert/strict');
const { abrir } = require('../src/db');
const { crearApp } = require('../src/app');
const reglas = require('../public/js/reglas');

async function servidor(t) {
  const db = abrir(':memory:');
  const reloj = { t: Date.now() };
  const s = crearApp(db, { costo: 4, ahora: () => reloj.t }).listen(0);
  t.after(() => { s.close(); db.cerrar(); });
  const url = `http://127.0.0.1:${s.address().port}/api/`;
  const cliente = () => {
    let cookie = '';
    return async (ruta, cuerpo, metodo = cuerpo ? 'POST' : 'GET') => {
      const r = await fetch(url + ruta, { method: metodo, headers: { 'Content-Type': 'application/json', cookie }, body: typeof cuerpo === 'string' ? cuerpo : cuerpo && JSON.stringify(cuerpo) });
      const c = r.headers.get('set-cookie');
      if (c) cookie = c.split(';')[0];
      return { status: r.status, ...(r.status === 204 || r.status === 401 && ruta === 'sesion' ? {} : await r.json()) };
    };
  };
  const registrar = async (nombre) => {
    const c = cliente();
    const r = await c('registro', { nombre, correo: `${nombre}@x.com`, password: 'Prueba123' });
    c.id = r.yo;
    c.hacer = (tipo, datos) => c('accion', { tipo, datos });
    return c;
  };
  return { db, reloj, cliente, registrar };
}

test('registro, login, bcrypt y cierre de sesión', async (t) => {
  const { db, cliente, registrar } = await servidor(t);
  const ana = await registrar('ana');
  assert.match(db.usuarioPorCorreo('ana@x.com').password_hash, /^\$2[aby]\$/);
  const otro = cliente();
  assert.equal((await otro('registro', { nombre: 'a', correo: 'ana@x.com', password: 'Prueba123' })).status, 409);
  assert.equal((await otro('registro', { nombre: 'a', correo: 'b@x.com', password: 'debil' })).status, 400);
  assert.equal((await otro('registro', { nombre: 'a', correo: 'mal', password: 'Prueba123' })).status, 400);
  assert.equal((await otro('login', { correo: 'ana@x.com', password: 'Mala1234' })).status, 401);
  assert.equal((await otro('login', {})).status, 401);
  assert.equal((await otro('login', { correo: 'ANA@x.com', password: 'Prueba123' })).status, 200);
  assert.equal((await otro('login', '{mal')).status, 400);
  await ana('logout', {});
  assert.equal((await ana('estado')).status, 401);
});

test('la sesión expira tras 30 minutos de inactividad', async (t) => {
  const { reloj, registrar } = await servidor(t);
  const ana = await registrar('ana');
  reloj.t += 20 * 60000;
  assert.equal((await ana('actividad-usuario', {})).status, 204);
  reloj.t += 20 * 60000;
  assert.equal((await ana('sesion')).status, 204);
  reloj.t += 11 * 60000;
  assert.equal((await ana('sesion')).status, 401);
});

test('perfil con foto, nombre y cargo', async (t) => {
  const { registrar } = await servidor(t);
  const ana = await registrar('ana');
  const r = await ana.hacer('perfil', { nombre: 'Ana', cargo: 'QA', foto: 'https://x.com/a.png' });
  assert.equal(r.usuarios[0].cargo, 'QA');
  assert.equal((await ana.hacer('perfil', { nombre: 'Ana', foto: 'javascript:alert(1)' })).status, 400);
  assert.equal((await ana.hacer('perfil', { nombre: '' })).status, 400);
});

test('entornos, roles, proyectos, actividades y aislamiento', async (t) => {
  const { registrar } = await servidor(t);
  const [admin, lider, miembro, ajeno] = [await registrar('admin'), await registrar('lider'), await registrar('miembro'), await registrar('ajeno')];
  const creado = await admin.hacer('entorno', { nombre: 'E', descripcion: 'd', tipo: 'PERSONAL', miembros: [{ userId: lider.id, rol: 'LIDER' }] });
  const entornoId = creado.creado;
  assert.equal(creado.entornos[0].miembros[0].rol, 'ADMIN');
  assert.equal((await ajeno('estado')).entornos.length, 0);
  assert.equal((await ajeno.hacer('proyecto', { entornoId })).status, 403);

  const x = { entornoId };
  assert.equal((await lider.hacer('miembro', { ...x, correo: 'miembro@x.com', rol: 'ADMIN' })).status, 403);
  assert.equal((await lider.hacer('miembro', { ...x, correo: 'miembro@x.com', rol: 'MIEMBRO' })).status, 200);
  assert.equal((await lider.hacer('miembro', { ...x, correo: 'miembro@x.com', rol: 'MIEMBRO' })).status, 409);
  assert.equal((await lider.hacer('miembro', { ...x, correo: 'nadie@x.com', rol: 'MIEMBRO' })).status, 404);
  assert.equal((await lider.hacer('rol', { ...x, userId: miembro.id, rol: 'LIDER' })).status, 403);
  assert.equal((await admin.hacer('rol', { ...x, userId: admin.id, rol: 'MIEMBRO' })).status, 400);
  assert.equal((await admin.hacer('rol', { ...x, userId: lider.id, rol: 'LIDER' })).status, 200);

  const fechas = { ini: '2020-01-01T10:00:00Z', fin: '2020-01-02T10:00:00Z' };
  assert.equal((await miembro.hacer('proyecto', { ...x, nombre: 'P', ...fechas })).status, 403);
  let r = await lider.hacer('proyecto', { ...x, nombre: 'P', ...fechas, miembros: [lider.id, miembro.id] });
  const proyectoId = r.entornos[0].proyectos[0].id;
  assert.equal((await lider.hacer('actividad', { ...x, proyectoId, nombre: 'A', ini: fechas.fin, fin: fechas.ini })).status, 400);
  assert.equal((await lider.hacer('actividad', { ...x, proyectoId, nombre: 'A', ...fechas, resp: ajeno.id })).status, 400);
  r = await lider.hacer('actividad', { ...x, proyectoId, nombre: 'A', ...fechas, resp: miembro.id });
  const a = { ...x, actividadId: r.entornos[0].proyectos[0].acts[0].id };

  assert.equal((await lider.hacer('estado', { ...a, estado: 'COMPLETADA' })).status, 403);
  assert.equal((await miembro.hacer('estado', { ...a, estado: 'OTRO' })).status, 400);
  assert.equal((await miembro.hacer('detalle', { ...a, detalle: 'nota' })).status, 200);
  assert.equal((await miembro.hacer('reagendar', { ...a, ini: fechas.ini, fin: '2020-02-01T10:00:00Z' })).status, 200);
  r = await miembro.hacer('fechas', { ...a, ...fechas });
  assert.equal(r.entornos[0].proyectos[0].acts[0].historial.length, 2);
  assert.equal((await miembro.hacer('estado', { ...a, estado: 'COMPLETADA' })).status, 200);
  assert.equal((await miembro.hacer('reagendar', { ...a, ...fechas })).status, 400);
  assert.equal((await lider.hacer('equipo', { ...x, proyectoId, miembros: [lider.id] })).status, 400);
  assert.equal((await lider.hacer('resp', { ...a, resp: lider.id })).status, 200);
  assert.equal((await lider.hacer('equipo', { ...x, proyectoId, miembros: [lider.id] })).status, 200);
  assert.equal((await lider.hacer('resp', { ...a, actividadId: 'no', resp: lider.id })).status, 404);
  assert.equal((await lider.hacer('inventada', x)).status, 400);
  assert.equal((await lider.hacer('constructor', x)).status, 400);
  await ajeno.hacer('ejemplo', {});
  assert.equal((await ajeno('estado')).entornos.length, 1);
});

test('panel: avance, conteo por estado y vencidas', () => {
  const p = reglas.calcularPanel([
    { estado: 'COMPLETADA', fin: '2000-01-01' }, { estado: 'PENDIENTE', fin: '2000-01-01' },
    { estado: 'EN_PROGRESO', fin: '2999-01-01' }, { estado: 'COMPLETADA', fin: '2999-01-01' }]);
  assert.equal(p.avance, 50);
  assert.equal(p.vencidas.length, 1);
  assert.deepEqual(p.por, { PENDIENTE: 1, EN_PROGRESO: 1, COMPLETADA: 2 });
  assert.equal(reglas.calcularPanel([]).avance, 0);
});
