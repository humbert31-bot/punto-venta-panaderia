import React, { useState, useEffect, useRef } from 'react';
import { db } from '../db.js';

export const ProductosF3 = ({
  usuarioActual,
  showToast,
  setActiveModal,
  setVista,
  subVistaProductos, setSubVistaProductos,
  nuevoCodigo, setNuevoCodigo,
  nuevaDesc, setNuevaDesc,
  nuevoPrecio, setNuevoPrecio,
  nuevoCosto, setNuevoCosto,
  nuevaExistencia, setNuevaExistencia,
  aGranel, setAGranel,
  nuevoPrecioMayoreo, setNuevoPrecioMayoreo,
  guardarProducto,
  busquedaMod, setBusquedaMod,
  prodAModificar, setProdAModificar,
  buscarParaModificar, guardarModificacion, eliminarProductoF3,
  busquedaEliminar, setBusquedaEliminar,
  prodAEliminar, setProdAEliminar, buscarParaEliminar
}) => {

  const [codigoExiste, setCodigoExiste] = useState(false);

  // --- 1. REFERENCIAS PARA EL FLUJO MANOS LIBRES ---
  const codigoRef = useRef(null);
  const descRef = useRef(null);
  const costoRef = useRef(null);
  const precioRef = useRef(null);
  const mayoreoRef = useRef(null); 
  const existenciaRef = useRef(null);
  const guardarRef = useRef(null);

  const busquedaModRef = useRef(null);
  const modDescRef = useRef(null);
  const modCostoRef = useRef(null);
  const modPrecioRef = useRef(null);
  const modMayoreoRef = useRef(null); 
  const modExistenciaRef = useRef(null);
  const modGuardarRef = useRef(null);

  const busquedaElimRef = useRef(null);
  const btnEliminarRef = useRef(null);

  // --- 2. CONTROLADORES DE EVENTOS ---
  const handleKeyDown = (e, nextRef, prevRef) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextRef?.current?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      prevRef?.current?.focus();
    }
  };

  const handleFocus = (e) => {
    e.target.select();
  };

  // --- 3. GESTIÓN DEL MENÚ INTELIGENTE ---
  const p = usuarioActual?.permisos || {};

  const handleMenuClick = (vista) => {
    if (vista === 'nuevo' && !p.p_crear) { setActiveModal('auth_productos_nuevo'); return; }
    if (vista === 'modificar' && !p.p_modificar) { setActiveModal('auth_productos_modificar'); return; }
    if (vista === 'eliminar' && !p.p_eliminar) { setActiveModal('auth_productos_eliminar'); return; }

    if (subVistaProductos === vista) {
      if (vista === 'nuevo') limpiarFormularioNuevo();
      else if (vista === 'modificar') { setProdAModificar(null); setBusquedaMod(''); setTimeout(() => busquedaModRef.current?.focus(), 0); }
      else if (vista === 'eliminar') { setProdAEliminar(null); setBusquedaEliminar(''); setTimeout(() => busquedaElimRef.current?.focus(), 0); }
    } else {
      setSubVistaProductos(vista);
    }
  };

  // GUARDIÁN DE SEGURIDAD
  useEffect(() => {
    if (subVistaProductos === 'nuevo' && !p.p_crear) {
      if (p.p_modificar) setSubVistaProductos('modificar');
      else if (p.p_eliminar) setSubVistaProductos('eliminar');
    }

    if (subVistaProductos === 'modificar' && !p.p_modificar && !prodAModificar) {
      if (p.p_crear) setSubVistaProductos('nuevo');
      else if (p.p_eliminar) setSubVistaProductos('eliminar');
    }

    if (subVistaProductos === 'eliminar' && !p.p_eliminar && !prodAEliminar) {
      if (p.p_crear) setSubVistaProductos('nuevo');
      else if (p.p_modificar) setSubVistaProductos('modificar');
    }
  }, [subVistaProductos, p, prodAModificar, prodAEliminar, setSubVistaProductos]);

  // AUTO-FOCUS
  useEffect(() => {
    if (subVistaProductos === 'nuevo') {
      setTimeout(() => codigoRef.current?.focus(), 50);
    } else if (subVistaProductos === 'modificar') {
      if (!prodAModificar) setTimeout(() => busquedaModRef.current?.focus(), 50);
    } else if (subVistaProductos === 'eliminar') {
      if (!prodAEliminar) setTimeout(() => busquedaElimRef.current?.focus(), 50);
    }
  }, [subVistaProductos]);

  useEffect(() => {
    const revisarCodigo = async () => {
      if (!nuevoCodigo.trim()) {
        setCodigoExiste(false);
        return;
      }
      try {
        await db.get(nuevoCodigo.trim().toUpperCase());
        setCodigoExiste(true);
      } catch (error) {
        setCodigoExiste(false);
      }
    };
    revisarCodigo();
  }, [nuevoCodigo]);

  // --- LIMPIEZA Y GUARDADO ---
  const limpiarFormularioNuevo = () => {
    setNuevoCodigo('');
    setNuevaDesc('');
    setNuevoPrecio('');
    setNuevoCosto('');
    setNuevaExistencia('');
    if (setAGranel) setAGranel(false);
    if (setNuevoPrecioMayoreo) setNuevoPrecioMayoreo('');
    setCodigoExiste(false);
    setTimeout(() => codigoRef.current?.focus(), 50);
  };

  const handleGuardarNuevo = async () => {
    if (guardarProducto) await guardarProducto();
    limpiarFormularioNuevo();
  };

  const ejecutarBuscarParaModificar = async (e) => {
    if (e) e.preventDefault(); if (!busquedaMod.trim()) return;
    try {
      const doc = await db.get(busquedaMod.trim().toUpperCase());
      setProdAModificar({
        ...doc,
        costo: doc.costo || 0,
        precio: doc.precio || 0,
        existencia: doc.existencia || 0,
        a_granel: doc.a_granel || false,
        precio_mayoreo: doc.precio_mayoreo || 0
      });
      setTimeout(() => modDescRef.current?.focus(), 50);
    } catch (err) { showToast("El código no existe.", 'error'); setProdAModificar(null); }
  };

  const ejecutarBuscarParaEliminar = async (e) => {
    if (e) e.preventDefault(); if (!busquedaEliminar.trim()) return;
    try {
      const doc = await db.get(busquedaEliminar.trim().toUpperCase());
      setProdAEliminar(doc);
      setTimeout(() => btnEliminarRef.current?.focus(), 50);
    } catch (err) { showToast("Código no existe.", 'error'); setProdAEliminar(null); }
  };

  const handleGuardarModificacion = async () => {
    if (guardarModificacion) await guardarModificacion();
    setProdAModificar(null);
    setBusquedaMod('');
    setTimeout(() => busquedaModRef.current?.focus(), 50);
  };

  const handleEliminarProducto = async () => {
    if (eliminarProductoF3) await eliminarProductoF3(true);
    setProdAEliminar(null);
    setBusquedaEliminar('');
    setTimeout(() => busquedaElimRef.current?.focus(), 50);
  };

  return (
    <div className="flex-1 flex flex-col bg-white min-h-0 relative overflow-hidden font-sans">

      {/* TITULO DE LA PESTAÑA FLUENT */}
      <div className="bg-amber-500 text-white font-semibold px-3 py-0 text-lg shadow-sm flex-none shrink-0 flex items-center gap-2">
        <span></span> Gestión de Productos
      </div>

      {/* SUB-MENU FLUENT */}
      <div className="bg-[#f3f2f1] border-b border-gray-200 flex-none flex p-2 gap-2 shrink-0">
        <button onClick={() => handleMenuClick('nuevo')} className={`bg-white border ${subVistaProductos === 'nuevo' ? 'border-[#0f6cbd] shadow-sm text-[#0f6cbd]' : 'border-gray-300 shadow-sm text-gray-800'} px-4 py-1.5 text-[13px] font-semibold flex items-center gap-2 hover:bg-gray-50 rounded-md outline-none transition-none focus:outline-2 focus:outline-[#0f6cbd] ${!p.p_crear ? 'opacity-50 cursor-not-allowed' : ''}`}>
          <span className={p.p_crear ? "text-[#0f6cbd]" : "text-gray-400"}>{p.p_crear ? '➕' : '🔒'}</span> Nuevo
        </button>
        <button onClick={() => handleMenuClick('modificar')} className={`bg-white border ${subVistaProductos === 'modificar' ? 'border-[#0f6cbd] shadow-sm text-[#0f6cbd]' : 'border-gray-300 shadow-sm text-gray-800'} px-4 py-1.5 text-[13px] font-semibold flex items-center gap-2 hover:bg-gray-50 rounded-md outline-none transition-none focus:outline-2 focus:outline-[#0f6cbd] ${!p.p_modificar ? 'opacity-50 cursor-not-allowed' : ''}`}>
          <span className={p.p_modificar ? "text-[#975a16]" : "text-gray-400"}>{p.p_modificar ? '✏️' : '🔒'}</span> Modificar
        </button>
        <button onClick={() => handleMenuClick('eliminar')} className={`bg-white border ${subVistaProductos === 'eliminar' ? 'border-[#0f6cbd] shadow-sm text-[#0f6cbd]' : 'border-gray-300 shadow-sm text-gray-800'} px-4 py-1.5 text-[13px] font-semibold flex items-center gap-2 hover:bg-gray-50 rounded-md outline-none transition-none focus:outline-2 focus:outline-[#0f6cbd] ${!p.p_eliminar ? 'opacity-50 cursor-not-allowed' : ''}`}>
          <span className={p.p_eliminar ? "text-[#a4262c]" : "text-gray-400"}>{p.p_eliminar ? '🗑️' : '🔒'}</span> Eliminar
        </button>
      </div>

      {/* --- 1. NUEVO PRODUCTO --- */}
      {subVistaProductos === 'nuevo' && p.p_crear && (
        <div className="flex-1 flex flex-col overflow-hidden bg-[#faf9f8] min-h-0">
          <div className="px-8 pt-6 pb-2 flex-none shrink-0">
            <h2 className="text-gray-900 font-semibold text-xl">Nuevo Producto</h2>
          </div>

          <div className="border-b border-gray-200 flex items-center mx-8 flex-none shrink-0">
            <div className="bg-white border border-gray-200 border-b-white px-4 py-1.5 text-[13px] font-semibold text-gray-800 flex items-center gap-2 relative top-[1px] rounded-t-md">
              <span className="text-[#0f6cbd]">🪟</span> Detalles del Producto
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-8 relative min-h-0">
            <div className="flex flex-col gap-4 max-w-[650px] bg-white p-6 border border-gray-200 shadow-sm rounded-md">

              <div className="flex items-center">
                <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Código de Barras</label>
                <input
                  ref={codigoRef}
                  type="text"
                  className={`border border-gray-300 border-b-gray-500 rounded-sm h-[32px] px-3 outline-none text-[13px] transition-none w-[260px] uppercase ${codigoExiste ? 'border-[#a4262c] border-b-[#a4262c] focus:border-[#a4262c] focus:border-b-2 bg-[#fde7e9] text-[#a4262c]' : 'focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 bg-white text-gray-900'}`}
                  value={nuevoCodigo}
                  onChange={(e) => setNuevoCodigo(e.target.value.toUpperCase())}
                  onKeyDown={(e) => handleKeyDown(e, descRef, null)}
                  onFocus={handleFocus}
                />
                {codigoExiste && (
                  <div className="ml-3 flex items-center gap-2 bg-[#fde7e9] border border-[#a4262c] px-3 py-1 rounded-sm text-[12px] text-[#a4262c] font-semibold shadow-sm">
                    ⚠️ Ya existe el código
                  </div>
                )}
              </div>

              <div className="flex items-center">
                <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Descripción</label>
                <input
                  ref={descRef}
                  type="text"
                  className="border border-gray-300 border-b-gray-500 rounded-sm h-[32px] px-3 outline-none text-[13px] w-[420px] bg-white text-gray-900 focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none"
                  value={nuevaDesc}
                  onChange={(e) => setNuevaDesc(e.target.value)}
                  onKeyDown={(e) => handleKeyDown(e, costoRef, codigoRef)}
                  onFocus={handleFocus}
                />
              </div>

              <div className="flex items-center mt-1">
                <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Se vende</label>
                <div className="flex gap-6 items-center text-[13px] text-gray-800">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="radio" name="venta_nuevo" checked={!aGranel} onChange={() => setAGranel && setAGranel(false)} className="accent-[#0f6cbd] w-4 h-4" /> Por Unidad/Pza
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="radio" name="venta_nuevo" checked={aGranel} onChange={() => setAGranel && setAGranel(true)} className="accent-[#0f6cbd] w-4 h-4" /> A Granel
                  </label>
                </div>
              </div>

              <div className="flex items-center mt-1">
                <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Precio Costo</label>
                <div className="flex items-center border border-gray-300 border-b-gray-500 rounded-sm bg-white h-[32px] w-[120px] focus-within:border-[#0f6cbd] focus-within:border-b-2 transition-none hover:border-gray-400">
                  <span className="text-gray-500 px-2 text-[13px] font-semibold border-r border-gray-200 h-full flex items-center bg-[#f3f2f1]">$</span>
                  <input
                    ref={costoRef}
                    type="number" step="0.50" min="0" placeholder="0.00"
                    className="outline-none w-full text-right pr-2 text-[13px] text-gray-900 bg-transparent"
                    value={nuevoCosto}
                    onChange={(e) => setNuevoCosto(e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, precioRef, descRef)}
                    onFocus={handleFocus}
                  />
                </div>
              </div>

              <div className="flex items-center">
                <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Precio Venta</label>
                <div className="flex items-center border border-gray-300 border-b-gray-500 rounded-sm bg-white h-[32px] w-[120px] focus-within:border-[#0f6cbd] focus-within:border-b-2 transition-none hover:border-gray-400">
                  <span className="text-gray-500 px-2 text-[13px] font-semibold border-r border-gray-200 h-full flex items-center bg-[#f3f2f1]">$</span>
                  <input
                    ref={precioRef}
                    type="number" step="0.50" min="0" placeholder="0.00"
                    className="outline-none w-full text-right pr-2 text-[13px] text-gray-900 bg-transparent"
                    value={nuevoPrecio}
                    onChange={(e) => setNuevoPrecio(e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, mayoreoRef, costoRef)}
                    onFocus={handleFocus}
                  />
                </div>
              </div>

              <div className="flex items-center">
                <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-[#5c2d91]">Precio Mayoreo (F11)</label>
                <div className="flex items-center border border-gray-300 border-b-gray-500 rounded-sm bg-white h-[32px] w-[120px] focus-within:border-[#5c2d91] focus-within:border-b-2 transition-none hover:border-gray-400">
                  <span className="text-gray-500 px-2 text-[13px] font-semibold border-r border-gray-200 h-full flex items-center bg-[#f3f2f1]">$</span>
                  <input
                    ref={mayoreoRef}
                    type="number" step="0.50" min="0" placeholder="0.00"
                    className="outline-none w-full text-right pr-2 text-[13px] text-[#5c2d91] font-semibold bg-transparent"
                    value={nuevoPrecioMayoreo}
                    onChange={(e) => setNuevoPrecioMayoreo(e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, existenciaRef, precioRef)}
                    onFocus={handleFocus}
                  />
                </div>
              </div>

              <div className="flex items-center mt-4 mb-1 w-full max-w-[570px]">
                <div className="flex-1 border-t border-gray-200"></div>
                <span className="px-3 font-semibold text-[11px] text-gray-500 uppercase tracking-wider">Inventario Inicial</span>
                <div className="flex-1 border-t border-gray-200"></div>
              </div>

              <div className="flex items-center">
                <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Cantidad Actual</label>
                <input
                  ref={existenciaRef}
                  type="number"
                  step="1"
                  min="0"
                  placeholder="0"
                  className="border border-gray-300 border-b-gray-500 rounded-sm h-[32px] px-3 outline-none w-[120px] text-right text-[13px] bg-white text-gray-900 focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none"
                  value={nuevaExistencia}
                  onChange={(e) => setNuevaExistencia(e.target.value)}
                  onKeyDown={(e) => handleKeyDown(e, guardarRef, mayoreoRef)}
                  onFocus={handleFocus}
                />
              </div>

              <div className="flex items-center mt-6">
                <div className="w-[150px]"></div>
                <button
                  id="btn-guardar-nuevo"
                  ref={guardarRef}
                  onClick={handleGuardarNuevo}
                  disabled={codigoExiste}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                      e.preventDefault();
                      document.getElementById('btn-cancelar-nuevo')?.focus();
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      existenciaRef.current?.focus();
                    }
                  }}
                  className={`px-5 py-1.5 text-[13px] font-semibold rounded-md shadow-sm flex items-center gap-2 transition-none outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0f6cbd] ${codigoExiste ? 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200' : 'bg-[#0f6cbd] hover:bg-[#115ea3] focus:bg-[#115ea3] text-white'}`}
                >
                  <span>✓</span> Guardar Producto
                </button>
                <button
                  id="btn-cancelar-nuevo"
                  type="button"
                  onClick={limpiarFormularioNuevo}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                      e.preventDefault();
                      document.getElementById('btn-guardar-nuevo')?.focus();
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      existenciaRef.current?.focus();
                    }
                  }}
                  className="bg-white border border-gray-300 text-gray-800 px-5 py-1.5 text-[13px] font-semibold rounded-md shadow-sm flex items-center gap-2 hover:bg-gray-50 focus:bg-gray-100 outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0f6cbd] ml-3 transition-none"
                >
                  <span>X</span> Cancelar
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* --- 2. MODIFICAR PRODUCTO --- */}
      {subVistaProductos === 'modificar' && p.p_modificar && (
        <div className="flex-1 flex flex-col overflow-hidden bg-[#faf9f8] min-h-0">
          {!prodAModificar ? (
            <div className="flex-1 overflow-y-auto">
              <form onSubmit={ejecutarBuscarParaModificar} className="w-[500px] bg-white border border-gray-200 rounded-md shadow-sm mx-auto mt-12 p-8 flex flex-col items-center">
                <h3 className="text-xl font-semibold mb-6 text-gray-900 text-center">Modificar Producto</h3>
                <label className="text-[13px] text-gray-700 font-semibold mb-2">Código del Producto:</label>
                <input
                  ref={busquedaModRef}
                  type="text"
                  value={busquedaMod}
                  onChange={(e) => setBusquedaMod(e.target.value.toUpperCase())}
                  onFocus={handleFocus}
                  className="border border-gray-300 border-b-gray-500 rounded-sm outline-none h-[36px] w-[340px] mb-6 text-gray-900 px-3 text-center text-lg font-bold uppercase focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none"
                />
                <button type="submit" className="w-[340px] bg-[#0f6cbd] hover:bg-[#115ea3] text-white rounded-md py-1.5 flex items-center justify-center gap-2 shadow-sm font-semibold text-[13px] outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd] transition-none">
                  <span>🔍</span> Buscar
                </button>
              </form>
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-8 pt-6 pb-2 flex-none shrink-0">
                <h2 className="text-gray-900 font-semibold text-xl">Modificar Producto</h2>
              </div>

              <div className="border-b border-gray-200 flex items-center mx-8 flex-none shrink-0">
                <div className="bg-white border border-gray-200 border-b-white px-4 py-1.5 text-[13px] font-semibold text-gray-800 flex items-center gap-2 relative top-[1px] rounded-t-md">
                  <span className="text-[#975a16]">📝</span> Producto Seleccionado
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-8 relative min-h-0 text-gray-900">
                <div className="flex flex-col gap-4 max-w-[650px] bg-white p-6 border border-gray-200 shadow-sm rounded-md">

                  <div className="flex items-center">
                    <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Código de Barras</label>
                    <input type="text" className="border border-gray-300 border-b-gray-300 bg-gray-100 text-gray-500 outline-none px-3 h-[32px] w-[260px] rounded-sm cursor-not-allowed uppercase text-[13px] transition-none" value={prodAModificar._id} readOnly />
                  </div>

                  <div className="flex items-center">
                    <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Descripción</label>
                    <input
                      ref={modDescRef}
                      type="text"
                      className="border border-gray-300 border-b-gray-500 rounded-sm h-[32px] px-3 outline-none text-[13px] w-[420px] bg-white text-gray-900 focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none"
                      value={prodAModificar.descripcion}
                      onChange={(e) => setProdAModificar({ ...prodAModificar, descripcion: e.target.value })}
                      onKeyDown={(e) => handleKeyDown(e, modCostoRef, null)}
                      onFocus={handleFocus}
                    />
                  </div>

                  <div className="flex items-center mt-1">
                    <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Se vende</label>
                    <div className="flex gap-6 items-center text-[13px] text-gray-800">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="radio" name="venta_mod" checked={!prodAModificar.a_granel} onChange={() => setProdAModificar({ ...prodAModificar, a_granel: false })} className="accent-[#0f6cbd] w-4 h-4" /> Por Unidad/Pza
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="radio" name="venta_mod" checked={prodAModificar.a_granel} onChange={() => setProdAModificar({ ...prodAModificar, a_granel: true })} className="accent-[#0f6cbd] w-4 h-4" /> A Granel
                      </label>
                    </div>
                  </div>

                  <div className="flex items-center mt-1">
                    <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Precio Costo</label>
                    <div className="flex items-center border border-gray-300 border-b-gray-500 rounded-sm bg-white h-[32px] w-[120px] focus-within:border-[#0f6cbd] focus-within:border-b-2 transition-none hover:border-gray-400">
                      <span className="text-gray-500 px-2 text-[13px] font-semibold border-r border-gray-200 h-full flex items-center bg-[#f3f2f1]">$</span>
                      <input
                        ref={modCostoRef}
                        type="number" step="0.50"
                        className="outline-none w-full text-right pr-2 text-[13px] text-gray-900 bg-transparent"
                        value={prodAModificar.costo}
                        onChange={(e) => setProdAModificar({ ...prodAModificar, costo: parseFloat(e.target.value) || 0 })}
                        onKeyDown={(e) => handleKeyDown(e, modPrecioRef, modDescRef)}
                        onFocus={handleFocus}
                      />
                    </div>
                  </div>

                  <div className="flex items-center">
                    <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Precio Venta</label>
                    <div className="flex items-center border border-gray-300 border-b-gray-500 rounded-sm bg-white h-[32px] w-[120px] focus-within:border-[#0f6cbd] focus-within:border-b-2 transition-none hover:border-gray-400">
                      <span className="text-gray-500 px-2 text-[13px] font-semibold border-r border-gray-200 h-full flex items-center bg-[#f3f2f1]">$</span>
                      <input
                        ref={modPrecioRef}
                        type="number" step="0.50"
                        className="outline-none w-full text-right pr-2 text-[13px] text-gray-900 bg-transparent"
                        value={prodAModificar.precio}
                        onChange={(e) => setProdAModificar({ ...prodAModificar, precio: parseFloat(e.target.value) || 0 })}
                        onKeyDown={(e) => handleKeyDown(e, modMayoreoRef, modCostoRef)}
                        onFocus={handleFocus}
                      />
                    </div>
                  </div>

                  <div className="flex items-center">
                    <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-[#5c2d91]">Precio Mayoreo (F11)</label>
                    <div className="flex items-center border border-gray-300 border-b-gray-500 rounded-sm bg-white h-[32px] w-[120px] focus-within:border-[#5c2d91] focus-within:border-b-2 transition-none hover:border-gray-400">
                      <span className="text-gray-500 px-2 text-[13px] font-semibold border-r border-gray-200 h-full flex items-center bg-[#f3f2f1]">$</span>
                      <input
                        ref={modMayoreoRef}
                        type="number" step="0.50"
                        className="outline-none w-full text-right pr-2 text-[13px] text-[#5c2d91] font-semibold bg-transparent"
                        value={prodAModificar.precio_mayoreo !== undefined ? prodAModificar.precio_mayoreo : ''}
                        onChange={(e) => setProdAModificar({ ...prodAModificar, precio_mayoreo: parseFloat(e.target.value) || 0 })}
                        onKeyDown={(e) => handleKeyDown(e, modExistenciaRef, modPrecioRef)}
                        onFocus={handleFocus}
                      />
                    </div>
                  </div>

                  <div className="flex items-center mt-4 mb-1 w-full max-w-[570px]">
                    <div className="flex-1 border-t border-gray-200"></div>
                    <span className="px-3 font-semibold text-[11px] text-gray-500 uppercase tracking-wider">Inventario</span>
                    <div className="flex-1 border-t border-gray-200"></div>
                  </div>

                  <div className="flex items-center">
                    <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Cantidad Actual</label>
                    <input
                      ref={modExistenciaRef}
                      type="number"
                      step="1"
                      className="border border-gray-300 border-b-gray-500 rounded-sm h-[32px] px-3 outline-none w-[120px] text-right text-[13px] bg-white text-gray-900 focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none"
                      value={prodAModificar.existencia}
                      onChange={(e) => setProdAModificar({ ...prodAModificar, existencia: parseInt(e.target.value) || 0 })}
                      onKeyDown={(e) => handleKeyDown(e, modGuardarRef, modMayoreoRef)}
                      onFocus={handleFocus}
                    />
                  </div>

                  <div className="flex items-center mt-6">
                    <div className="w-[150px]"></div>
                    <button
                      id="btn-guardar-mod"
                      ref={modGuardarRef}
                      onClick={handleGuardarModificacion}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                          e.preventDefault();
                          document.getElementById('btn-cancelar-mod')?.focus();
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          modExistenciaRef.current?.focus();
                        }
                      }}
                      className="px-5 py-1.5 bg-[#0f6cbd] hover:bg-[#115ea3] focus:bg-[#115ea3] text-[13px] text-white font-semibold rounded-md shadow-sm flex items-center gap-2 transition-none outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0f6cbd]"
                    >
                      <span>✓</span> Guardar Producto
                    </button>
                    <button
                      id="btn-cancelar-mod"
                      type="button"
                      onClick={() => {
                        setProdAModificar(null);
                        setBusquedaMod('');
                        setTimeout(() => busquedaModRef.current?.focus(), 50);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                          e.preventDefault();
                          document.getElementById('btn-guardar-mod')?.focus();
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          modExistenciaRef.current?.focus();
                        }
                      }}
                      className="bg-white border border-gray-300 text-gray-800 px-5 py-1.5 text-[13px] font-semibold rounded-md shadow-sm flex items-center gap-2 hover:bg-gray-50 focus:bg-gray-100 outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0f6cbd] ml-3 transition-none"
                    >
                      <span>X</span> Cancelar
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* --- 3. ELIMINAR PRODUCTO --- */}
      {subVistaProductos === 'eliminar' && p.p_eliminar && (
        <div className="flex-1 flex flex-col overflow-hidden bg-[#faf9f8] min-h-0">
          {!prodAEliminar ? (
            <div className="flex-1 overflow-y-auto">
              <form onSubmit={ejecutarBuscarParaEliminar} className="w-[500px] bg-white border border-gray-200 rounded-md shadow-sm mx-auto mt-12 p-8 flex flex-col items-center">
                <h3 className="text-xl font-semibold mb-6 text-[#a4262c] text-center">Eliminar Producto</h3>
                <label className="text-[13px] text-gray-700 font-semibold mb-2">Código del Producto:</label>
                <input
                  ref={busquedaElimRef}
                  type="text"
                  value={busquedaEliminar}
                  onChange={(e) => setBusquedaEliminar(e.target.value.toUpperCase())}
                  onFocus={handleFocus}
                  className="border border-gray-300 border-b-gray-500 rounded-sm outline-none h-[36px] w-[340px] mb-6 text-gray-900 px-3 text-center text-lg font-bold uppercase focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none"
                />
                <button type="submit" className="w-[340px] bg-[#0f6cbd] hover:bg-[#115ea3] text-white rounded-md py-1.5 flex items-center justify-center gap-2 shadow-sm font-semibold text-[13px] outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd] transition-none">
                  <span>✓</span> Buscar para Eliminar
                </button>
              </form>
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-8 pt-6 pb-2 flex-none shrink-0">
                <h2 className="text-[#a4262c] font-semibold text-xl">Eliminar Producto</h2>
              </div>

              <div className="flex-1 overflow-y-auto p-8 relative min-h-0 text-gray-900">
                <div className="flex flex-col gap-4 max-w-[650px] bg-white p-6 border border-[#fde7e9] shadow-sm rounded-md">

                  <div className="bg-[#fde7e9] border-l-4 border-[#a4262c] p-3 mb-2 rounded-sm">
                    <p className="text-[#a4262c] text-[13px] font-semibold">Verifica la información antes de eliminar. Esta acción no se puede deshacer.</p>
                  </div>

                  <div className="flex items-center">
                    <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Código:</label>
                    <input type="text" className="border border-gray-300 border-b-gray-300 bg-gray-100 text-gray-500 outline-none px-3 h-[32px] w-[260px] rounded-sm cursor-not-allowed uppercase font-mono text-[13px] transition-none" value={prodAEliminar._id} readOnly />
                  </div>
                  <div className="flex items-center">
                    <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Descripción:</label>
                    <input type="text" className="border border-gray-300 border-b-gray-300 bg-gray-100 text-gray-500 outline-none px-3 h-[32px] w-[420px] rounded-sm cursor-not-allowed text-[13px] transition-none" value={prodAEliminar.descripcion} readOnly />
                  </div>
                  <div className="flex items-center mt-1">
                    <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Se vende:</label>
                    <input type="text" className="border border-gray-300 border-b-gray-300 bg-gray-100 text-gray-500 outline-none px-3 h-[32px] w-[140px] rounded-sm cursor-not-allowed text-[13px] transition-none" value={prodAEliminar.a_granel ? "A Granel" : "Por Unidad"} readOnly />
                  </div>
                  <div className="flex items-center mt-1">
                    <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Precio Costo:</label>
                    <input type="text" className="border border-gray-300 border-b-gray-300 bg-gray-100 text-gray-500 outline-none px-3 h-[32px] w-[120px] rounded-sm text-left cursor-not-allowed text-[13px] transition-none" value={`$${(prodAEliminar.costo || 0).toFixed(2)}`} readOnly />
                  </div>
                  <div className="flex items-center mt-1">
                    <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-gray-700">Precio Venta:</label>
                    <input type="text" className="border border-gray-300 border-b-gray-300 bg-gray-100 text-gray-500 outline-none px-3 h-[32px] w-[120px] rounded-sm text-left cursor-not-allowed text-[13px] transition-none" value={`$${(prodAEliminar.precio || 0).toFixed(2)}`} readOnly />
                  </div>
                  <div className="flex items-center mt-1">
                    <label className="w-[150px] text-right pr-4 text-[13px] font-semibold text-[#5c2d91]">Precio Mayoreo:</label>
                    <input type="text" className="border border-gray-300 border-b-gray-300 bg-[#f3e8ff] text-[#5c2d91] font-semibold outline-none px-3 h-[32px] w-[120px] rounded-sm text-left cursor-not-allowed text-[13px] transition-none" value={`$${(prodAEliminar.precio_mayoreo || 0).toFixed(2)}`} readOnly />
                  </div>

                  <div className="flex items-center mt-6">
                    <div className="w-[150px]"></div>
                    <button
                      id="btn-eliminar-prod"
                      ref={btnEliminarRef}
                      onClick={handleEliminarProducto}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                          e.preventDefault();
                          document.getElementById('btn-cancelar-eliminar')?.focus();
                        }
                      }}
                      className="bg-[#a4262c] hover:bg-[#8e1f26] focus:bg-[#8e1f26] text-white px-5 py-1.5 text-[13px] font-semibold rounded-md shadow-sm flex items-center gap-2 outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#a4262c] transition-none"
                    >
                      <span>🗑️</span> Eliminar este Producto
                    </button>

                    <button
                      id="btn-cancelar-eliminar"
                      type="button"
                      onClick={() => {
                        setProdAEliminar(null);
                        setBusquedaEliminar('');
                        setTimeout(() => busquedaElimRef.current?.focus(), 50);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                          e.preventDefault();
                          document.getElementById('btn-eliminar-prod')?.focus();
                        }
                      }}
                      className="bg-white border border-gray-300 text-gray-800 px-5 py-1.5 text-[13px] font-semibold rounded-md shadow-sm flex items-center gap-2 hover:bg-gray-50 focus:bg-gray-100 outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0f6cbd] ml-3 transition-none"
                    >
                      <span>X</span> Cancelar
                    </button>
                  </div>

                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};