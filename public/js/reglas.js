/* Reglas de negocio compartidas por el navegador y el servidor. */
(function (raiz, fabrica) {
  const reglas = fabrica();
  if (typeof module === 'object') module.exports = reglas;
  else Object.assign(raiz, reglas);
}(this, () => {
  const ESTADOS = { PENDIENTE: 'Pendiente', EN_PROGRESO: 'En progreso', COMPLETADA: 'Cumplida' };
  const ROLES = { MIEMBRO: 'Miembro', LIDER: 'Líder', ADMIN: 'Administrador' };
  const NIVEL = { MIEMBRO: 0, LIDER: 1, ADMIN: 2 };

  // usuarioId: quién actúa. e: entorno. a: actividad (opcional).
  function permite(usuarioId, accion, e, a) {
    const m = e.miembros.find((x) => x.userId === usuarioId);
    if (!m) return false;
    const n = NIVEL[m.rol], responsable = !!a && a.resp === usuarioId;
    switch (accion) {
      case 'ver': return true;
      case 'crear': case 'agregar': case 'asignar': return n >= 1;
      case 'rol': return n >= 2;
      case 'editar': return n >= 1 || responsable;
      case 'estado': return responsable;
      default: return false;
    }
  }
  const vencida = (a, ahora = Date.now()) => a.estado !== 'COMPLETADA' && new Date(a.fin).getTime() < ahora;
  function calcularPanel(acts, ahora = Date.now()) {
    const por = { PENDIENTE: 0, EN_PROGRESO: 0, COMPLETADA: 0 };
    acts.forEach((a) => { por[a.estado]++; });
    const avance = acts.length ? Math.round((por.COMPLETADA / acts.length) * 100) : 0;
    return { total: acts.length, por, vencidas: acts.filter((a) => vencida(a, ahora)), avance };
  }
  function rango(ini, fin) {
    const i = new Date(ini), f = new Date(fin);
    if (!ini || !fin || isNaN(i) || isNaN(f)) return { error: 'Fechas inválidas' };
    if (f <= i) return { error: 'La fecha de fin debe ser posterior a la de inicio' };
    return { ini: i.toISOString(), fin: f.toISOString() };
  }
  const validEmail = (c) => typeof c === 'string' && c.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);
  const validPassword = (p) => typeof p === 'string' && p.length >= 8 && /[A-Z]/.test(p) && /[0-9]/.test(p)
    && new TextEncoder().encode(p).length <= 72;

  return { ESTADOS, ROLES, NIVEL, permite, vencida, calcularPanel, rango, validEmail, validPassword };
}));
