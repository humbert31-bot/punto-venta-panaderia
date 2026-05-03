import React, { useState, useEffect, useRef } from 'react';
import { db } from '../db.js';

export const Configuracion = ({ subVistaConfiguracion, setSubVistaConfiguracion, showToast }) => {

  // ==========================================
  // ESTADOS Y BASE DE DATOS
  // ==========================================
  // --- Cajeros ---
  const [cajeros, setCajeros] = useState([]);
  const [busquedaCajero, setBusquedaCajero] = useState('');
  const [cajeroSeleccionado, setCajeroSeleccionado] = useState(null);
  const [modoEdicion, setModoEdicion] = useState(false);
  const [formCajero, setFormCajero] = useState({ _id: '', _rev: '', usuario: '', clave: '', nombre: '', permisos: {} });
  const [modalEliminarCajero, setModalEliminarCajero] = useState(false);

  // --- Configuración General (Logo y Ticket) ---
  const [configGlobal, setConfigGlobal] = useState({
    _id: 'configuracion_general',
    logoBase64: '',
    ticket: {
      linea1: 'Mi Negocio',
      linea2: 'Dirección 123 Col. Centro',
      linea3: 'Tel: (555) 123 4567',
      pie1: '¡Gracias por su preferencia!',
      pie2: 'Vuelva pronto',
      espacioArriba: 0,
      espacioAbajo: 3
    }
  });

  // --- Cajón de Dinero USB ---
  const [cajonConectado, setCajonConectado] = useState(false);
  const [puertoCajon, setPuertoCajon] = useState(null);

  // --- NUEVO: BASE DE DATOS CSV ---
  const [cargandoImportacion, setCargandoImportacion] = useState(false);
  const inputFileRef = useRef(null);

  // Cargar configuración global al iniciar
  const cargarConfigGlobal = async () => {
    try {
      const configDB = await db.get('configuracion_general');
      setConfigGlobal(configDB);
    } catch (error) {
      if (error.status === 404) {
        await db.put(configGlobal);
      }
    }
  };

  const guardarConfigGlobal = async (e) => {
    if (e) e.preventDefault();
    try {
      let revActual = null;
      try {
        const configDB = await db.get('configuracion_general');
        revActual = configDB._rev;
      } catch (err) { }

      const documentoAGuardar = {
        ...configGlobal,
        _id: 'configuracion_general'
      };

      if (revActual) {
        documentoAGuardar._rev = revActual;
      }

      const respuesta = await db.put(documentoAGuardar);
      setConfigGlobal({ ...documentoAGuardar, _rev: respuesta.rev });

      if (showToast) showToast("Configuración guardada con éxito", "success");
    } catch (error) {
      if (showToast) showToast("Error al guardar la configuración.", "error");
      console.error(error);
    }
  };

  // Manejo de la imagen del Logotipo
  const handleLogoUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setConfigGlobal({ ...configGlobal, logoBase64: reader.result });
      };
      reader.readAsDataURL(file);
    }
  };

  // Cargar Cajeros
  const cargarCajeros = async () => {
    try {
      const result = await db.allDocs({ include_docs: true });
      const cajerosDB = result.rows.map(r => r.doc).filter(d => d.tipo === 'cajero');
      if (cajerosDB.length > 0) {
        setCajeros(cajerosDB);
        if (!cajeroSeleccionado) setCajeroSeleccionado(cajerosDB[0]);
      } else {
        const adminPorDefecto = {
          _id: 'cajero_admin', tipo: 'cajero', usuario: 'admin', clave: 'admin123', nombre: 'Administrador de la Tienda',
          permisos: { v_cobrar: true, v_comun: true, v_entradas: true, v_salidas: true, v_descuentos: true, v_borrar_item: true, v_cancelar: true, p_crear: true, p_modificar: true, p_eliminar: true, i_agregar: true, i_ajustar: true, i_bajos: true, i_reporte_inv: true, i_reporte_mov: true, o_configuracion: true, o_corte: true, o_relevo: true }
        };
        setCajeros([adminPorDefecto]);
        setCajeroSeleccionado(adminPorDefecto);
        await db.put(adminPorDefecto);
      }
    } catch (error) { }
  };

  useEffect(() => {
    if (subVistaConfiguracion === 'cajeros') cargarCajeros();
    if (subVistaConfiguracion === 'logotipo' || subVistaConfiguracion === 'ticket') cargarConfigGlobal();
  }, [subVistaConfiguracion]);

  // Forzar menú principal al entrar a configuración
  useEffect(() => {
    setSubVistaConfiguracion('menu');
  }, []);

  // Funciones Cajeros
  const iniciarNuevoCajero = () => { setModoEdicion(true); setCajeroSeleccionado(null); setFormCajero({ _id: '', _rev: '', usuario: '', clave: '', nombre: '', permisos: { v_cobrar: true, v_comun: false, v_entradas: false, v_salidas: false, v_descuentos: false, v_borrar_item: false, v_cancelar: false, p_crear: false, p_modificar: false, p_eliminar: false, i_agregar: false, i_ajustar: false, i_bajos: false, i_reporte_inv: false, i_reporte_mov: false, o_configuracion: false, o_corte: false, o_relevo: false } }); };
  const iniciarEdicionCajero = () => { if (!cajeroSeleccionado) return; setModoEdicion(true); setFormCajero({ ...cajeroSeleccionado }); };
  const verDetalleCajero = (cajero) => { setCajeroSeleccionado(cajero); setModoEdicion(false); };
  const handleCheckboxChange = (permiso) => { if (!modoEdicion) return; setFormCajero({ ...formCajero, permisos: { ...formCajero.permisos, [permiso]: !formCajero.permisos[permiso] } }); };

  const guardarCajeroBD = async () => {
    if (!formCajero.usuario.trim() || !formCajero.clave.trim() || !formCajero.nombre.trim()) { if (showToast) showToast("Llena Usuario, Clave y Nombre.", "error"); return; }
    try {
      const isNew = !formCajero._id;
      const cajeroDoc = { ...formCajero, _id: isNew ? `cajero_${new Date().getTime()}` : formCajero._id, tipo: 'cajero', usuario: formCajero.usuario.toLowerCase().trim() };

      const respuesta = await db.put(cajeroDoc);
      cajeroDoc._rev = respuesta.rev;

      if (showToast) showToast(`Cajero ${isNew ? 'creado' : 'actualizado'} con éxito.`, "success");
      setModoEdicion(false);
      await cargarCajeros();
      setCajeroSeleccionado(cajeroDoc);
    } catch (error) {
      if (error.status === 409 && showToast) {
        showToast("Conflicto al guardar. Actualizando datos...", "error");
        await cargarCajeros();
      }
    }
  };

  const eliminarCajeroBD = () => {
    if (!cajeroSeleccionado) return;
    if (cajeroSeleccionado.usuario === 'admin') {
      if (showToast) showToast("No puedes eliminar al administrador principal.", "error");
      return;
    }
    setModalEliminarCajero(true);
  };

  const ejecutarEliminarCajero = async () => {
    try {
      await db.remove(cajeroSeleccionado);
      if (showToast) showToast("Cajero eliminado.", "success");
      setCajeroSeleccionado(null);
      cargarCajeros();
      setModalEliminarCajero(false);
    } catch (error) {
      if (showToast) showToast("Error al eliminar cajero.", "error");
    }
  };

  // Funciones del Cajón USB
  const emparejarCajonUSB = async () => {
    try {
      const port = await navigator.serial.requestPort();
      setPuertoCajon(port);
      setCajonConectado(true);
      if (showToast) showToast("Cajón enlazado correctamente.", "success");
    } catch (error) {
      console.error("Error al enlazar:", error);
      if (showToast) showToast("Se canceló la conexión.", "error");
    }
  };

  const probarDisparadorCajon = async () => {
    if (!puertoCajon) {
      if (showToast) showToast("Primero debes enlazar el cajón.", "error");
      return;
    }
    try {
      await puertoCajon.open({ baudRate: 9600 });
      const writer = puertoCajon.writable.getWriter();
      const data = new Uint8Array([27, 112, 0, 25, 250]);
      await writer.write(data);
      writer.releaseLock();
      await puertoCajon.close();
      if (showToast) showToast("¡Señal enviada! El cajón debió abrirse.", "success");
    } catch (error) {
      console.error("Fallo al enviar señal:", error);
      if (showToast) showToast("Error al comunicar con el cajón. Revisa el cable.", "error");
      try { await puertoCajon.close(); } catch (e) { }
    }
  };

  // ==========================================
  // FUNCIONES DE IMPORTAR/EXPORTAR CSV (ELEVENTA)
  // ==========================================
  
  // Analizador (Parser) nativo de CSV a prueba de fallos
  const parseCSV = (str) => {
    const arr = [];
    let quote = false;
    let col = 0, row = 0;
    for (let c = 0; c < str.length; c++) {
        let cc = str[c], nc = str[c+1];
        arr[row] = arr[row] || [];
        arr[row][col] = arr[row][col] || '';
        if (cc === '"' && quote && nc === '"') { arr[row][col] += cc; ++c; continue; }
        if (cc === '"') { quote = !quote; continue; }
        if (cc === ',' && !quote) { ++col; continue; }
        if (cc === '\r' && nc === '\n' && !quote) { ++row; col = 0; ++c; continue; }
        if (cc === '\n' && !quote) { ++row; col = 0; continue; }
        if (cc === '\r' && !quote) { ++row; col = 0; continue; }
        arr[row][col] += cc;
    }
    return arr;
  };

  const descargarPlantilla = () => {
    const csv = "CODIGO,DESCRIPCION,SE_VENDE,PRECIO_COSTO,PRECIO_VENTA,PRECIO_MAYOREO,CANTIDAD_ACTUAL\nEJEMPLO01,Gansito 50g,UNIDAD,12.50,18.00,16.00,50\nEJEMPLO02,Frijol Negro Peruano,GRANEL,25.00,35.00,32.00,100";
    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: 'text/csv;charset=utf-8;' }); // BOM para Excel
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Plantilla_Importacion_Productos.csv`;
    a.click();
    URL.revokeObjectURL(url);
    if (showToast) showToast("Plantilla descargada.", "success");
  };

  const exportarBaseDatos = async () => {
    try {
        const result = await db.allDocs({ include_docs: true });
        const productos = result.rows.map(r => r.doc).filter(d => d.tipo === 'producto');
        
        if (productos.length === 0) {
            if (showToast) showToast("No hay productos en la base de datos para exportar.", "error");
            return;
        }

        let csv = "CODIGO,DESCRIPCION,SE_VENDE,PRECIO_COSTO,PRECIO_VENTA,PRECIO_MAYOREO,CANTIDAD_ACTUAL\n";
        
        productos.forEach(p => {
            const desc = p.descripcion ? p.descripcion.replace(/"/g, '""') : '';
            const seVende = p.a_granel ? 'GRANEL' : 'UNIDAD';
            csv += `"${p._id}","${desc}","${seVende}",${p.costo || 0},${p.precio || 0},${p.precio_mayoreo || 0},${p.existencia || 0}\n`;
        });

        const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        const hoy = new Date().toISOString().split('T')[0];
        a.download = `Copia_BaseDatos_${hoy}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        if (showToast) showToast("Base de datos exportada con éxito.", "success");
    } catch (error) {
        if (showToast) showToast("Error al exportar la base de datos.", "error");
    }
  };

  const handleImportarCVS = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setCargandoImportacion(true);
    const reader = new FileReader();
    reader.onload = async (evt) => {
        try {
            const text = evt.target.result;
            const rows = parseCSV(text);
            
            if (rows.length < 2) {
                if (showToast) showToast("El archivo está vacío o no tiene el formato correcto.", "error");
                setCargandoImportacion(false);
                return;
            }

            // Descargar actuales para proteger el _rev
            const result = await db.allDocs({ include_docs: true });
            const currentDocs = {};
            result.rows.forEach(r => {
                if (r.doc.tipo === 'producto') {
                    currentDocs[r.id.toUpperCase()] = r.doc;
                }
            });

            const docsToSave = [];
            let importados = 0;
            let actualizados = 0;

            for (let i = 1; i < rows.length; i++) {
                const cols = rows[i];
                if (cols.length < 7 || !cols[0] || !cols[0].trim()) continue;

                const codigo = cols[0].trim().toUpperCase();
                const desc = cols[1].trim();
                const seVende = cols[2].trim().toUpperCase();
                const costo = parseFloat(cols[3]) || 0;
                const precio = parseFloat(cols[4]) || 0;
                const mayoreo = parseFloat(cols[5]) || 0;
                const a_granel = seVende === 'GRANEL';
                const existencia = a_granel ? parseFloat(cols[6]) || 0 : parseInt(cols[6]) || 0;

                const existingDoc = currentDocs[codigo];
                
                const newDoc = {
                    _id: codigo,
                    descripcion: desc,
                    precio: precio,
                    costo: costo,
                    precio_mayoreo: mayoreo,
                    existencia: existencia,
                    a_granel: a_granel,
                    tipo: 'producto'
                };

                if (existingDoc) {
                    newDoc._rev = existingDoc._rev;
                    actualizados++;
                } else {
                    importados++;
                }

                docsToSave.push(newDoc);
            }

            if (docsToSave.length > 0) {
                await db.bulkDocs(docsToSave);
                if (showToast) showToast(`¡Éxito! ${importados} nuevos y ${actualizados} actualizados.`, "success");
            } else {
                if (showToast) showToast("No se encontró ningún producto válido para importar.", "error");
            }

        } catch (error) {
            console.error(error);
            if (showToast) showToast("Error crítico al importar el archivo.", "error");
        } finally {
            setCargandoImportacion(false);
            if (inputFileRef.current) inputFileRef.current.value = ''; // Resetear el input
        }
    };
    reader.readAsText(file, 'UTF-8');
  };

  return (
    <div className="flex-1 flex flex-col bg-white min-h-0 relative overflow-hidden font-sans">
      {/* HEADER GENERAL FLUENT */}
      <div className="bg-cyan-600 text-white font-semibold px-3 py-0 text-lg shadow-sm flex-none shrink-0 flex items-center gap-2">
        <span></span> Configuración del Sistema
      </div>

      {/* BARRA DE NAVEGACIÓN SUPERIOR FLUENT */}
      <div className="bg-[#f3f2f1] border-b border-gray-200 flex-none flex p-2 gap-2 shrink-0">
        <button onClick={() => setSubVistaConfiguracion('menu')} className={`bg-white border ${subVistaConfiguracion === 'menu' ? 'border-[#0f6cbd] shadow-sm text-[#0f6cbd]' : 'border-gray-300 shadow-sm text-gray-800'} px-4 py-1.5 text-[13px] font-semibold flex items-center gap-2 hover:bg-gray-50 rounded-md outline-none transition-none focus:outline-2 focus:outline-[#0f6cbd]`}>
          <span>🏠</span> Mostrar todas las opciones
        </button>
      </div>

      {/* ========================================================= */}
      {/* MENÚ PRINCIPAL */}
      {/* ========================================================= */}
      {subVistaConfiguracion === 'menu' && (
        <div className="flex-1 bg-[#faf9f8] overflow-y-auto p-8 min-h-0">
          <h3 className="font-semibold text-gray-900 text-lg mb-6">Opciones de Sistema y Dispositivos</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            
            <div onClick={() => setSubVistaConfiguracion('basededatos')} className="flex flex-col items-center bg-white cursor-pointer hover:bg-gray-50 p-6 border border-gray-200 shadow-sm hover:shadow-md rounded-md transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
              <span className="text-4xl mb-3">💾</span>
              <span className="text-[14px] text-center text-gray-900 font-semibold">Base de Datos</span>
            </div>

            <div onClick={() => setSubVistaConfiguracion('cajeros')} className="flex flex-col items-center bg-white cursor-pointer hover:bg-gray-50 p-6 border border-gray-200 shadow-sm hover:shadow-md rounded-md transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
              <span className="text-4xl mb-3">🧑‍💼</span>
              <span className="text-[14px] text-center text-gray-900 font-semibold">Cajeros</span>
            </div>
            <div onClick={() => setSubVistaConfiguracion('logotipo')} className="flex flex-col items-center bg-white cursor-pointer hover:bg-gray-50 p-6 border border-gray-200 shadow-sm hover:shadow-md rounded-md transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
              <span className="text-4xl mb-3">🖼️</span>
              <span className="text-[14px] text-center text-gray-900 font-semibold">Logotipo del Programa</span>
            </div>
            <div onClick={() => setSubVistaConfiguracion('ticket')} className="flex flex-col items-center bg-white cursor-pointer hover:bg-gray-50 p-6 border border-gray-200 shadow-sm hover:shadow-md rounded-md transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
              <span className="text-4xl mb-3">🧾</span>
              <span className="text-[14px] text-center text-gray-900 font-semibold">Ticket</span>
            </div>
            <div onClick={() => setSubVistaConfiguracion('impresora')} className="flex flex-col items-center bg-white cursor-pointer hover:bg-gray-50 p-6 border border-gray-200 shadow-sm hover:shadow-md rounded-md transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
              <span className="text-4xl mb-3">🖨️</span>
              <span className="text-[14px] text-center text-gray-900 font-semibold">Impresora de Tickets</span>
            </div>
            <div onClick={() => setSubVistaConfiguracion('lector')} className="flex flex-col items-center bg-white cursor-pointer hover:bg-gray-50 p-6 border border-gray-200 shadow-sm hover:shadow-md rounded-md transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
              <span className="text-4xl mb-3">🔦</span>
              <span className="text-[14px] text-center text-gray-900 font-semibold">Lector de Códigos</span>
            </div>
            <div onClick={() => setSubVistaConfiguracion('cajon')} className="flex flex-col items-center bg-white cursor-pointer hover:bg-gray-50 p-6 border border-gray-200 shadow-sm hover:shadow-md rounded-md transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
              <span className="text-4xl mb-3">🗃️</span>
              <span className="text-[14px] text-center text-gray-900 font-semibold">Cajón de Dinero</span>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* PANTALLA: BASE DE DATOS (NUEVO) */}
      {/* ========================================================= */}
      {subVistaConfiguracion === 'basededatos' && (
        <div className="flex-1 p-8 flex flex-col bg-[#faf9f8] overflow-y-auto">
          <h2 className="text-gray-900 font-semibold text-xl mb-6">Importar / Exportar Base de Datos</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-[800px]">
            
            {/* Card Exportar */}
            <div className="bg-white p-6 border border-gray-200 shadow-sm rounded-md flex flex-col items-center text-center">
               <div className="text-5xl mb-4 text-[#107c10]">📤</div>
               <h3 className="font-semibold text-gray-900 text-[16px] mb-2">Exportar Productos</h3>
               <p className="text-[13px] text-gray-600 mb-6 flex-1">Descarga una copia de seguridad de todos tus productos en formato CSV compatible con Excel.</p>
               <button onClick={exportarBaseDatos} className="w-full py-2 bg-white border border-gray-300 text-gray-800 font-semibold rounded-md shadow-sm hover:bg-gray-50 outline-none focus:ring-2 focus:ring-[#0f6cbd] flex items-center justify-center gap-2">
                  <span className="text-[#107c10]">📗</span> Descargar Copia
               </button>
            </div>

            {/* Card Importar */}
            <div className="bg-white p-6 border border-gray-200 shadow-sm rounded-md flex flex-col items-center text-center">
               <div className="text-5xl mb-4 text-[#0f6cbd]">📥</div>
               <h3 className="font-semibold text-gray-900 text-[16px] mb-2">Importar Productos</h3>
               <p className="text-[13px] text-gray-600 mb-4">Sube un archivo CSV para agregar productos masivamente o actualizar los precios y costos actuales.</p>
               
               <div className="flex gap-2 w-full mb-4">
                  <button onClick={descargarPlantilla} className="flex-1 py-1.5 bg-[#f3f2f1] text-[#0f6cbd] text-[12px] font-semibold border border-gray-300 rounded-sm hover:bg-gray-200 outline-none focus:ring-2 focus:ring-[#0f6cbd]">
                     📄 Bajar Plantilla Base
                  </button>
               </div>

               <input 
                  type="file" 
                  accept=".csv" 
                  ref={inputFileRef} 
                  onChange={handleImportarCVS} 
                  className="hidden" 
                  id="file-upload" 
               />
               <label 
                  htmlFor="file-upload" 
                  className={`w-full py-2 font-semibold rounded-md shadow-sm flex items-center justify-center gap-2 outline-none cursor-pointer focus:ring-2 focus:ring-[#0f6cbd] transition-none ${cargandoImportacion ? 'bg-gray-100 text-gray-400 border border-gray-200 cursor-wait' : 'bg-[#0f6cbd] hover:bg-[#115ea3] text-white'}`}
               >
                  {cargandoImportacion ? '⏳ Procesando miles de filas...' : '📂 Subir Archivo CSV'}
               </label>
            </div>

          </div>
          
          <div className="max-w-[800px] mt-6 bg-[#fff4ce] p-4 rounded-md border border-[#fde7a9] text-[#975a16] text-[13px] font-medium leading-relaxed shadow-sm">
             <span className="text-lg mr-2">💡</span>
             <b>Migrar desde Eleventa u otro sistema:</b> Exporta tus productos a Excel desde tu sistema viejo. Luego descarga nuestra <b>Plantilla Base</b> aquí, copia tus datos bajo nuestras columnas exactas (sin cambiar los títulos), guarda el archivo como <b>CSV (Delimitado por comas)</b> y súbelo. El sistema ingresará o actualizará miles de productos en menos de 2 segundos.
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* PANTALLA: CAJEROS */}
      {/* ========================================================= */}
      {subVistaConfiguracion === 'cajeros' && (
        <div className="flex-1 flex flex-col min-h-0 bg-[#faf9f8]">
          {/* TOOLBAR CAJEROS FLUENT */}
          <div className="bg-white border-b border-gray-200 p-3 flex gap-3 items-center flex-none">
            <h2 className="text-gray-900 font-semibold text-[15px] mr-2">Gestión de Cajeros</h2>
            <button onClick={iniciarNuevoCajero} disabled={modoEdicion} className="bg-white border border-gray-300 px-4 py-1.5 text-[13px] text-gray-800 rounded-md shadow-sm flex items-center gap-2 hover:bg-gray-50 disabled:opacity-50 font-semibold transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
              <span className="text-[#107c10]">➕</span> Nuevo Cajero
            </button>
            <button onClick={iniciarEdicionCajero} disabled={modoEdicion || !cajeroSeleccionado} className="bg-white border border-gray-300 px-4 py-1.5 text-[13px] text-gray-800 rounded-md shadow-sm flex items-center gap-2 hover:bg-gray-50 disabled:opacity-50 font-semibold transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
              <span className="text-[#975a16]">✏️</span> Modificar Cajero
            </button>
            <button onClick={eliminarCajeroBD} disabled={modoEdicion || !cajeroSeleccionado || cajeroSeleccionado?.usuario === 'admin'} className="bg-white border border-gray-300 px-4 py-1.5 text-[13px] text-[#a4262c] rounded-md shadow-sm flex items-center gap-2 hover:bg-[#fde7e9] disabled:opacity-50 font-semibold transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
              <span>🗑️</span> Dar de baja Cajero
            </button>
          </div>
          
          <div className="flex flex-1 min-h-0">
            {/* Lista Lateral */}
            <div className="w-[300px] bg-white border-r border-gray-200 flex flex-col">
              <div className="p-3 border-b border-gray-200 bg-white">
                <div className="flex items-center border border-gray-300 border-b-gray-500 rounded-sm px-2 h-8 bg-white focus-within:border-[#0f6cbd] focus-within:border-b-2 transition-none">
                  <span className="text-[14px] text-gray-500 mr-2">🔍</span>
                  <input type="text" placeholder="Buscar..." value={busquedaCajero} onChange={(e) => setBusquedaCajero(e.target.value)} className="outline-none w-full text-[13px] text-gray-900 bg-transparent" disabled={modoEdicion} />
                </div>
              </div>
              <div className="flex bg-[#f3f2f1] border-b border-gray-200 text-[12px] text-gray-700 p-2 font-semibold flex-none"><div className="flex-1 pl-4">Nombre del Cajero</div></div>
              <div className="flex-1 overflow-y-auto bg-white">
                {cajeros.filter(c => c.nombre.toLowerCase().includes(busquedaCajero.toLowerCase())).map((cajero) => (
                  <div key={cajero._id} onClick={() => !modoEdicion && verDetalleCajero(cajero)} className={`flex items-center p-3 border-b border-gray-100 ${modoEdicion ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} ${cajeroSeleccionado?._id === cajero._id && !modoEdicion ? 'bg-[#f0f6ff] border-l-4 border-l-[#0f6cbd]' : 'border-l-4 border-l-transparent text-gray-800 hover:bg-gray-50'}`}>
                    <span className="text-xl mx-2">🧑‍💼</span><span className="text-[13px] font-medium">{cajero.nombre}</span>
                    {cajero.usuario === 'admin' && <span className="ml-auto text-[11px] bg-[#fff4ce] text-[#975a16] px-2 py-0.5 rounded-sm font-semibold">ADMIN</span>}
                  </div>
                ))}
              </div>
            </div>

            {/* Formulario / Detalle */}
            <div className="flex-1 bg-[#faf9f8] p-8 overflow-y-auto">
              <h3 className="text-gray-900 font-semibold text-xl mb-6">{modoEdicion ? (formCajero._id ? 'Modificar Cajero' : 'Nuevo Cajero') : cajeroSeleccionado ? 'Detalles del Cajero' : 'Selecciona un cajero'}</h3>
              
              {(modoEdicion || cajeroSeleccionado) && (
                <div className="max-w-[650px] bg-white p-6 border border-gray-200 shadow-sm rounded-md">
                  <div className="grid grid-cols-[140px_1fr] gap-y-4 items-center mb-6">
                    
                    <label className="text-right pr-4 text-[13px] font-semibold text-gray-700">Usuario</label>
                    <input type="text" value={modoEdicion ? formCajero.usuario : cajeroSeleccionado.usuario} onChange={(e) => modoEdicion && setFormCajero({ ...formCajero, usuario: e.target.value })} readOnly={!modoEdicion || (modoEdicion && formCajero.usuario === 'admin')} className={`border border-gray-300 border-b-gray-500 rounded-sm h-[32px] px-3 outline-none text-[13px] text-gray-900 transition-none ${!modoEdicion || (modoEdicion && formCajero.usuario === 'admin') ? 'bg-gray-100 text-gray-500 border-b-gray-300 cursor-not-allowed' : 'bg-white focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400'}`} />
                    
                    <label className="text-right pr-4 text-[13px] font-semibold text-gray-700">Clave (PIN)</label>
                    <input type="password" value={modoEdicion ? formCajero.clave : '********'} onChange={(e) => modoEdicion && setFormCajero({ ...formCajero, clave: e.target.value })} readOnly={!modoEdicion} className={`border border-gray-300 border-b-gray-500 rounded-sm h-[32px] px-3 outline-none text-[13px] text-gray-900 transition-none ${!modoEdicion ? 'bg-gray-100 text-gray-500 border-b-gray-300 cursor-not-allowed' : 'bg-white focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400'}`} />
                    
                    <label className="text-right pr-4 text-[13px] font-semibold text-gray-700">Nombre completo</label>
                    <input type="text" value={modoEdicion ? formCajero.nombre : cajeroSeleccionado.nombre} onChange={(e) => modoEdicion && setFormCajero({ ...formCajero, nombre: e.target.value })} readOnly={!modoEdicion} className={`border border-gray-300 border-b-gray-500 rounded-sm h-[32px] px-3 outline-none text-[13px] text-gray-900 transition-none ${!modoEdicion ? 'bg-gray-100 text-gray-500 border-b-gray-300 cursor-not-allowed' : 'bg-white focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400'}`} />
                  </div>

                  <div className="border border-gray-200 bg-[#faf9f8] p-5 rounded-md">
                    {((modoEdicion && formCajero.usuario === 'admin') || (!modoEdicion && cajeroSeleccionado.usuario === 'admin')) && (
                      <div className="bg-[#fff4ce] text-[#975a16] px-4 py-3 mb-5 font-semibold text-[13px] rounded-sm">
                        ⚠️ Admin: Asegúrate de marcar los permisos faltantes para actualizar sus privilegios.
                      </div>
                    )}

                    {(() => {
                      const getP = (clave) => modoEdicion ? !!formCajero.permisos?.[clave] : !!cajeroSeleccionado.permisos?.[clave];

                      return (
                        <div className="grid grid-cols-2 gap-x-8 gap-y-6">
                          {/* COLUMNA 1 */}
                          <div>
                            <h4 className="text-gray-900 font-semibold mb-3 border-b border-gray-200 pb-1 text-[14px]">Módulo Ventas (F1)</h4>
                            <div className="flex flex-col gap-2">
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-gray-800"><input type="checkbox" className="accent-[#0f6cbd] w-4 h-4" checked={getP('v_cobrar')} onChange={() => handleCheckboxChange('v_cobrar')} disabled={!modoEdicion} /> Cobrar un ticket</label>
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-gray-800"><input type="checkbox" className="accent-[#0f6cbd] w-4 h-4" checked={getP('v_comun')} onChange={() => handleCheckboxChange('v_comun')} disabled={!modoEdicion} /> Producto Común</label>
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-gray-800"><input type="checkbox" className="accent-[#0f6cbd] w-4 h-4" checked={getP('v_entradas')} onChange={() => handleCheckboxChange('v_entradas')} disabled={!modoEdicion} /> Registrar Entradas</label>
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-gray-800"><input type="checkbox" className="accent-[#0f6cbd] w-4 h-4" checked={getP('v_salidas')} onChange={() => handleCheckboxChange('v_salidas')} disabled={!modoEdicion} /> Registrar Salidas</label>
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-gray-800"><input type="checkbox" className="accent-[#0f6cbd] w-4 h-4" checked={getP('v_descuentos')} onChange={() => handleCheckboxChange('v_descuentos')} disabled={!modoEdicion} /> Aplicar Descuentos (F11)</label>
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-[#a4262c] font-medium"><input type="checkbox" className="accent-[#a4262c] w-4 h-4" checked={getP('v_borrar_item')} onChange={() => handleCheckboxChange('v_borrar_item')} disabled={!modoEdicion} /> Quitar producto</label>
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-[#a4262c] font-medium"><input type="checkbox" className="accent-[#a4262c] w-4 h-4" checked={getP('v_cancelar')} onChange={() => handleCheckboxChange('v_cancelar')} disabled={!modoEdicion} /> Cancelar/Devolver</label>
                            </div>

                            <h4 className="text-gray-900 font-semibold mb-3 border-b border-gray-200 pb-1 text-[14px] mt-5">Módulo Inventario (F4)</h4>
                            <div className="flex flex-col gap-2">
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-gray-800"><input type="checkbox" className="accent-[#0f6cbd] w-4 h-4" checked={getP('i_agregar')} onChange={() => handleCheckboxChange('i_agregar')} disabled={!modoEdicion} /> Agregar a Inventario</label>
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-gray-800"><input type="checkbox" className="accent-[#0f6cbd] w-4 h-4" checked={getP('i_ajustar')} onChange={() => handleCheckboxChange('i_ajustar')} disabled={!modoEdicion} /> Ajustar Inventario</label>
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-gray-800"><input type="checkbox" className="accent-[#0f6cbd] w-4 h-4" checked={getP('i_bajos')} onChange={() => handleCheckboxChange('i_bajos')} disabled={!modoEdicion} /> Productos Bajos</label>
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-gray-800"><input type="checkbox" className="accent-[#0f6cbd] w-4 h-4" checked={getP('i_reporte_inv')} onChange={() => handleCheckboxChange('i_reporte_inv')} disabled={!modoEdicion} /> Reporte Inv.</label>
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-gray-800"><input type="checkbox" className="accent-[#0f6cbd] w-4 h-4" checked={getP('i_reporte_mov')} onChange={() => handleCheckboxChange('i_reporte_mov')} disabled={!modoEdicion} /> Rep. Movimientos</label>
                            </div>
                          </div>

                          {/* COLUMNA 2 */}
                          <div>
                            <h4 className="text-gray-900 font-semibold mb-3 border-b border-gray-200 pb-1 text-[14px]">Módulo Productos (F3)</h4>
                            <div className="flex flex-col gap-2">
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-gray-800"><input type="checkbox" className="accent-[#0f6cbd] w-4 h-4" checked={getP('p_crear')} onChange={() => handleCheckboxChange('p_crear')} disabled={!modoEdicion} /> Crear productos</label>
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-gray-800"><input type="checkbox" className="accent-[#0f6cbd] w-4 h-4" checked={getP('p_modificar')} onChange={() => handleCheckboxChange('p_modificar')} disabled={!modoEdicion} /> Modificar productos</label>
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-[#a4262c] font-medium"><input type="checkbox" className="accent-[#a4262c] w-4 h-4" checked={getP('p_eliminar')} onChange={() => handleCheckboxChange('p_eliminar')} disabled={!modoEdicion} /> Eliminar productos</label>
                            </div>

                            <h4 className="text-gray-900 font-semibold mb-3 border-b border-gray-200 pb-1 text-[14px] mt-5">Otros Especiales</h4>
                            <div className="flex flex-col gap-2">
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-gray-800"><input type="checkbox" className="accent-[#0f6cbd] w-4 h-4" checked={getP('o_configuracion')} onChange={() => handleCheckboxChange('o_configuracion')} disabled={!modoEdicion || (modoEdicion && formCajero.usuario === 'admin')} /> Configuración</label>
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-gray-800"><input type="checkbox" className="accent-[#0f6cbd] w-4 h-4" checked={getP('o_corte')} onChange={() => handleCheckboxChange('o_corte')} disabled={!modoEdicion} /> Corte de Caja</label>
                              <label className="flex items-center gap-2 cursor-pointer text-[13px] text-[#0f6cbd] font-semibold"><input type="checkbox" className="accent-[#0f6cbd] w-4 h-4" checked={getP('o_relevo')} onChange={() => handleCheckboxChange('o_relevo')} disabled={!modoEdicion} /> Relevo de Turno</label>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                  
                  {modoEdicion && (
                    <div className="flex gap-3 mt-6 justify-end border-t border-gray-200 pt-5">
                      <button onClick={() => { setModoEdicion(false); setCajeroSeleccionado(cajeros.length > 0 ? cajeros[0] : null); }} className="px-5 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
                        Cancelar
                      </button>
                      <button onClick={guardarCajeroBD} className="px-5 py-1.5 bg-[#0f6cbd] hover:bg-[#115ea3] text-[13px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd]">
                        Guardar Cajero
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* PANTALLA: LOGOTIPO */}
      {/* ========================================================= */}
      {subVistaConfiguracion === 'logotipo' && (
        <div className="flex-1 flex flex-col bg-[#faf9f8]">
          <div className="bg-white border-b border-gray-200 p-3 flex-none">
            <h2 className="text-gray-900 font-semibold text-[15px]">Logotipo del Programa</h2>
          </div>
          <div className="p-8">
            <div className="max-w-md bg-white p-6 border border-gray-200 shadow-sm rounded-md">
              <p className="text-[13px] text-gray-700 mb-5">Puedes cambiar el logotipo del programa (que aparece en la barra superior y en el ticket) eligiendo la imagen con tu logotipo:</p>

              <div className="flex flex-col">
                <label className="text-[13px] font-semibold text-gray-900 mb-1.5">Imagen de Logotipo</label>
                <div className="flex items-center gap-2 mb-1">
                  <div className="border border-gray-300 border-b-gray-500 rounded-sm bg-white flex-1 h-[32px] flex items-center px-3 text-[13px] text-gray-600 overflow-hidden relative transition-none hover:border-gray-400 focus-within:border-[#0f6cbd] focus-within:border-b-2">
                    <span className="truncate">{configGlobal.logoBase64 ? 'Imagen cargada exitosamente' : 'Ningún archivo seleccionado'}</span>
                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="absolute inset-0 opacity-0 cursor-pointer w-full h-full" />
                    <span className="absolute right-0 top-0 bottom-0 bg-gray-50 border-l border-gray-300 px-3 flex items-center cursor-pointer text-lg pointer-events-none">📂</span>
                  </div>
                </div>
                <span className="text-[12px] text-gray-500 mb-6">(De 300 a 600 pixeles de ancho por 63 pixeles de alto)</span>

                {configGlobal.logoBase64 && (
                  <div className="mb-6 p-4 bg-[#faf9f8] border border-gray-200 rounded-sm text-center flex justify-center items-center h-24">
                    <img src={configGlobal.logoBase64} alt="Logo" className="max-h-16 object-contain" />
                  </div>
                )}

                <div className="flex justify-end">
                  <button onClick={guardarConfigGlobal} className="px-5 py-1.5 bg-[#0f6cbd] hover:bg-[#115ea3] text-[13px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd]">
                    Guardar Logotipo
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* PANTALLA: TICKET */}
      {/* ========================================================= */}
      {subVistaConfiguracion === 'ticket' && (
        <div className="flex-1 flex flex-col bg-[#faf9f8]">
          <div className="bg-white border-b border-gray-200 p-3 flex-none">
            <h2 className="text-gray-900 font-semibold text-[15px]">Personalización del Ticket</h2>
          </div>
          <div className="p-8 flex gap-8">

            {/* DISEÑADOR VISUAL DE TICKET */}
            <div className="bg-white border border-gray-200 shadow-md rounded-md p-6 w-[360px] font-mono text-[13px] flex flex-col items-center">

              {/* --- CONTROL LÍNEAS ARRIBA --- */}
              <div className="w-full flex items-center justify-center gap-2 mb-4 text-gray-700">
                <input
                  type="number" min="0" max="10"
                  value={configGlobal.ticket.espacioArriba !== undefined ? configGlobal.ticket.espacioArriba : 0}
                  onChange={(e) => setConfigGlobal({ ...configGlobal, ticket: { ...configGlobal.ticket, espacioArriba: parseInt(e.target.value) || 0 } })}
                  className="border border-gray-300 border-b-gray-500 rounded-sm w-12 text-center text-gray-900 outline-none h-[28px] font-sans focus:border-[#0f6cbd] focus:border-b-2"
                />
                <span className="text-[13px] font-semibold text-gray-800 font-sans">Líneas de margen superior</span>
              </div>

              {/* LÍNEAS DE ENCABEZADO */}
              <div className="w-full mb-5 flex flex-col gap-2 border border-dashed border-gray-300 p-3 relative bg-[#faf9f8]">
                <span className="absolute -top-2.5 left-2 bg-[#faf9f8] px-1 text-[11px] font-sans font-semibold text-gray-500">Encabezado</span>
                <input type="text" value={configGlobal.ticket.linea1} onChange={(e) => setConfigGlobal({ ...configGlobal, ticket: { ...configGlobal.ticket, linea1: e.target.value } })} className="w-full text-center outline-none border-b border-transparent bg-transparent hover:border-gray-300 focus:border-[#0f6cbd] font-bold text-gray-900 transition-colors" placeholder="Nombre del Negocio" />
                <input type="text" value={configGlobal.ticket.linea2} onChange={(e) => setConfigGlobal({ ...configGlobal, ticket: { ...configGlobal.ticket, linea2: e.target.value } })} className="w-full text-center outline-none border-b border-transparent bg-transparent hover:border-gray-300 focus:border-[#0f6cbd] text-gray-800 transition-colors" placeholder="Dirección" />
                <input type="text" value={configGlobal.ticket.linea3} onChange={(e) => setConfigGlobal({ ...configGlobal, ticket: { ...configGlobal.ticket, linea3: e.target.value } })} className="w-full text-center outline-none border-b border-transparent bg-transparent hover:border-gray-300 focus:border-[#0f6cbd] text-gray-800 transition-colors" placeholder="Teléfono / RFC" />
              </div>

              {/* CUERPO FIJO DEL TICKET */}
              <div className="w-full text-[12px] mb-3 flex justify-between text-gray-600">
                <span>18 Octubre 2026</span><span>04:23 pm</span>
              </div>
              <div className="w-full border-t border-b border-dashed border-gray-300 py-2 mb-3 text-[12px] text-gray-800">
                <div className="flex font-bold mb-1"><span className="w-8">Cant</span><span className="flex-1">Descripción</span><span className="w-14 text-right">Importe</span></div>
                <div className="flex mb-1"><span className="w-8">1</span><span className="flex-1 truncate">Agua Ciel 600ml</span><span className="w-14 text-right">$7.00</span></div>
                <div className="flex"><span className="w-8">1</span><span className="flex-1 truncate">Coca Cola Light</span><span className="w-14 text-right">$8.00</span></div>
              </div>
              <div className="w-full text-right font-bold text-[15px] mb-5 text-gray-900">Total: $15.00</div>

              {/* LÍNEAS DE PIE */}
              <div className="w-full flex flex-col gap-2 border border-dashed border-gray-300 p-3 relative bg-[#faf9f8]">
                <span className="absolute -top-2.5 left-2 bg-[#faf9f8] px-1 text-[11px] font-sans font-semibold text-gray-500">Pie de Ticket</span>
                <input type="text" value={configGlobal.ticket.pie1} onChange={(e) => setConfigGlobal({ ...configGlobal, ticket: { ...configGlobal.ticket, pie1: e.target.value } })} className="w-full text-center outline-none border-b border-transparent bg-transparent hover:border-gray-300 focus:border-[#0f6cbd] text-gray-800 transition-colors" placeholder="Mensaje de agradecimiento" />
                <input type="text" value={configGlobal.ticket.pie2} onChange={(e) => setConfigGlobal({ ...configGlobal, ticket: { ...configGlobal.ticket, pie2: e.target.value } })} className="w-full text-center outline-none border-b border-transparent bg-transparent hover:border-gray-300 focus:border-[#0f6cbd] text-gray-800 transition-colors" placeholder="Sitio web o Facebook" />
              </div>

              {/* --- CONTROL LÍNEAS ABAJO --- */}
              <div className="w-full flex items-center justify-center gap-2 mt-4 text-gray-700">
                <input
                  type="number" min="0" max="10"
                  value={configGlobal.ticket.espacioAbajo !== undefined ? configGlobal.ticket.espacioAbajo : 3}
                  onChange={(e) => setConfigGlobal({ ...configGlobal, ticket: { ...configGlobal.ticket, espacioAbajo: parseInt(e.target.value) || 0 } })}
                  className="border border-gray-300 border-b-gray-500 rounded-sm w-12 text-center text-gray-900 outline-none h-[28px] font-sans focus:border-[#0f6cbd] focus:border-b-2"
                />
                <span className="text-[13px] font-semibold text-gray-800 font-sans">Líneas de margen inferior</span>
              </div>
            </div>

            {/* INSTRUCCIONES Y GUARDAR */}
            <div className="flex flex-col pt-6">
              <p className="text-[14px] text-gray-700 mb-6 max-w-[320px] leading-relaxed">
                Haz clic directamente sobre los textos del ticket en el lado izquierdo para modificar la información de tu negocio (encabezado y despedida).
              </p>
              <button onClick={guardarConfigGlobal} className="px-5 py-1.5 bg-[#0f6cbd] hover:bg-[#115ea3] text-[13px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd] w-fit">
                Guardar Formato de Ticket
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* PANTALLAS DE HARDWARE */}
      {/* ========================================================= */}

      {subVistaConfiguracion === 'impresora' && (
        <div className="flex-1 p-8 flex flex-col bg-[#faf9f8]">
          <h2 className="text-gray-900 font-semibold text-xl mb-6">Configuración de Impresora</h2>
          
          <div className="bg-white p-6 border border-gray-200 shadow-sm rounded-md max-w-[550px]">
            <div className="bg-[#f3f2f1] border border-gray-200 p-4 rounded-sm text-[13px] text-gray-800 mb-6">
              <p className="font-semibold text-gray-900 mb-2">Estado del Servicio de Impresión:</p>
              <p className="mb-2">El sistema está utilizando el motor de impresión nativo del navegador web.</p>
              <p className="mb-3"><span className="font-semibold">Configuración Activa:</span> Modo Kiosco (Impresión Silenciosa)</p>
              <p className="text-[12px] text-gray-500 italic border-t border-gray-200 pt-3">
                * Los tickets se enviarán automáticamente a la impresora predeterminada del sistema operativo (Windows) sin mostrar cuadros de diálogo adicionales.
              </p>
            </div>

            <button onClick={() => window.print()} className="px-5 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd] flex items-center gap-2">
              🖨️ Enviar Impresión de Prueba
            </button>
          </div>
        </div>
      )}

      {subVistaConfiguracion === 'lector' && (
        <div className="flex-1 p-8 flex flex-col bg-[#faf9f8]">
          <h2 className="text-gray-900 font-semibold text-xl mb-6">Lector de Códigos de Barras</h2>
          
          <div className="bg-white p-6 border border-gray-200 shadow-sm rounded-md max-w-[550px]">
            <div className="bg-[#f3f2f1] border border-gray-200 p-4 rounded-sm text-[13px] text-gray-800 mb-6">
              <p className="font-semibold text-gray-900 mb-2">Estado del Periférico:</p>
              <p className="mb-3">El sistema está configurado para detectar automáticamente dispositivos de entrada HID (Human Interface Device) como teclados o escáneres USB.</p>
              <p className="text-[12px] text-gray-500 italic border-t border-gray-200 pt-3">
                * El lector de códigos operará en segundo plano en la pantalla de Ventas (F1). Puede utilizar la siguiente caja de texto para verificar la lectura.
              </p>
            </div>

            <div className="bg-white">
              <label className="text-[13px] font-semibold text-gray-900 mb-1.5 block">Caja de Calibración</label>
              <input type="text" className="border border-gray-300 border-b-gray-500 rounded-sm w-full h-[40px] px-3 outline-none focus:border-[#0f6cbd] focus:border-b-2 text-[15px] uppercase bg-white font-mono text-gray-900 transition-none placeholder-gray-400" placeholder="ESCANEE UN CÓDIGO AQUÍ..." autoFocus />
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* PANTALLA: CAJÓN DE DINERO */}
      {/* ========================================================= */}
      {subVistaConfiguracion === 'cajon' && (
        <div className="flex-1 p-8 flex flex-col bg-[#faf9f8]">
          <h2 className="text-gray-900 font-semibold text-xl mb-6">Cajón de Dinero (Disparador USB)</h2>

          <div className="bg-white p-6 border border-gray-200 shadow-sm rounded-md max-w-[550px]">
            <p className="text-[13px] text-gray-700 mb-6 leading-relaxed">
              Configura un disparador USB independiente (Serial COM). Al dar clic en "Enlazar", tu navegador te pedirá permiso para conectarse al dispositivo.
            </p>

            <div className="flex items-center gap-4 mb-6 p-4 bg-[#f3f2f1] border border-gray-200 rounded-sm">
              <div className="flex-1">
                <h4 className="text-[13px] font-semibold text-gray-900 mb-0.5">Estado de Conexión</h4>
                <span className={`text-[13px] font-semibold ${cajonConectado ? 'text-[#107c10]' : 'text-gray-500'}`}>
                  {cajonConectado ? '🟢 Conectado y Listo' : '🔴 Desconectado'}
                </span>
              </div>

              <button
                onClick={emparejarCajonUSB}
                className="px-4 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]"
              >
                🔗 {cajonConectado ? 'Cambiar Dispositivo' : 'Enlazar Cajón'}
              </button>
            </div>

            <div className="pt-2">
              <button
                onClick={probarDisparadorCajon}
                disabled={!cajonConectado}
                className={`w-full py-2 text-[14px] font-semibold rounded-md shadow-sm flex items-center justify-center gap-2 transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd] ${cajonConectado
                    ? 'bg-[#0f6cbd] hover:bg-[#115ea3] text-white border-none'
                    : 'bg-gray-100 border border-gray-200 text-gray-400 cursor-not-allowed'
                  }`}
              >
                🗃️ Probar apertura del cajón
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: CONFIRMAR ELIMINAR CAJERO FLUENT                   */}
      {/* ========================================================= */}
      {modalEliminarCajero && (
        <div className="absolute inset-0 bg-black/20 z-[9999] flex items-center justify-center font-sans text-sm select-none transition-opacity duration-150">
          <form
            onSubmit={(e) => { e.preventDefault(); ejecutarEliminarCajero(); }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault();
                if (document.activeElement.id === 'btn-si-eliminar-cajero') {
                  document.getElementById('btn-no-eliminar-cajero')?.focus();
                } else {
                  document.getElementById('btn-si-eliminar-cajero')?.focus();
                }
              }
              if (e.key === 'Escape') {
                e.preventDefault();
                setModalEliminarCajero(false);
              }
            }}
            className="bg-white border border-gray-200 shadow-lg rounded-md w-[350px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="px-5 py-4 flex justify-between items-center bg-white border-b border-gray-100">
              <span className="text-[15px] font-semibold text-gray-900">Confirmar eliminación</span>
              <button type="button" onClick={() => setModalEliminarCajero(false)} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f6cbd]">
                 <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            
            <div className="p-5 flex items-start gap-4">
              <div className="text-3xl text-[#a4262c]">⚠️</div>
              <span className="text-[13px] text-gray-800 leading-relaxed mt-1">¿Estás seguro de eliminar permanentemente al cajero <b>"{cajeroSeleccionado?.nombre}"</b>? Esta acción no se puede deshacer.</span>
            </div>
            
            <div className="bg-[#f3f2f1] px-5 py-4 flex justify-end gap-2 border-t border-gray-200">
              <button
                id="btn-no-eliminar-cajero"
                type="button"
                onClick={() => setModalEliminarCajero(false)}
                className="px-4 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold rounded-md transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]"
              >
                Cancelar
              </button>
              <button
                id="btn-si-eliminar-cajero"
                type="submit"
                className="px-4 py-1.5 bg-[#a4262c] hover:bg-[#8e1f26] text-[13px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#a4262c]"
                autoFocus
              >
                Eliminar
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};