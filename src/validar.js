const { rango } = require('../public/js/reglas');

class Fallo extends Error {
  constructor(mensaje, status = 400) { super(mensaje); this.status = status; }
}
const exigir = (condicion, mensaje, status) => { if (!condicion) throw new Fallo(mensaje, status); };
function texto(valor, max, obligatorio = true) {
  exigir(valor === undefined || valor === null || typeof valor === 'string', 'Dato no válido');
  const t = (valor || '').trim();
  exigir(!obligatorio || t, 'Falta llenar campo');
  exigir(t.length <= max, `El texto supera los ${max} caracteres`);
  return t;
}
function fechas(ini, fin) {
  const r = rango(ini, fin);
  exigir(!r.error, r.error);
  return r;
}
function foto(valor) {
  const f = valor || '';
  exigir(typeof f === 'string' && f.length <= 200000, 'La foto es demasiado grande');
  exigir(!f || /^https?:\/\/\S{1,2000}$/i.test(f) || /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(f), 'La foto no es válida');
  return f;
}
module.exports = { Fallo, exigir, texto, fechas, foto };
