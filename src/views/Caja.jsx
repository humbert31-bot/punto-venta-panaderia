import React, { useState } from 'react';

// 👇 CAMBIAMOS LAS PROPS A onAbrirTurno 👇
export const Caja = ({ onAbrirTurno, setVista }) => {
  const [dinero, setDinero] = useState('');

  const procesarCaja = (e) => {
    e.preventDefault(); 
    
    const valorLimpio = parseFloat(dinero) || 0;
    
    // 👇 AHORA SOLO LLAMAMOS A onAbrirTurno 👇
    // Esa función (que está en App.jsx) ya se encarga de guardar el dinero, crear el localStorage y cambiar la vista a 'principal'
    if (onAbrirTurno) {
        onAbrirTurno(valorLimpio);
    }
  };

  return (
    <div className="h-screen w-full flex items-center justify-center font-sans text-sm select-none overflow-hidden relative" style={{ backgroundImage: "url('https://images.unsplash.com/photo-1506744626753-aba71415b428?ixlib=rb-1.2.1&auto=format&fit=crop&w=1920&q=80')", backgroundSize: 'cover', backgroundPosition: 'center' }}>
      
      {/* Capa oscura sutil con desenfoque para resaltar la ventana */}
      <div className="absolute inset-0 bg-black/20 backdrop-blur-[2px] z-0"></div>

      <form onSubmit={procesarCaja} className="bg-white rounded-md shadow-2xl border border-gray-200 w-[420px] flex flex-col overflow-hidden relative z-10 animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header Fluent */}
        <div className="px-5 py-3 flex justify-between items-center bg-white border-b border-gray-100">
          <span className="text-[15px] font-semibold text-gray-900 flex items-center gap-2">
            <span className="text-[#0f6cbd] text-lg">💰</span> Apertura de Caja
          </span>
          <button type="button" onClick={() => setVista('login')} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f6cbd]">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        
        {/* Cuerpo / Contenido */}
        <div className="p-8 flex flex-col items-center justify-center text-gray-900 bg-[#faf9f8]">
          <p className="mb-5 text-[14px] font-medium text-gray-700">Escriba el dinero actual en caja (Fondo Inicial):</p>
          
          {/* Contenedor del Input Fluent */}
          <div className="flex items-center border border-gray-300 border-b-gray-500 bg-white rounded-sm h-[48px] px-3 focus-within:border-[#0f6cbd] focus-within:border-b-2 hover:border-gray-400 transition-none w-[220px] shadow-sm">
            <span className="text-gray-500 text-[20px] font-semibold mr-1.5">$</span>
            <input 
              type="number" 
              step="0.50"
              value={dinero}
              onChange={(e) => setDinero(e.target.value)}
              placeholder="0.00"
              className="w-full text-gray-900 text-[24px] font-bold outline-none text-right bg-transparent placeholder-gray-300" 
              autoFocus 
              // ELIMINAMOS LA PALABRA "required" DE AQUÍ
            />
          </div>
        </div>

        {/* Acciones Footer Fluent */}
        <div className="bg-white px-5 py-4 border-t border-gray-200 flex justify-end gap-3">
           <button type="button" onClick={() => setVista('login')} className="px-5 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
              Cancelar
           </button>
           <button type="submit" className="px-8 py-1.5 bg-[#0f6cbd] hover:bg-[#115ea3] text-[13px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd]">
              Aceptar
           </button>
        </div>
      </form>
    </div>
  );
};