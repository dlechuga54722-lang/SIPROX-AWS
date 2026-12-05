/* Acciones de cada formulario. */
async function leerImagen(archivo) {
  if (!archivo) return null;
  const formatos = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
  if (!formatos.includes(archivo.type)) throw new Error('La foto debe ser PNG, JPG, WebP o GIF');
  if (archivo.size > 2 * 1024 * 1024) throw new Error('La foto no debe superar los 2 MB');
  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, 256 / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.max(1, Math.round(imagen.width * escala));
  lienzo.height = Math.max(1, Math.round(imagen.height * escala));
  lienzo.getContext('2d').drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  return lienzo.toDataURL('image/jpeg', 0.85);
}

// Cada manejador devuelve un mensaje de error (texto) o null si todo salió bien.
const formularios = {
  async login(d) {
    aplicar(await api('login', { correo: d.correo, password: d.password }));
    tocar(); ir('entornos');
  },
  async registro(d) {
    aplicar(await api('registro', { nombre: d.nombre, correo: d.correo, password: d.password }));
    tocar(); ir('entornos');
  },
  async perfil(d) {
    const archivo = d.fotoArchivo && d.fotoArchivo.size ? await leerImagen(d.fotoArchivo) : null;
    const foto = d.quitarFoto ? '' : archivo || d.fotoUrl.trim() || yo().foto || '';
    await accion('perfil', { nombre: d.nombre, cargo: d.cargo, foto });
    hecho('Perfil actualizado');
  },
  async entorno(d) {
    const roles = d.miembroRoles || [];
    const miembros = (d.miembroUsuarios || []).map((userId, i) => ({ userId, rol: roles[i] })).filter((m) => m.userId);
    const r = await accion('entorno', { nombre: d.nombre, descripcion: d.descripcion, tipo: d.tipo, miembros });
    tocar(); ir('entorno', r.creado);
  },
  async actividad(d) {
    const { e, p } = buscarProyecto(ui.id);
    await accion('actividad', { ...d, entornoId: e.id, proyectoId: p.id });
    hecho('Actividad creada');
  },
  async gestion(d) {
    const datos = { ...d, entornoId: ui.id };
    if (d.accion === 'equipo') { datos.proyectoId = d.equipoProyectoId; datos.miembros = d.equipoMiembros; }
    await accion(d.accion, datos);
    hecho({ proyecto: 'Proyecto creado', miembro: 'Miembro agregado', actividad: 'Actividad creada', equipo: 'Equipo del proyecto actualizado' }[d.accion]);
  },
  async fechas(d) {
    const { e, a } = buscarActividad(ui.id);
    await accion('fechas', { ini: d.ini, fin: d.fin, entornoId: e.id, actividadId: a.id });
    hecho('Fechas actualizadas');
  },
  async detalle(d) {
    const { e, a } = buscarActividad(ui.id);
    await accion('detalle', { detalle: d.detalle, entornoId: e.id, actividadId: a.id });
    hecho('Detalle guardado');
  },
  async reagendar(d) {
    const { e } = buscarActividad(d.actividadId);
    await accion('reagendar', { ini: d.ini, fin: d.fin, entornoId: e.id, actividadId: d.actividadId });
    if (ui.detalle) { ui.detalle.editandoId = d.actividadId; ui.detalle.mensaje = 'Tarea reagendada correctamente'; }
    tocar(); render();
  },
};

