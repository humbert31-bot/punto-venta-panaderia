// 1. IP FIJA DE TU SERVIDOR (El cerebro de la red)
const host = '10.2.2.10'; 

// 2. Credenciales y puerto
const credenciales = 'admin:319420@'; 
const puerto = '5984';

// 3. Unión de todo para formar la dirección
const COUCHDB_URL = `http://${credenciales}${host}:${puerto}`;

// 4. Tus bases de datos por sucursal
const BD_AJACUBA = 'inventario_ajacuba';
const BD_TETEPANGO = 'inventario_tetepango';

// 4. Leemos qué sucursal eligió el usuario en este equipo
const sucursalActiva = localStorage.getItem('sucursal_activa');

let dbName = 'bd_temporal_init'; 
let remoteDBUrl = null;

if (sucursalActiva === 'ajacuba') {
  dbName = BD_AJACUBA;
  remoteDBUrl = `${COUCHDB_URL}/${BD_AJACUBA}`;
} else if (sucursalActiva === 'tetepango') {
  dbName = BD_TETEPANGO;
  remoteDBUrl = `${COUCHDB_URL}/${BD_TETEPANGO}`;
}

// 5. Inicializamos la base de datos local (usando tu método window.PouchDB)
export const db = new window.PouchDB(dbName);

// 👇 CORRECCIÓN: Usamos un objeto constante para que Vite no colapse 👇
export const estadoBD = { sincronizacion: 'sincronizado' }; 

// 6. Si hay una sucursal elegida, activamos la Sincronización
if (remoteDBUrl) {
  db.sync(remoteDBUrl, {
    live: true,
    retry: true
  })
  .on('active', function () {
    estadoBD.sincronizacion = 'sincronizando';
  })
  .on('paused', function (err) {
    if (err) {
      estadoBD.sincronizacion = 'pendiente'; 
    } else {
      estadoBD.sincronizacion = 'sincronizado'; 
    }
  })
  .on('error', function (err) {
    estadoBD.sincronizacion = 'pendiente';
    console.error('Error CouchDB:', err);
  });

  db.changes({ since: 'now', live: true }).on('change', () => {
    if (!navigator.onLine) {
      estadoBD.sincronizacion = 'pendiente';
    }
  });
}

// 7. Función global para cambiar de sucursal
export const cambiarSucursalDB = (nuevaSucursal) => {
  localStorage.setItem('sucursal_activa', nuevaSucursal);
  localStorage.removeItem('sesion_pdv'); // Cerramos sesión por seguridad
  window.dispatchEvent(new Event('storage')); // Aviso a React (PWA)
  window.location.href = '/'; // Redirección limpia
};