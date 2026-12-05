const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { validEmail, validPassword } = require('../public/js/reglas');
const { Fallo, exigir, texto, foto } = require('./validar');

function crearCuentas(db, costo = 12) {
  const relleno = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), costo);
  const normalizar = (c) => (typeof c === 'string' ? c.trim().toLowerCase() : '');
  return {
    async registrar({ nombre, correo, password } = {}) {
      const mail = normalizar(correo), limpio = texto(nombre, 100);
      exigir(validEmail(mail), 'El correo no es válido');
      exigir(validPassword(password), 'La contraseña debe tener 8+ caracteres, una mayúscula y un número (máximo 72 bytes)');
      exigir(!db.usuarioPorCorreo(mail), 'Este correo ya está registrado', 409);
      const usuario = { id: crypto.randomUUID(), nombre: limpio, correo: mail, password_hash: await bcrypt.hash(password, costo) };
      try { db.crearUsuario(usuario); } catch (error) {
        if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') throw new Fallo('Este correo ya está registrado', 409);
        throw error;
      }
      return usuario.id;
    },
    async autenticar({ correo, password } = {}) {
      const u = db.usuarioPorCorreo(normalizar(correo));
      const coincide = await bcrypt.compare(typeof password === 'string' ? password : '', u ? u.password_hash : relleno);
      exigir(u && coincide, 'Credenciales incorrectas', 401);
      return u.id;
    },
    editarPerfil(id, d) {
      db.actualizarPerfil({ id, nombre: texto(d.nombre, 100), cargo: texto(d.cargo, 80, false), foto: foto(d.foto) });
    },
  };
}
module.exports = { crearCuentas };
