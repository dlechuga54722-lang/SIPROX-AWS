const Database = require('better-sqlite3');

function abrir(archivo) {
  const db = new Database(archivo);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, nombre TEXT NOT NULL, correo TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL, cargo TEXT NOT NULL DEFAULT '', foto TEXT NOT NULL DEFAULT '');
    CREATE TABLE IF NOT EXISTS entornos (id TEXT PRIMARY KEY, datos TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sesiones (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, expira INTEGER NOT NULL);
  `);
  const q = (sql) => db.prepare(sql);
  return {
    cerrar: () => db.close(),
    usuarioPorCorreo: (correo) => q('SELECT * FROM users WHERE correo = ?').get(correo),
    usuarioPorId: (id) => q('SELECT id, nombre, correo, cargo, foto FROM users WHERE id = ?').get(id),
    usuarios: () => q('SELECT id, nombre, correo, cargo FROM users ORDER BY nombre').all(),
    crearUsuario: (u) => q('INSERT INTO users (id, nombre, correo, password_hash) VALUES (@id, @nombre, @correo, @password_hash)').run(u),
    actualizarPerfil: (u) => q('UPDATE users SET nombre = @nombre, cargo = @cargo, foto = @foto WHERE id = @id').run(u),
    entorno: (id) => { const f = q('SELECT datos FROM entornos WHERE id = ?').get(id); return f && JSON.parse(f.datos); },
    entornos: () => q('SELECT datos FROM entornos ORDER BY rowid').all().map((f) => JSON.parse(f.datos)),
    guardarEntorno: (e) => q('INSERT INTO entornos (id, datos) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET datos = excluded.datos').run(e.id, JSON.stringify(e)),
    crearSesion: (token, userId, expira) => q('INSERT INTO sesiones VALUES (?, ?, ?)').run(token, userId, expira),
    sesion: (token) => q('SELECT user_id AS userId, expira FROM sesiones WHERE token = ?').get(token),
    renovarSesion: (token, expira) => q('UPDATE sesiones SET expira = ? WHERE token = ?').run(expira, token),
    borrarSesion: (token) => q('DELETE FROM sesiones WHERE token = ?').run(token),
  };
}
module.exports = { abrir };
