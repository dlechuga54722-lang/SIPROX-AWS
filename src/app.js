const path = require('node:path');
const express = require('express');
const { crearSesiones } = require('./sesiones');
const { crearCuentas } = require('./cuentas');
const { ejecutar, estadoDe } = require('./entornos');
const { Fallo } = require('./validar');

const COOKIE = 'siprox_session';

function crearApp(db, { costo = 12, seguro = false, ahora = Date.now } = {}) {
  const app = express();
  const sesiones = crearSesiones(db, ahora);
  const cuentas = crearCuentas(db, costo);
  const opciones = { httpOnly: true, sameSite: 'strict', secure: seguro, path: '/' };
  const token = (req) => (req.headers.cookie || '').split(';').map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  const conSesion = (req, res, next) => {
    req.userId = sesiones.validar(token(req));
    if (!req.userId) return res.status(401).json({ error: 'La sesión expiró. Inicia sesión de nuevo.' });
    return next();
  };
  const entrar = (res, userId, status = 200) => {
    res.cookie(COOKIE, sesiones.abrir(userId), opciones);
    res.status(status).json(estadoDe(db, userId));
  };
  const ruta = (fn) => async (req, res, next) => { try { await fn(req, res); } catch (error) { next(error); } };

  app.disable('x-powered-by');
  app.use('/api', express.json({ limit: '300kb' }));
  app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); req.body ||= {}; next(); });

  app.post('/api/registro', ruta(async (req, res) => entrar(res, await cuentas.registrar(req.body), 201)));
  app.post('/api/login', ruta(async (req, res) => entrar(res, await cuentas.autenticar(req.body))));
  app.post('/api/logout', (req, res) => {
    sesiones.cerrar(token(req));
    res.clearCookie(COOKIE, opciones).sendStatus(204);
  });
  // Consulta si la sesión sigue viva, sin renovarla.
  app.get('/api/sesion', (req, res) => res.sendStatus(sesiones.validar(token(req), false) ? 204 : 401));
  app.post('/api/actividad-usuario', conSesion, (req, res) => res.sendStatus(204));
  app.get('/api/estado', conSesion, (req, res) => res.json(estadoDe(db, req.userId)));
  app.post('/api/accion', conSesion, ruta(async (req, res) => {
    const { tipo, datos } = req.body;
    let creado;
    if (tipo === 'perfil') cuentas.editarPerfil(req.userId, datos || {});
    else creado = ejecutar(db, req.userId, tipo, datos || {});
    res.json({ ...estadoDe(db, req.userId), creado });
  }));

  app.use(express.static(path.join(__dirname, '..', 'public')));
  app.use((error, req, res, next) => {
    if (error instanceof Fallo) return res.status(error.status).json({ error: error.message });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'La solicitud es demasiado grande' });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Solicitud no válida' });
    console.error(error.name, error.code || ''); // sin datos de la solicitud: nunca contraseñas en logs
    return res.status(500).json({ error: 'Error interno del servidor' });
  });
  return app;
}
module.exports = { crearApp };
