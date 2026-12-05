/* Comunicación con el servidor y control de inactividad. */
let ultimoAviso = 0;

async function api(ruta, cuerpo) {
  let r;
  try {
    r = await fetch(`/api/${ruta}`, {
      method: cuerpo ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json' },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
  } catch { throw new Error('No se pudo conectar con el servidor'); }
  const datos = r.status === 204 ? {} : await r.json().catch(() => ({}));
  if (!r.ok) {
    const error = new Error(datos.error || 'No se pudo completar la operación');
    error.status = r.status;
    if (r.status === 401 && ruta !== 'login' && db.sesion) cerrarLocal(error.message);
    throw error;
  }
  return datos;
}

function cerrarLocal(aviso) {
  db = vacio();
  ui = { vista: 'login', tab: 'panel', flash: aviso || null };
  render();
}

// Escribir o hacer clic cuenta como actividad (se avisa como máximo una vez por minuto).
['click', 'keydown'].forEach((tipo) => document.addEventListener(tipo, () => {
  if (!db.sesion || Date.now() - ultimoAviso < 60000) return;
  ultimoAviso = Date.now();
  api('actividad-usuario', {}).catch(() => {});
}));
setInterval(() => {
  if (db.sesion) api('sesion').catch(() => {});
}, 30000);
