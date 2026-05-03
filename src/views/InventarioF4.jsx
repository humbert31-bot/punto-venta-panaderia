import React, { useState, useEffect, useRef } from 'react';
import { db } from '../db.js';

export const InventarioF4 = ({
  usuarioActual, 
  setActiveModal, 
  setVista,
  subVistaInventario,
  setSubVistaInventario,
  busquedaInv,
  setBusquedaInv,
  prodEncontrado,
  cantidadASurtir,
  setCantidadASurtir,
  buscarParaSurtir,
  aplicarSurtido,
  showToast,
  limiteBajoInv,
  setLimiteBajoInv,
  registrarMovimientoInventario
}) => {

  // --- LÓGICA PARA "AJUSTES DE INVENTARIO" ---
  const [busquedaAjuste, setBusquedaAjuste] = useState('');
  const [prodAjuste, setProdAjuste] = useState(null);
  const [nuevaCantidadAjuste, setNuevaCantidadAjuste] = useState('');
  const [nuevoLimiteTemp, setNuevoLimiteTemp] = useState(limiteBajoInv || 5);

  // --- LÓGICA PARA "BAJOS EN INVENTARIO" ---
  const [productosBajos, setProductosBajos] = useState([]);
  const [filaSelecBajos, setFilaSelecBajos] = useState(null);

  // --- LÓGICA PARA "REPORTE DE INVENTARIO" ---
  const [productosReporte, setProductosReporte] = useState([]);
  const [filaSelecReporte, setFilaSelecReporte] = useState(null);
  const [modalActivoReporte, setModalActivoReporte] = useState(null);
  
  // Estados para los inputs del Modal de Reportes
  const [inputModalReporte, setInputModalReporte] = useState('');
  const [inputCostoReporte, setInputCostoReporte] = useState('');
  const [inputPrecioReporte, setInputPrecioReporte] = useState('');

  // --- LÓGICA PARA "MOVIMIENTOS" ---
  const [fechaMovimientos, setFechaMovimientos] = useState(
    new Date(new Date().getTime() - (new Date().getTimezoneOffset() * 60000)).toISOString().split('T')[0]
  );
  const [filtroTextoMovimientos, setFiltroTextoMovimientos] = useState('');
  const [filtroTipoMovimiento, setFiltroTipoMovimiento] = useState('Todos');
  const [historialMovimientos, setHistorialMovimientos] = useState([]);
  const [filaSelecMovimiento, setFilaSelecMovimiento] = useState(null);

  // --- 1. REFERENCIAS PARA EL FLUJO MANOS LIBRES ---
  const busquedaAgregarRef = useRef(null);
  const cantAgregarRef = useRef(null);
  const btnAgregarRef = useRef(null);

  const busquedaAjusteRef = useRef(null);
  const cantAjusteRef = useRef(null);
  const btnAjusteRef = useRef(null);

  // 👇 PERMISOS Y AUTO-REDIRECCIÓN 👇
  const p = usuarioActual?.permisos || {};

  const cambiarVistaInv = (vista) => {
    const p = usuarioActual?.permisos || {};

    if (vista === 'agregar' && !p.i_agregar) { 
        setActiveModal('auth_inventario_agregar'); 
        return; 
    }
    if (vista === 'ajustes' && !p.i_ajustar) { 
        setActiveModal('auth_inventario_ajustes'); 
        return; 
    }
    if (vista === 'bajos' && !p.i_bajos) { setActiveModal('auth_inventario_bajos'); return; }
    if (vista === 'reporte' && !p.i_reporte_inv) { setActiveModal('auth_inventario_reporte_inv'); return; }
    if (vista === 'movimientos' && !p.i_reporte_mov) { setActiveModal('auth_inventario_reporte_mov'); return; }
    
    setSubVistaInventario(vista);
  };

  useEffect(() => {
    const tienePermisoInventario = p.i_agregar || p.i_ajustar || p.i_bajos || p.i_reporte_inv || p.i_reporte_mov;
    if (!tienePermisoInventario) {
       if (setVista) setVista('principal');
       return;
    }

    if (subVistaInventario === 'agregar' && !p.i_agregar) {
       if (p.i_ajustar) setSubVistaInventario('ajustes');
       else if (p.i_bajos) setSubVistaInventario('bajos');
       else if (p.i_reporte_inv) setSubVistaInventario('reporte');
       else if (p.i_reporte_mov) setSubVistaInventario('movimientos');
    } else if (subVistaInventario === 'ajustes' && !p.i_ajustar) {
       if (p.i_agregar) setSubVistaInventario('agregar');
       else if (p.i_bajos) setSubVistaInventario('bajos');
       else if (p.i_reporte_inv) setSubVistaInventario('reporte');
       else if (p.i_reporte_mov) setSubVistaInventario('movimientos');
    } else if (subVistaInventario === 'bajos' && !p.i_bajos) {
       if (p.i_agregar) setSubVistaInventario('agregar');
       else if (p.i_ajustar) setSubVistaInventario('ajustes');
       else if (p.i_reporte_inv) setSubVistaInventario('reporte');
       else if (p.i_reporte_mov) setSubVistaInventario('movimientos');
    } else if (subVistaInventario === 'reporte' && !p.i_reporte_inv) {
       if (p.i_agregar) setSubVistaInventario('agregar');
       else if (p.i_ajustar) setSubVistaInventario('ajustes');
       else if (p.i_bajos) setSubVistaInventario('bajos');
       else if (p.i_reporte_mov) setSubVistaInventario('movimientos');
    } else if (subVistaInventario === 'movimientos' && !p.i_reporte_mov) {
       if (p.i_agregar) setSubVistaInventario('agregar');
       else if (p.i_ajustar) setSubVistaInventario('ajustes');
       else if (p.i_bajos) setSubVistaInventario('bajos');
       else if (p.i_reporte_inv) setSubVistaInventario('reporte');
    }
  }, [subVistaInventario, p, setSubVistaInventario, setVista]);

  // --- 2. CONTROLADORES DE EVENTOS DE FOCO ---
  const handleKeyDown = (e, nextRef) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      nextRef?.current?.focus();
    }
  };

  const handleFocus = (e) => {
    e.target.select();
  };

  // --- CONTROLADORES DE FLECHAS PARA TABLAS ---
  const handleKeyDownBajos = (e) => {
    if (productosBajos.length === 0) return;
    const currentIndex = productosBajos.findIndex(p => p._id === filaSelecBajos?._id);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = currentIndex < productosBajos.length - 1 ? currentIndex + 1 : currentIndex < 0 ? 0 : currentIndex;
      setFilaSelecBajos(productosBajos[next]);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = currentIndex > 0 ? currentIndex - 1 : 0;
      setFilaSelecBajos(productosBajos[prev]);
    }
  };

  const handleKeyDownReporte = (e) => {
    if (productosReporte.length === 0 || modalActivoReporte) return;
    const currentIndex = productosReporte.findIndex(p => p._id === filaSelecReporte?._id);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = currentIndex < productosReporte.length - 1 ? currentIndex + 1 : currentIndex < 0 ? 0 : currentIndex;
      setFilaSelecReporte(productosReporte[next]);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = currentIndex > 0 ? currentIndex - 1 : 0;
      setFilaSelecReporte(productosReporte[prev]);
    }
  };

  const handleKeyDownMovimientos = (e) => {
    if (historialMovimientos.length === 0) return;
    const currentIndex = historialMovimientos.findIndex(m => m._id === filaSelecMovimiento?._id);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = currentIndex < historialMovimientos.length - 1 ? currentIndex + 1 : currentIndex < 0 ? 0 : currentIndex;
      setFilaSelecMovimiento(historialMovimientos[next]);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = currentIndex > 0 ? currentIndex - 1 : 0;
      setFilaSelecMovimiento(historialMovimientos[prev]);
    }
  };

  // --- EFECTOS DE AUTO-SCROLL PARA TABLAS ---
  useEffect(() => {
    if (filaSelecBajos) {
      document.getElementById(`row-bajos-${filaSelecBajos._id}`)?.scrollIntoView({ block: 'nearest' });
    }
  }, [filaSelecBajos]);

  useEffect(() => {
    if (filaSelecReporte) {
      document.getElementById(`row-reporte-${filaSelecReporte._id}`)?.scrollIntoView({ block: 'nearest' });
    }
  }, [filaSelecReporte]);

  useEffect(() => {
    if (filaSelecMovimiento) {
      document.getElementById(`row-mov-${filaSelecMovimiento._id}`)?.scrollIntoView({ block: 'nearest' });
    }
  }, [filaSelecMovimiento]);

  // Envolturas de búsqueda
  const handleBuscarSurtirWrapper = async (e) => {
    if (e) e.preventDefault();
    if (!busquedaInv.trim()) return;
    await buscarParaSurtir(e);
  };

  const handleBuscarAjusteWrapper = async (e) => {
    if (e) e.preventDefault();
    if (!busquedaAjuste.trim()) return;
    try {
      const doc = await db.get(busquedaAjuste.trim().toUpperCase());
      setProdAjuste(doc);
      setNuevaCantidadAjuste(doc.existencia || 0);
      setTimeout(() => cantAjusteRef.current?.focus(), 50);
    } catch (err) {
      showToast("El código no existe en el catálogo.", 'error');
      setProdAjuste(null);
      setNuevaCantidadAjuste('');
    }
  };

  // --- 3. AUTO-FOCUS DINÁMICO ---
  useEffect(() => {
    if (subVistaInventario === 'agregar') {
      setTimeout(() => busquedaAgregarRef.current?.focus(), 50);
    } else if (subVistaInventario === 'ajustes') {
      setTimeout(() => busquedaAjusteRef.current?.focus(), 50);
    }
  }, [subVistaInventario]);

  useEffect(() => {
    if (subVistaInventario === 'agregar' && prodEncontrado) {
      cantAgregarRef.current?.focus();
    }
  }, [prodEncontrado, subVistaInventario]);

  useEffect(() => { setNuevoLimiteTemp(limiteBajoInv); }, [limiteBajoInv]);

  useEffect(() => {
    if (subVistaInventario === 'movimientos') {
      const hoy = new Date(new Date().getTime() - (new Date().getTimezoneOffset() * 60000)).toISOString().split('T')[0];
      setFechaMovimientos(hoy);
    }

    if (subVistaInventario !== 'ajustes') {
      setBusquedaAjuste('');
      setProdAjuste(null);
      setNuevaCantidadAjuste('');
    }
    if (subVistaInventario !== 'agregar') {
      setBusquedaInv('');
      setCantidadASurtir('');
    }
    if (subVistaInventario !== 'movimientos') {
      setFilaSelecMovimiento(null);
    }
    if (subVistaInventario !== 'bajos') {
      setFilaSelecBajos(null);
    }
  }, [subVistaInventario, setBusquedaInv, setCantidadASurtir]);

  // Cargar datos Principales
  useEffect(() => {
    const cargarDatos = async () => {
      try {
        const result = await db.allDocs({ include_docs: true });
        const docs = result.rows.map(r => r.doc);
        const todosLosProductos = docs.filter(d => d.tipo === 'producto');
        
        if (subVistaInventario === 'bajos') {
          setProductosBajos(todosLosProductos.filter(d => d.existencia <= limiteBajoInv).sort((a, b) => a.existencia - b.existencia));
        }
        
        if (subVistaInventario === 'reporte') {
          setProductosReporte(todosLosProductos.sort((a, b) => a._id.localeCompare(b._id)));
          if (!modalActivoReporte) {
             setFilaSelecReporte(null);
          }
        }

        if (subVistaInventario === 'movimientos') {
           let movs = docs.filter(d => d.tipo_documento === 'movimiento_inventario');
           
           movs = movs.filter(m => m.fecha && m.fecha.startsWith(fechaMovimientos));

           if (filtroTipoMovimiento !== 'Todos') {
              movs = movs.filter(m => m.tipo === filtroTipoMovimiento.toUpperCase());
           }

           if (filtroTextoMovimientos.trim() !== '') {
              const txt = filtroTextoMovimientos.toLowerCase();
              movs = movs.filter(m => 
                 (m.descripcion && m.descripcion.toLowerCase().includes(txt)) || 
                 (m.cajero && m.cajero.toLowerCase().includes(txt)) ||
                 (m.codigo && m.codigo.toLowerCase().includes(txt))
              );
           }

           movs.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
           setHistorialMovimientos(movs);
        }
      } catch (err) {}
    };
    cargarDatos();
  }, [subVistaInventario, limiteBajoInv, fechaMovimientos, filtroTipoMovimiento, filtroTextoMovimientos, modalActivoReporte]);

  // --- FUNCIONES DE AJUSTES ---
  const aplicarAjuste = async (e) => {
    if (e) e.preventDefault();
    if (!prodAjuste || nuevaCantidadAjuste === '') return;
    try {
      const nuevaCant = parseInt(nuevaCantidadAjuste);
      await db.put({ ...prodAjuste, existencia: nuevaCant });
      
      await registrarMovimientoInventario(prodAjuste, 'AJUSTE', nuevaCant);

      showToast(`✅ Inventario ajustado con éxito. Nueva existencia: ${nuevaCant} piezas.`, 'success');
      setProdAjuste(null);
      setBusquedaAjuste('');
      setNuevaCantidadAjuste('');
      setTimeout(() => busquedaAjusteRef.current?.focus(), 50);
    } catch (err) {
      showToast("Hubo un error al ajustar el inventario.", 'error');
    }
  };

  const guardarLimiteGlobal = (e) => {
    if (e) e.preventDefault();
    const val = parseInt(nuevoLimiteTemp);
    if (!isNaN(val)) {
      setLimiteBajoInv(val);
      showToast(`✅ Límite de alerta global actualizado a ${val} piezas.`, 'success');
    }
  };

  // --- FUNCIONES DE REPORTE (MODALES, EXCEL, IMPRIMIR) ---
  const abrirModalReporte = (tipo) => {
    if (!filaSelecReporte) {
      showToast("Selecciona un producto de la tabla primero.", "error");
      return;
    }
    setModalActivoReporte(tipo);
    setInputModalReporte(tipo === 'modificar' ? (filaSelecReporte.existencia || 0) : '');
    
    if (tipo === 'modificar') {
       setInputCostoReporte(filaSelecReporte.costo || 0);
       setInputPrecioReporte(filaSelecReporte.precio || 0);
    }
  };

  const ejecutarAccionModalReporte = async (e) => {
    if (e) e.preventDefault();
    if (!filaSelecReporte || inputModalReporte === '') return;
    
    try {
      const valorInput = parseInt(inputModalReporte);
      const habiaAntes = filaSelecReporte.existencia || 0;
      let nuevaExistencia = 0;
      let tipoMov = '';
      let nuevoCosto = filaSelecReporte.costo;
      let nuevoPrecio = filaSelecReporte.precio;
      
      if (modalActivoReporte === 'agregar') {
        nuevaExistencia = habiaAntes + valorInput;
        tipoMov = 'ENTRADAS';
      } else {
        nuevaExistencia = valorInput; 
        tipoMov = 'AJUSTE';
        nuevoCosto = parseFloat(inputCostoReporte) || 0;
        nuevoPrecio = parseFloat(inputPrecioReporte) || 0;
      }

      const docActualizado = { 
         ...filaSelecReporte, 
         existencia: nuevaExistencia,
         costo: nuevoCosto,
         precio: nuevoPrecio
      };
      
      await db.put(docActualizado);
      
      await registrarMovimientoInventario(filaSelecReporte, tipoMov, (modalActivoReporte === 'agregar' ? valorInput : nuevaExistencia));
      
      showToast(`✅ Producto ${docActualizado.descripcion} actualizado con éxito.`, 'success');
      
      setProductosReporte(prev => prev.map(p => p._id === docActualizado._id ? docActualizado : p));
      setFilaSelecReporte(docActualizado);
      setModalActivoReporte(null);
      setInputModalReporte('');
      setInputCostoReporte('');
      setInputPrecioReporte('');
    } catch (err) {
      showToast("Error al guardar en base de datos.", "error");
    }
  };

  const exportarExcel = () => {
    if (productosReporte.length === 0) return;
    let csv = "Codigo,Descripcion,Costo,Precio Venta,Existencia\n";
    productosReporte.forEach(p => {
      csv += `"${p._id}","${p.descripcion}",${p.costo || 0},${p.precio || 0},${p.existencia || 0}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const hoyExcel = new Date(new Date().getTime() - (new Date().getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    a.download = `Reporte_Inventario_${hoyExcel}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("✅ Archivo de Excel generado.", "success");
  };

  const imprimirReporte = () => {
    if (productosReporte.length === 0) return;
    const ventanaImpresion = window.open('', '', 'width=800,height=600');
    let html = `
      <html><head><title>Reporte de Inventario</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; }
        h2 { text-align: center; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #ccc; padding: 8px; text-align: left; font-size: 12px; }
        th { background-color: #f0f0f0; }
      </style>
      </head><body>
      <h2>Reporte de Inventario Completo</h2>
      <table><thead><tr><th>Código</th><th>Descripción</th><th>Costo</th><th>Precio</th><th>Existencia</th></tr></thead><tbody>
    `;
    productosReporte.forEach(p => {
      html += `<tr><td>${p._id}</td><td>${p.descripcion}</td><td>$${p.costo?.toFixed(2) || '0.00'}</td><td>$${p.precio?.toFixed(2) || '0.00'}</td><td>${p.existencia || 0}</td></tr>`;
    });
    html += '</tbody></table></body></html>';
    ventanaImpresion.document.write(html);
    ventanaImpresion.document.close();
    ventanaImpresion.print();
  };

  const imprimirTodosLosMovimientos = () => {
    if (historialMovimientos.length === 0) {
      showToast("No hay movimientos para imprimir en esta fecha.", "error");
      return;
    }
    const ventanaImpresion = window.open('', '', 'width=800,height=600');
    let html = `
      <html><head><title>Reporte de Movimientos</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; }
        h2 { text-align: center; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #ccc; padding: 8px; text-align: left; font-size: 12px; }
        th { background-color: #f0f0f0; }
      </style>
      </head><body>
      <h2>Reporte de Movimientos - ${fechaMovimientos.split('-').reverse().join('/')}</h2>
      <table><thead><tr>
        <th>Hora</th><th>Descripción</th><th>Había</th><th>Tipo</th><th>Cantidad</th><th>Cajero</th>
      </tr></thead><tbody>
    `;
    historialMovimientos.forEach(mov => {
      const hora = new Date(mov.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      html += `<tr>
        <td>${hora}</td><td>${mov.descripcion}</td><td>${mov.habia || 0}</td>
        <td>${mov.tipo}</td><td>${mov.cantidad}</td><td>${mov.cajero || '—'}</td>
      </tr>`;
    });
    html += '</tbody></table></body></html>';
    ventanaImpresion.document.write(html);
    ventanaImpresion.document.close();
    ventanaImpresion.print();
  };

  const imprimirMovimientoSeleccionado = () => {
    if (!filaSelecMovimiento) {
      showToast("Selecciona un movimiento de la lista primero.", "error");
      return;
    }
    const ventanaImpresion = window.open('', '', 'width=400,height=500');
    const hora = new Date(filaSelecMovimiento.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const fecha = new Date(filaSelecMovimiento.fecha).toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' });

    let html = `
      <html><head><title>Detalle de Movimiento</title>
      <style>
        body { font-family: monospace; padding: 20px; max-width: 300px; margin: 0 auto; }
        h3 { text-align: center; border-bottom: 1px dashed #000; padding-bottom: 10px; }
        .row { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 12px; }
        .bold { font-weight: bold; }
        .divider { border-bottom: 1px dashed #000; margin: 15px 0; }
      </style>
      </head><body>
      <h3>TICKET DE MOVIMIENTO</h3>
      <div class="row"><span class="bold">Fecha:</span> <span>${fecha}</span></div>
      <div class="row"><span class="bold">Hora:</span> <span>${hora}</span></div>
      <div class="row"><span class="bold">Cajero:</span> <span style="text-align:right;">${filaSelecMovimiento.cajero || '—'}</span></div>
      <div class="divider"></div>
      <div class="row"><span class="bold">Producto:</span></div>
      <div style="font-size: 12px; margin-bottom: 8px;">${filaSelecMovimiento.descripcion}</div>
      <div class="row"><span class="bold">Tipo:</span> <span>${filaSelecMovimiento.tipo}</span></div>
      <div class="row"><span class="bold">Había:</span> <span>${filaSelecMovimiento.habia || 0}</span></div>
      <div class="row"><span class="bold">Cantidad:</span> <span>${filaSelecMovimiento.cantidad}</span></div>
      <div class="divider"></div>
      </body></html>
    `;
    ventanaImpresion.document.write(html);
    ventanaImpresion.document.close();
    ventanaImpresion.print();
  };

  const costoTotalInventario = productosReporte.reduce((acc, p) => acc + ((p.costo || 0) * (p.existencia || 0)), 0);
  const cantidadTotalProductos = productosReporte.reduce((acc, p) => acc + (p.existencia || 0), 0);

  const renderPastillaMovimiento = (tipo, isSelected = false) => {
     let bg = 'bg-[#f3f2f1]';
     let text = 'text-gray-700';
     let textoMostrar = tipo; 
     
     switch(tipo) {
        case 'ENTRADA': case 'ENTRADAS': 
           bg = 'bg-[#dff6dd]'; text = 'text-[#107c10]'; 
           textoMostrar = 'ENTRADA';
           break; 
        case 'SALIDA': case 'SALIDAS':
           bg = 'bg-[#e0f0ff]'; text = 'text-[#0f6cbd]'; 
           textoMostrar = 'SALIDA';
           break; 
        case 'AJUSTE': case 'AJUSTES':
           bg = 'bg-[#fff4ce]'; text = 'text-[#975a16]'; 
           textoMostrar = 'AJUSTE';
           break; 
        case 'CANCELACION': case 'CANCELACIONES': case 'CANCELADO':
           bg = 'bg-[#fde7e9]'; text = 'text-[#a4262c]'; 
           textoMostrar = 'CANCELADO'; 
           break; 
        case 'DEVOLUCION': case 'DEVOLUCIONES': 
           bg = 'bg-[#f3e8ff]'; text = 'text-[#7e22ce]'; 
           textoMostrar = 'DEVOLUCION'; 
           break; 
        default: break;
     }

     const textSize = isSelected ? 'text-[11px]' : 'text-[10px]';

     return (
        <div className="flex justify-center w-full">
           <div className={`${bg} ${text} ${textSize} font-semibold px-3 py-[2px] rounded-sm min-w-[70px] text-center uppercase tracking-wide flex items-center justify-center transition-none border border-transparent`}>
             {textoMostrar}
           </div>
        </div>
     );
  };

  return (
    <div className="flex-1 flex flex-col bg-[#faf9f8] min-h-0 relative overflow-hidden font-sans">
      
      {/* HEADER FLUENT */}
      <div className="bg-violet-500 text-white font-semibold px-3 py-0 text-lg shadow-sm flex-none shrink-0 flex items-center gap-2">
        <span></span> Gestión de Inventario
      </div>

      {/* SUB-MENU FLUENT */}
      <div className="bg-[#f3f2f1] border-b border-gray-200 flex-none flex p-2 gap-2 shrink-0">
        <button onClick={() => cambiarVistaInv('agregar')} className={`bg-white border ${subVistaInventario === 'agregar' ? 'border-[#0f6cbd] shadow-sm text-[#0f6cbd]' : 'border-gray-300 shadow-sm text-gray-800'} px-4 py-1.5 text-[13px] font-semibold flex items-center gap-2 hover:bg-gray-50 rounded-md outline-none transition-none focus:outline-2 focus:outline-[#0f6cbd] ${!p.i_agregar ? 'opacity-50 cursor-not-allowed' : ''}`}>
          <span className={p.i_agregar ? "text-[#107c10]" : "text-gray-400"}>{p.i_agregar ? '➕' : '🔒'}</span> Agregar a Inv.
        </button>
        <button onClick={() => cambiarVistaInv('ajustes')} className={`bg-white border ${subVistaInventario === 'ajustes' ? 'border-[#0f6cbd] shadow-sm text-[#0f6cbd]' : 'border-gray-300 shadow-sm text-gray-800'} px-4 py-1.5 text-[13px] font-semibold flex items-center gap-2 hover:bg-gray-50 rounded-md outline-none transition-none focus:outline-2 focus:outline-[#0f6cbd] ${!p.i_ajustar ? 'opacity-50 cursor-not-allowed' : ''}`}>
          <span className={p.i_ajustar ? "text-[#975a16]" : "text-gray-400"}>{p.i_ajustar ? '✏️' : '🔒'}</span> Ajustes
        </button>
        <button onClick={() => cambiarVistaInv('bajos')} className={`bg-white border ${subVistaInventario === 'bajos' ? 'border-[#0f6cbd] shadow-sm text-[#0f6cbd]' : 'border-gray-300 shadow-sm text-gray-800'} px-4 py-1.5 text-[13px] font-semibold flex items-center gap-2 hover:bg-gray-50 rounded-md outline-none transition-none focus:outline-2 focus:outline-[#0f6cbd] ${!p.i_bajos ? 'opacity-50 cursor-not-allowed' : ''}`}>
          <span className={p.i_bajos ? "text-[#a4262c]" : "text-gray-400"}>{p.i_bajos ? '⬇️' : '🔒'}</span> Productos bajos en Inventario
        </button>
        <button onClick={() => cambiarVistaInv('reporte')} className={`bg-white border ${subVistaInventario === 'reporte' ? 'border-[#0f6cbd] shadow-sm text-[#0f6cbd]' : 'border-gray-300 shadow-sm text-gray-800'} px-4 py-1.5 text-[13px] font-semibold flex items-center gap-2 hover:bg-gray-50 rounded-md outline-none transition-none focus:outline-2 focus:outline-[#0f6cbd] ${!p.i_reporte_inv ? 'opacity-50 cursor-not-allowed' : ''}`}>
          <span className={p.i_reporte_inv ? "text-[#0f6cbd]" : "text-gray-400"}>{p.i_reporte_inv ? '📄' : '🔒'}</span> Reporte de Inventario
        </button>
        <button onClick={() => cambiarVistaInv('movimientos')} className={`bg-white border ${subVistaInventario === 'movimientos' ? 'border-[#0f6cbd] shadow-sm text-[#0f6cbd]' : 'border-gray-300 shadow-sm text-gray-800'} px-4 py-1.5 text-[13px] font-semibold flex items-center gap-2 hover:bg-gray-50 rounded-md outline-none transition-none focus:outline-2 focus:outline-[#0f6cbd] ${!p.i_reporte_mov ? 'opacity-50 cursor-not-allowed' : ''}`}>
          <span className={p.i_reporte_mov ? "text-[#0f6cbd]" : "text-gray-400"}>{p.i_reporte_mov ? '📖' : '🔒'}</span> Reporte de Movimientos
        </button>
      </div>

      {/* ==================================================== */}
      {/* 1. AGREGAR A INVENTARIO                              */}
      {/* ==================================================== */}
      {subVistaInventario === 'agregar' && p.i_agregar && (
        <div className="flex-1 bg-[#faf9f8] p-8 overflow-y-auto">
          <form onSubmit={handleBuscarSurtirWrapper} className="max-w-[700px] bg-white p-6 border border-gray-200 shadow-sm rounded-md">
            <h2 className="text-gray-900 font-semibold text-xl mb-6">Agregar Inventario</h2>
            <div className="flex flex-col gap-4">
              <div className="flex items-center">
                <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Código del Producto</label>
                <div className="flex gap-2 w-full max-w-[340px]">
                  <input 
                    ref={busquedaAgregarRef}
                    type="text" 
                    value={busquedaInv}
                    onChange={(e) => setBusquedaInv(e.target.value.toUpperCase())}
                    onFocus={handleFocus}
                    className="flex-1 border border-gray-300 border-b-gray-500 rounded-sm h-[32px] px-3 outline-none focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none text-[13px] uppercase text-gray-900 bg-white" 
                  />
                  <button type="submit" className="bg-[#f3f2f1] hover:bg-gray-200 text-gray-800 border border-gray-300 px-4 py-1.5 text-[12px] font-semibold rounded-sm outline-none focus:outline-2 focus:outline-[#0f6cbd]">Buscar</button>
                </div>
              </div>
              
              <div className="flex items-center bg-[#faf9f8] border border-gray-200 p-3 rounded-sm">
                <label className="w-[140px] text-right pr-4 text-[13px] font-semibold text-gray-700">Descripción</label>
                <span className="text-[13px] text-gray-900 font-medium">{prodEncontrado?.descripcion || '—'}</span>
              </div>

              <div className="flex items-center">
                <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Cantidad Actual</label>
                <span className="text-[18px] text-gray-500 font-semibold">{prodEncontrado?.existencia !== undefined ? prodEncontrado.existencia : '0'}</span>
              </div>

              <div className="flex items-start mt-2">
                <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700 pt-1.5">Cantidad a recibir</label>
                <div className="flex flex-col gap-3">
                  <input 
                    ref={cantAgregarRef}
                    type="number"
                    value={cantidadASurtir}
                    onChange={(e) => setCantidadASurtir(e.target.value)}
                    onFocus={handleFocus}
                    onKeyDown={(e) => handleKeyDown(e, btnAgregarRef)}
                    disabled={!prodEncontrado}
                    className="border border-gray-300 border-b-gray-500 rounded-sm w-[140px] px-3 outline-none text-gray-900 h-[32px] text-right focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 disabled:bg-gray-100 disabled:text-gray-400 transition-none"
                  />
                  <button 
                    ref={btnAgregarRef}
                    type="button"
                    onClick={() => {
                      aplicarSurtido();
                      setTimeout(() => busquedaAgregarRef.current?.focus(), 50); 
                    }}
                    onKeyDown={(e) => {
                      if(e.key === 'Enter') {
                        e.preventDefault();
                        aplicarSurtido();
                        setTimeout(() => busquedaAgregarRef.current?.focus(), 50);
                      }
                    }}
                    disabled={!prodEncontrado || !cantidadASurtir}
                    className={`px-5 py-1.5 text-[13px] font-semibold rounded-md shadow-sm flex items-center justify-center gap-2 transition-none outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0f6cbd] ${(!prodEncontrado || !cantidadASurtir) ? 'bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed' : 'bg-[#0f6cbd] hover:bg-[#115ea3] focus:bg-[#115ea3] text-white border-transparent'}`}
                  >
                    <span>🧮</span> Agregar a Inventario
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================================================== */}
      {/* 2. AJUSTES DE INVENTARIO                             */}
      {/* ==================================================== */}
      {subVistaInventario === 'ajustes' && p.i_ajustar && (
        <div className="flex-1 bg-[#faf9f8] p-8 overflow-y-auto">
          
          <form onSubmit={handleBuscarAjusteWrapper} className="max-w-[700px] bg-white p-6 border border-gray-200 shadow-sm rounded-md mb-8">
            <h2 className="text-gray-900 font-semibold text-xl mb-6">Ajustes de Inventario</h2>
            <div className="flex flex-col gap-4">
              <div className="flex items-center">
                <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Código del Producto</label>
                <div className="flex gap-2 w-full max-w-[340px]">
                  <input 
                    ref={busquedaAjusteRef}
                    type="text" 
                    value={busquedaAjuste}
                    onChange={(e) => setBusquedaAjuste(e.target.value.toUpperCase())}
                    onFocus={handleFocus}
                    className="flex-1 border border-gray-300 border-b-gray-500 rounded-sm h-[32px] px-3 outline-none focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none text-[13px] uppercase text-gray-900 bg-white" 
                  />
                  <button type="submit" className="bg-[#f3f2f1] hover:bg-gray-200 text-gray-800 border border-gray-300 px-4 py-1.5 text-[12px] font-semibold rounded-sm outline-none focus:outline-2 focus:outline-[#0f6cbd]">Buscar</button>
                </div>
              </div>
              
              <div className="flex items-center bg-[#faf9f8] border border-gray-200 p-3 rounded-sm">
                <label className="w-[140px] text-right pr-4 text-[13px] font-semibold text-gray-700">Descripción</label>
                <span className="text-[13px] text-gray-900 font-medium">{prodAjuste?.descripcion || '—'}</span>
              </div>
              
              <div className="flex items-center">
                <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Cantidad Actual</label>
                <span className="text-[18px] text-gray-500 font-semibold">{prodAjuste?.existencia !== undefined ? prodAjuste.existencia : '—'}</span>
              </div>
            </div>

            {prodAjuste && (
              <div className="flex items-start mt-6 pt-6 border-t border-gray-200">
                <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700 pt-1.5">Nueva cantidad</label>
                <div className="flex flex-col gap-3">
                  <input 
                    ref={cantAjusteRef}
                    type="number"
                    value={nuevaCantidadAjuste}
                    onChange={(e) => setNuevaCantidadAjuste(e.target.value)}
                    onFocus={handleFocus}
                    onKeyDown={(e) => handleKeyDown(e, btnAjusteRef)}
                    className="border border-gray-300 border-b-gray-500 rounded-sm w-[140px] px-3 outline-none text-gray-900 h-[32px] text-right focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none bg-white"
                  />
                  <button 
                    ref={btnAjusteRef}
                    type="button" 
                    onClick={aplicarAjuste}
                    className="bg-white border border-gray-300 text-gray-800 px-5 py-1.5 text-[13px] font-semibold rounded-md shadow-sm flex items-center justify-center gap-2 hover:bg-gray-50 focus:bg-gray-100 outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0f6cbd] transition-none"
                  >
                    <span>✍️</span> Ajustar el inventario
                  </button>
                </div>
              </div>
            )}
          </form>

          <form onSubmit={guardarLimiteGlobal} className="max-w-[700px] bg-white p-6 border border-gray-200 shadow-sm rounded-md">
            <h3 className="text-gray-900 font-semibold text-[15px] mb-2 flex items-center gap-2">
               <span className="text-[#a4262c]">⚠️</span> Configurar Alerta Global
            </h3>
            <p className="text-[13px] text-gray-600 mb-4">Define a partir de cuántas piezas el sistema te debe advertir en la pestaña "Productos bajos en Inventario".</p>
            <div className="flex items-center gap-3">
              <label className="text-[13px] font-semibold text-gray-800">Avisarme si hay igual o menos de:</label>
              <input 
                type="number"
                value={nuevoLimiteTemp}
                onChange={(e) => setNuevoLimiteTemp(e.target.value)}
                onFocus={handleFocus}
                className="border border-gray-300 border-b-gray-500 rounded-sm w-20 px-3 h-[32px] text-center font-semibold outline-none focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none bg-white"
              />
              <span className="text-[13px] text-gray-800">piezas.</span>
              <button type="submit" className="ml-2 bg-[#f3f2f1] hover:bg-gray-200 text-gray-800 border border-gray-300 px-4 py-1.5 text-[12px] font-semibold rounded-sm outline-none focus:outline-2 focus:outline-[#0f6cbd]">Guardar Límite</button>
            </div>
          </form>
        </div>
      )}

      {/* ==================================================== */}
      {/* 3. PRODUCTOS BAJOS EN INVENTARIO                     */}
      {/* ==================================================== */}
      {subVistaInventario === 'bajos' && p.i_bajos && (
        <div className="flex-1 flex flex-col bg-white min-h-0">
          <div className="px-6 py-4 flex-none shrink-0 border-b border-gray-200 bg-[#faf9f8]">
             <h2 className="text-gray-900 font-semibold text-xl mb-1">Productos Bajos en Inventario</h2>
             <p className="text-[13px] text-gray-600">
                A continuación se muestra un listado con productos que tienen <b className="text-gray-900">{limiteBajoInv} piezas o menos</b>:
             </p>
          </div>
          
          <div className="flex-1 flex flex-col min-h-0 bg-white">
             <div className="flex bg-[#f3f2f1] border-b border-gray-200 text-[12px] text-gray-700 p-2 font-semibold flex-none shrink-0 w-full">
                 <div className="w-40 border-r border-gray-300 pl-2">Código</div>
                 <div className="w-[400px] border-r border-gray-300 pl-2">Descripción del Producto</div>
                 <div className="w-28 border-r border-gray-300 text-center">Precio Venta</div>
                 <div className="w-28 border-r border-gray-300 text-center">Existencia</div>
                 <div className="flex-1"></div>
             </div>
             <div className="flex-1 overflow-y-auto bg-white outline-none" tabIndex={0} onKeyDown={handleKeyDownBajos}>
                {productosBajos.length === 0 ? (
                  <div className="p-8 text-center text-gray-500 font-medium mt-10">
                    ✅ ¡Todo excelente! Ningún producto está por debajo del mínimo establecido ({limiteBajoInv} piezas).
                  </div>
                ) : (
                  productosBajos.map((prod, idx) => {
                    const isSelected = filaSelecBajos?._id === prod._id;
                    return (
                      <div 
                        id={`row-bajos-${prod._id}`}
                        key={idx} 
                        onClick={() => setFilaSelecBajos(prod)}
                        className={`flex border-b border-gray-100 text-[13px] w-full cursor-pointer transition-none ${isSelected ? 'bg-[#116dbd] text-white' : 'text-gray-800 hover:bg-gray-50 bg-white'}`}
                      >
                          <div className={`w-40 pl-4 py-2 font-mono ${isSelected ? 'text-white' : 'text-gray-600'}`}>{prod._id}</div>
                          <div className={`w-[400px] pl-2 py-2 truncate font-medium ${isSelected ? 'text-white' : 'text-gray-900'}`}>{prod.descripcion}</div>
                          <div className={`w-28 text-center py-2 font-semibold ${isSelected ? 'text-white' : 'text-gray-700'}`}>${prod.precio?.toFixed(2)}</div>
                          <div className={`w-28 text-center py-2 font-bold ${isSelected ? 'text-white' : 'text-[#a4262c]'}`}>{prod.existencia}</div>
                          <div className="flex-1"></div>
                      </div>
                    );
                  })
                )}
             </div>
          </div>
        </div>
      )}
      {/* ==================================================== */}
      {/* 4. REPORTE DE INVENTARIO                             */}
      {/* ==================================================== */}
      {subVistaInventario === 'reporte' && p.i_reporte_inv && (
        <div className="flex-1 flex flex-col bg-[#faf9f8] min-h-0 relative">
          
          {/* MODAL REPORTE (AGREGAR / MODIFICAR) */}
          {modalActivoReporte && (
            <div className="absolute inset-0 bg-black/20 z-[100] flex items-center justify-center font-sans transition-opacity duration-150">
              <form onSubmit={ejecutarAccionModalReporte} className="bg-white border border-gray-200 shadow-lg rounded-md w-[380px] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                <div className="bg-white px-5 py-4 flex justify-between items-center text-[15px] text-gray-900 font-semibold border-b border-gray-100">
                  <span>{modalActivoReporte === 'agregar' ? 'Agregar Inventario' : 'Modificar Producto'}</span>
                  <button type="button" onClick={() => setModalActivoReporte(null)} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f6cbd]">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>
                
                <div className="p-6 flex flex-col gap-4 bg-white">
                  <p className="text-[13px] font-medium text-gray-800 text-center truncate px-2">{filaSelecReporte?.descripcion}</p>
                  
                  {modalActivoReporte === 'modificar' && (
                     <div className="flex justify-center gap-6 mb-2">
                        <div className="flex flex-col items-center">
                           <span className="text-[12px] font-semibold text-gray-600 mb-1.5">Costo ($):</span>
                           <input 
                              type="number" 
                              step="0.50"
                              value={inputCostoReporte}
                              onChange={(e) => setInputCostoReporte(e.target.value)}
                              onFocus={handleFocus}
                              className="border border-gray-300 border-b-gray-500 rounded-sm p-1.5 text-center font-semibold text-[13px] w-24 outline-none transition-none focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400"
                           />
                        </div>
                        <div className="flex flex-col items-center">
                           <span className="text-[12px] font-semibold text-gray-600 mb-1.5">Precio ($):</span>
                           <input 
                              type="number" 
                              step="0.50"
                              value={inputPrecioReporte}
                              onChange={(e) => setInputPrecioReporte(e.target.value)}
                              onFocus={handleFocus}
                              className="border border-gray-300 border-b-gray-500 rounded-sm p-1.5 text-center font-semibold text-[13px] w-24 outline-none transition-none focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400"
                           />
                        </div>
                     </div>
                  )}
                  <div className="flex flex-col items-center mt-2">
                    <label className="text-[13px] font-semibold text-gray-800 mb-2">
                      {modalActivoReporte === 'agregar' ? 'Cantidad a Agregar:' : 'Nueva Cantidad Exacta:'}
                    </label>
                    <input 
                      type="number" 
                      value={inputModalReporte}
                      onChange={(e) => setInputModalReporte(e.target.value)}
                      onFocus={handleFocus}
                      className="border border-gray-300 border-b-gray-500 rounded-sm p-2 text-center font-bold text-[16px] w-32 outline-none transition-none focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 text-gray-900"
                      autoFocus
                    />
                  </div>
                </div>
                
                <div className="bg-[#f3f2f1] px-5 py-4 flex justify-end gap-2 border-t border-gray-200">
                  <button type="button" onClick={() => setModalActivoReporte(null)} className="px-4 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold rounded-md transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">Cancelar</button>
                  <button type="submit" className="px-4 py-1.5 bg-[#0f6cbd] hover:bg-[#115ea3] text-[13px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd]">Guardar</button>
                </div>
              </form>
            </div>
          )}

          {/* CABECERA Y BOTONES DE REPORTE */}
          <div className="px-6 py-5 flex-none shrink-0 bg-white border-b border-gray-200">
            <h2 className="text-gray-900 font-semibold text-xl mb-5">Reporte de Inventario</h2>
            <div className="flex gap-10 mb-6">
               <div className="flex flex-col">
                  <span className="text-gray-500 text-[12px] font-semibold uppercase tracking-wider">Costo Total del Inventario</span>
                  <span className="text-gray-900 text-[26px] font-semibold">${costoTotalInventario.toFixed(2)}</span>
               </div>
               <div className="flex flex-col">
                  <span className="text-gray-500 text-[12px] font-semibold uppercase tracking-wider">Total de Piezas</span>
                  <span className="text-gray-900 text-[26px] font-semibold">{cantidadTotalProductos}</span>
               </div>
            </div>
            
            <div className="flex items-center gap-3">
               <button onClick={() => abrirModalReporte('agregar')} className="bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold px-4 py-1.5 rounded-md shadow-sm flex items-center gap-2 outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none">
                 <span className="text-[#0f6cbd]">➕</span> Agregar Inventario
               </button>
               <button onClick={() => abrirModalReporte('modificar')} className="bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold px-4 py-1.5 rounded-md shadow-sm flex items-center gap-2 outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none">
                 <span className="text-[#975a16]">✏️</span> Modificar Producto
               </button>
               
               <div className="w-px h-6 bg-gray-300 mx-2"></div>

               <button onClick={exportarExcel} className="bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold px-4 py-1.5 rounded-md shadow-sm flex items-center gap-2 outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none">
                 <span className="text-[#107c10]">📗</span> Exportar CSV
               </button>
               <button onClick={imprimirReporte} className="bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold px-4 py-1.5 rounded-md shadow-sm flex items-center gap-2 outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none">
                 <span className="text-[#0f6cbd]">🖨️</span> Imprimir
               </button>
            </div>
          </div>
          
          <div className="flex-1 flex flex-col min-h-0 bg-white">
             {/* CABECERA DE TABLA */}
             <div className="flex bg-[#f3f2f1] border-b border-gray-200 text-[12px] text-gray-700 p-2 font-semibold flex-none shrink-0 w-full">
                 <div className="w-36 pl-2">Código</div>
                 <div className="w-[450px] pl-2">Descripción del Producto</div>
                 <div className="w-28 text-right pr-4">Costo</div>
                 <div className="w-28 text-right pr-4">Precio Venta</div>
                 <div className="w-28 text-center">Existencia</div>
                 <div className="flex-1"></div>
             </div>
             
             {/* CUERPO DE TABLA */}
             <div className="flex-1 flex flex-col w-full overflow-y-auto bg-white outline-none" tabIndex={0} onKeyDown={handleKeyDownReporte}>
                 {productosReporte.map((prod, idx) => {
                    const isSelected = filaSelecReporte?._id === prod._id;
                    return (
                      <div 
                        id={`row-reporte-${prod._id}`}
                        key={idx} 
                        onClick={() => setFilaSelecReporte(prod)}
                        className={`flex text-[13px] w-full cursor-pointer transition-none border-b border-gray-100 ${isSelected ? 'bg-[#116dbd] text-white' : 'text-gray-800 hover:bg-gray-50 bg-white'}`}
                      >
                          <div className={`w-36 pl-4 py-2.5 font-mono truncate ${isSelected ? 'text-white' : 'text-gray-600'}`}>{prod._id}</div>
                          <div className={`w-[450px] pl-2 py-2.5 truncate font-medium ${isSelected ? 'text-white' : 'text-gray-900'}`}>{prod.descripcion}</div>
                          <div className={`w-28 text-right pr-4 py-2.5 font-semibold ${isSelected ? 'text-white' : 'text-gray-600'}`}>${prod.costo?.toFixed(2) || '0.00'}</div>
                          <div className={`w-28 text-right pr-4 py-2.5 font-semibold ${isSelected ? 'text-white' : 'text-gray-900'}`}>${prod.precio?.toFixed(2) || '0.00'}</div>
                          <div className={`w-28 text-center py-2.5 font-bold ${isSelected ? 'text-white' : (prod.existencia <= 0 ? 'text-[#a4262c]' : 'text-gray-900')}`}>{prod.existencia || 0}</div>
                          <div className="flex-1"></div>
                      </div>
                    );
                  })}
             </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* 5. MOVIMIENTOS                                       */}
      {/* ==================================================== */}
      {subVistaInventario === 'movimientos' && p.i_reporte_mov && (
        <div className="flex-1 flex flex-col bg-white min-h-0">
          
          <div className="px-6 py-5 flex-none shrink-0 border-b border-gray-200 bg-white">
            <h2 className="text-gray-900 font-semibold text-xl mb-5">Historial de Movimientos</h2>
            
            <div className="flex gap-6 items-end">
               <div className="flex flex-col">
                  <label className="text-[12px] font-semibold text-gray-700 mb-1.5">Del día:</label>
                  <input 
                    type="date" 
                    value={fechaMovimientos}
                    onChange={(e) => setFechaMovimientos(e.target.value)}
                    className="border border-gray-300 border-b-gray-500 rounded-sm w-44 text-[13px] h-[32px] px-2 outline-none focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none bg-white text-gray-900"
                  />
               </div>
               
               <div className="flex flex-col">
                  <label className="text-[12px] font-semibold text-gray-700 mb-1.5">Buscar (Cajero o Prod):</label>
                  <div className="flex items-center border border-gray-300 border-b-gray-500 bg-white rounded-sm px-2 h-[32px] w-64 focus-within:border-[#0f6cbd] focus-within:border-b-2 hover:border-gray-400 transition-none">
                     <span className="text-[14px] text-gray-500 mr-2">🔍</span>
                     <input 
                       type="text" 
                       placeholder="Buscar..." 
                       value={filtroTextoMovimientos}
                       onChange={(e) => setFiltroTextoMovimientos(e.target.value)}
                       className="outline-none text-[13px] w-full text-gray-900 placeholder-gray-400 bg-transparent" 
                     />
                  </div>
               </div>

               <div className="flex flex-col">
                  <label className="text-[12px] font-semibold text-gray-700 mb-1.5">Tipo de Movimiento:</label>
                  <select 
                     value={filtroTipoMovimiento}
                     onChange={(e) => setFiltroTipoMovimiento(e.target.value)}
                     className="border border-gray-300 border-b-gray-500 rounded-sm outline-none w-48 text-[13px] h-[32px] px-2 bg-white text-gray-900 focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none"
                  >
                    <option value="Todos">- Todos -</option>
                    <option value="ENTRADAS">🟢 Entradas</option>
                    <option value="SALIDA">🔵 Salidas</option>
                    <option value="AJUSTE">🟠 Ajustes</option>
                    <option value="DEVOLUCIONES">🟣 Devoluciones</option>
                    <option value="CANCELACIONES">🔴 Cancelaciones</option>
                  </select>
               </div>
            </div>
          </div>
          
          <div className="flex-1 flex flex-col min-h-0 bg-white">
             {/* CABECERA TABLA MOVIMIENTOS */}
             <div className="flex bg-[#f3f2f1] border-b border-gray-200 text-[12px] text-gray-700 p-2 font-semibold flex-none shrink-0 w-full">
                 <div className="w-16 pl-2 text-center">Hora</div>
                 <div className="w-[280px] pl-4">Descripción del Producto</div>
                 <div className="w-24 text-center">Movimiento</div>
                 <div className="w-16 text-center">Había</div>
                 <div className="w-28 text-center">Tipo</div>
                 <div className="w-20 text-center">Cantidad</div>
                 <div className="w-16 text-center">Hay</div>
                 <div className="flex-1 pl-4">Cajero</div>
             </div>
             
             {/* CUERPO TABLA MOVIMIENTOS */}
             <div className="flex-1 flex flex-col w-full overflow-y-auto bg-white outline-none" tabIndex={0} onKeyDown={handleKeyDownMovimientos}>
                 {historialMovimientos.length === 0 ? (
                    <div className="p-8 text-center text-gray-500 font-medium mt-10">
                      No hay movimientos registrados para esta fecha y filtros.
                    </div>
                 ) : (
                    historialMovimientos.map((mov, idx) => {
                       const esImpar = idx % 2 !== 0;
                       const horaFormateada = new Date(mov.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                       
                       const isSelected = filaSelecMovimiento?._id === mov._id;
                       
                       // Calcular cuánto "Hay" después del movimiento
                       let hay = 0;
                       const habia = parseFloat(mov.habia) || 0;
                       const cant = parseFloat(mov.cantidad) || 0;
                       
                       if (mov.tipo === 'AJUSTE') hay = cant;
                       else if (mov.tipo === 'SALIDA') hay = habia - cant;
                       else hay = habia + cant; // ENTRADAS, CANCELACIONES, DEVOLUCIONES
                       
                       hay = Number(hay.toFixed(2)); // Evita decimales raros de Javascript
                       
                       return (
                          <div 
                             id={`row-mov-${mov._id || idx}`}
                             key={idx} 
                             onClick={() => setFilaSelecMovimiento(mov)}
                             className={`flex items-center border-b border-gray-100 w-full cursor-pointer transition-none ${isSelected ? 'bg-[#116dbd] text-white' : `text-gray-800 hover:bg-gray-50 ${esImpar ? 'bg-[#faf9f8]' : 'bg-white'}`}`}
                          >
                              <div className={`w-16 text-center py-2.5 text-[12px] font-mono ${isSelected ? 'text-white' : 'text-gray-500'}`}>{horaFormateada}</div>
                              <div className={`w-[280px] pl-4 py-2.5 truncate text-[13px] font-medium ${isSelected ? 'text-white' : 'text-gray-900'}`}>{mov.descripcion}</div>
                              <div className={`w-24 text-center py-2.5 text-[12px] font-mono ${isSelected ? 'text-white' : 'text-gray-500'}`}>{mov.folio || 'N/A'}</div>
                              <div className={`w-16 text-center py-2.5 text-[13px] font-semibold ${isSelected ? 'text-white' : 'text-gray-500'}`}>{mov.habia}</div>
                              <div className="w-28 flex justify-center py-2.5">{renderPastillaMovimiento(mov.tipo, isSelected)}</div>
                              <div className={`w-20 text-center py-2.5 text-[13px] font-bold ${isSelected ? 'text-white' : 'text-gray-900'}`}>{mov.cantidad}</div>
                              <div className={`w-16 text-center py-2.5 text-[13px] font-bold ${isSelected ? 'text-white' : 'text-[#0f6cbd]'}`}>{hay}</div>
                              <div className={`flex-1 pl-4 py-2.5 truncate text-[13px] ${isSelected ? 'text-white' : 'text-gray-600'}`}>{mov.cajero}</div>
                          </div>
                       )
                    })
                 )}
             </div>
          </div>
          
          <div className="bg-[#f3f2f1] border-t border-gray-200 px-6 py-3 flex justify-end gap-3 flex-none shrink-0">
             <button 
                onClick={imprimirMovimientoSeleccionado}
                className="bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold px-4 py-1.5 rounded-md shadow-sm flex items-center gap-2 outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none"
             >
               <span className="text-[#0f6cbd]">🖨️</span> Imprimir Selección
             </button>
             <button 
                onClick={imprimirTodosLosMovimientos}
                className="bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold px-4 py-1.5 rounded-md shadow-sm flex items-center gap-2 outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none"
             >
               <span className="text-[#107c10]">🖨️</span> Imprimir Todo
             </button>
          </div>
        </div>
      )}
    </div>
  );
};     