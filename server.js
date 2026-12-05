const fs = require('node:fs');
const path = require('node:path');
const { abrir } = require('./src/db');
const { crearApp } = require('./src/app');

const carpeta = process.env.SIPROX_DATOS || path.join(__dirname, 'data');
fs.mkdirSync(carpeta, { recursive: true });
const app = crearApp(abrir(path.join(carpeta, 'siprox.sqlite')), { seguro: process.env.HTTPS === '1' });
const puerto = Number(process.env.PORT) || 3000;
app.listen(puerto, () => console.log(`SIPROX disponible en el puerto ${puerto}`));
