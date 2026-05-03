import React from 'react';

export const TabBar = ({ activeTab, setVista, setActiveModal, usuarioActual }) => {
  
  // Evaluamos los permisos del usuario actual
  const p = usuarioActual?.permisos || {};
  
  // Definimos qué se necesita para entrar a cada pestaña
  const permisoProductos = p.p_crear || p.p_modificar || p.p_eliminar;
  const permisoInventario = p.i_agregar || p.i_ajustar || p.i_bajos || p.i_reporte_inv || p.i_reporte_mov;
  const permisoConfig = p.o_configuracion;
  const permisoCorte = p.o_corte;

  // 👇 NUEVA FUNCIÓN DE ESTILOS (Estilo Botones Fluent) 👇
  const getTabClass = (tabName, tienePermiso) => {
    // Clase base que comparten todos los botones
    const baseStyle = "px-3 py-1.5 text-[12px] rounded-sm flex items-center gap-1.5 transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]";
    
    if (activeTab === tabName) {
      // Botón Activo: Fondo azul muy clarito, borde azul y texto azul
      return `${baseStyle} bg-[#f0f6ff] border border-[#0f6cbd] font-semibold text-[#0f6cbd] shadow-sm`;
    }
    if (!tienePermiso) {
      // Botón Sin Permiso: Fondo gris, texto gris claro
      return `${baseStyle} bg-gray-50 border border-gray-200 text-gray-400 font-medium cursor-not-allowed`;
    }
    // Botón Normal Inactivo: Fondo blanco, borde gris, texto oscuro
    return `${baseStyle} bg-white border border-gray-300 text-gray-800 font-medium hover:bg-gray-50 shadow-sm cursor-pointer`;
  };

  const handleTabClick = (destino, tienePermiso, modalAuthStr, subDestino = null) => {
    if (tienePermiso) {
      setVista(destino, subDestino);
    } else {
      setActiveModal(modalAuthStr);
    }
  };

  return (
    // 👇 CONTENEDOR MODIFICADO: py-2, gap-2 y items-center para centrar los botones 👇
    <div className="bg-[#f3f2f1] border-b border-gray-200 flex px-4 py-2 gap-2 items-center flex-none shrink-0 overflow-x-auto">
      
      {/* 📄 F1 VENTAS */}
      <button 
        onClick={() => setVista('principal')} 
        className={getTabClass('F1', true)}
      >
        <span className={activeTab === 'F1' ? "text-[#0f6cbd] text-[14px]" : "text-gray-500 text-[14px]"}>📄</span> F1 Ventas
      </button>

      {/* 🚚 NUEVO BOTÓN: F2 PEDIDOS (Lógica pendiente) */}
      <button 
        onClick={() => {
          // TODO: Conectar lógica de pedidos más adelante
          // Ejemplo: handleTabClick('pedidos', true, 'auth_pedidos')
        }} 
        className={getTabClass('F2', true)}
      >
        <span className={activeTab === 'F2' ? "text-[#0f6cbd] text-[14px]" : "text-gray-500 text-[14px]"}>🚚</span> F2 Pedidos
      </button>

      {/* 📋 F3 PRODUCTOS */}
      <button 
        onClick={() => handleTabClick('productos', permisoProductos, 'auth_productos')} 
        className={getTabClass('F3', permisoProductos)}
      >
        <span className={!permisoProductos ? "text-gray-400 text-[14px]" : activeTab === 'F3' ? "text-[#0f6cbd] text-[14px]" : "text-gray-500 text-[14px]"}>{permisoProductos ? '📋' : '🔒'}</span> F3 Productos
      </button>

      {/* 📦 F4 INVENTARIO */}
      <button 
        onClick={() => handleTabClick('inventario', permisoInventario, 'auth_inventario')} 
        className={getTabClass('F4', permisoInventario)}
      >
        <span className={!permisoInventario ? "text-gray-400 text-[14px]" : activeTab === 'F4' ? "text-[#0f6cbd] text-[14px]" : "text-gray-500 text-[14px]"}>{permisoInventario ? '📦' : '🔒'}</span> F4 Inventario
      </button>
      
      {/* ⚙️ CONFIGURACIÓN */}
      <button 
        onClick={() => handleTabClick('configuracion', permisoConfig, 'auth_configuracion')} 
        className={getTabClass('Configuracion', permisoConfig)}
      >
        <span className={!permisoConfig ? "text-gray-400 text-[14px]" : activeTab === 'Configuracion' ? "text-[#0f6cbd] text-[14px]" : "text-gray-500 text-[14px]"}>{permisoConfig ? '⚙️' : '🔒'}</span> Configuración
      </button>

      {/* 📝 CORTE */}
      <button 
        onClick={() => handleTabClick('corte', permisoCorte, 'auth_corte')} 
        className={getTabClass('Corte', permisoCorte)}
      >
        <span className={!permisoCorte ? "text-gray-400 text-[14px]" : activeTab === 'Corte' ? "text-[#0f6cbd] text-[14px]" : "text-gray-500 text-[14px]"}>{permisoCorte ? '📝' : '🔒'}</span> Corte
      </button>

      {/* CONTENEDOR DERECHO: Ajustado para alinear correctamente con los nuevos botones */}
      <div className="ml-auto flex items-center gap-3">
        
        {/* NUEVO BOTÓN: Acceso directo a Productos Bajos */}
        {p.i_bajos && (
          <button 
            onClick={() => handleTabClick('inventario', p.i_bajos, 'auth_inventario_bajos', 'bajos')}
            title="Ver productos bajos en inventario"
            className="bg-[#fff4ce] hover:bg-[#fde7a9] text-[#975a16] border border-[#fde7a9] px-2.5 py-1 flex items-center justify-center rounded-sm shadow-sm transition-none outline-none focus:outline-2 focus:outline-[#975a16]"
          >
            <div className="bg-[#a4262c] text-white font-bold text-[11px] flex items-center justify-center rounded-full w-4 h-4 leading-none">
              !
            </div>
          </button>
        )}

        <button 
          onClick={() => setActiveModal('salir')} 
          className="bg-white border border-gray-300 px-3 py-1.5 text-[12px] font-semibold text-gray-800 rounded-sm shadow-sm flex items-center gap-2 hover:bg-gray-50 outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none"
        >
          <span className="text-[#a4262c] text-[14px] leading-none">✖</span> Salir
        </button>
      </div>
    </div>
  );
};