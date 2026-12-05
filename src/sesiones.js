/* Sesiones con expiración por inactividad. */
const crypto = require('node:crypto');

const INACTIVIDAD_MS = 30 * 60 * 1000;
const huella = (token) => crypto.createHash('sha256').update(token).digest('hex');

function crearSesiones(db, ahora = Date.now) {
  return {
    abrir(userId) {
      const token = crypto.randomBytes(32).toString('hex');
      db.crearSesion(huella(token), userId, ahora() + INACTIVIDAD_MS);
      return token;
    },
    // renovar=false permite consultar sin contar como actividad.
    validar(token, renovar = true) {
      if (!token) return null;
      const s = db.sesion(huella(token));
      if (!s) return null;
      if (s.expira <= ahora()) { db.borrarSesion(huella(token)); return null; }
      if (renovar) db.renovarSesion(huella(token), ahora() + INACTIVIDAD_MS);
      return s.userId;
    },
    cerrar(token) { if (token) db.borrarSesion(huella(token)); },
  };
}
module.exports = { crearSesiones, INACTIVIDAD_MS };
