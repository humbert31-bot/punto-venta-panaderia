import React, { useState, useEffect, useRef } from 'react';
// 👇 Importamos el estado en tiempo real de tu base de datos 👇
import { estadoBD } from '../db.js';

export const ModalSalir = ({ activeModal, setActiveModal, onBloquear, onCerrarTurno, efectivoEsperado = 0 }) => {
  const [vista, setVista] = useState('opciones');
  
  // Estados para el cierre detallado
  const [fondoDejado, setFondoDejado] = useState('');
  const [efectivoEntregado, setEfectivoEntregado] = useState(''); 

  const inputFondoRef = useRef(null);
  const inputEfectivoRef = useRef(null);

  useEffect(() => {
    if (activeModal === 'salir') {
      setVista('opciones');
      setFondoDejado('');
      setEfectivoEntregado('');
    }
  }, [activeModal]);

  useEffect(() => {
    if (vista === 'arqueo') {
      setTimeout(() => inputFondoRef.current?.focus(), 50);
    }
  }, [vista]);

  if (activeModal !== 'salir') return null;

  // Cálculos en tiempo real
  const fondoNum = parseFloat(fondoDejado) || 0;
  const entregadoNum = parseFloat(efectivoEntregado) || 0;
  const totalDeclarado = fondoNum + entregadoNum;
  const diferencia = totalDeclarado - efectivoEsperado;

  // 👇 LA NUEVA FUNCIÓN CON LA LÓGICA DE SALIDA SEGURA 👇
  const procesarArqueo = (e) => {
    e.preventDefault();

    // Verificamos si hay ventas pendientes por subir a Ubuntu
    if (estadoBD.sincronizacion !== 'sincronizado') {
       // ¡Alerta! Hay datos atorados en la PWA
       setVista('advertencia_offline');
       return; 
    }

    // Si todo está bien, cerramos como siempre
    ejecutarCierreReal();
  };

  const ejecutarCierreReal = () => {
    if (onCerrarTurno) {
      onCerrarTurno({
        totalDeclarado: totalDeclarado,
        fondoDejado: fondoNum,
        efectivoEntregado: entregadoNum,
        notas: ''
      });
    } else {
      onBloquear(); 
    }
  };

  const handleKeyDownFondo = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      inputEfectivoRef.current?.focus();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/20 z-[9999] flex items-center justify-center font-sans text-sm select-none transition-opacity duration-150">
      
      {/* VISTA 1: MENÚ DE OPCIONES DE SALIDA (ESTILO TARJETAS) */}
      {vista === 'opciones' && (
        <div 
          className="bg-white rounded-md shadow-xl border border-gray-200 w-[460px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              setActiveModal(null);
            }
          }}
        >
          <div className="px-6 py-4 flex justify-between items-center border-b border-gray-100 bg-white">
            <h2 className="text-[16px] font-semibold text-slate-800">Selecciona una opción</h2>
            <button type="button" onClick={() => setActiveModal(null)} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          
          <div className="p-6 grid grid-cols-2 gap-4 bg-[#faf9f8]">
            {/* Opción 1: Cerrar Turno */}
            <button
              onClick={() => setVista('arqueo')}
              className="bg-white border border-gray-200 hover:border-[#0f6cbd] hover:shadow-md p-6 flex flex-col items-center justify-center text-center rounded-md group transition-all outline-none focus:ring-2 focus:ring-[#0f6cbd] shadow-sm"
              autoFocus
            >
               <div className="text-[40px] mb-3 transform group-hover:scale-110 transition-transform">💰</div>
               <span className="font-bold text-[14px] text-gray-900 group-hover:text-[#0f6cbd]">Cerrar Turno</span>
               <span className="text-[12px] text-gray-500 mt-1.5 leading-tight">
                 Realizar corte de caja y salir.
               </span>
            </button>

            {/* Opción 2: Bloquear */}
            <button
              onClick={() => { 
                onBloquear(); 
                setActiveModal(null); 
              }}
              className="bg-white border border-gray-200 hover:border-[#0f6cbd] hover:shadow-md p-6 flex flex-col items-center justify-center text-center rounded-md group transition-all outline-none focus:ring-2 focus:ring-[#0f6cbd] shadow-sm"
            >
               <div className="text-[40px] mb-3 transform group-hover:scale-110 transition-transform">🔒</div>
               <span className="font-bold text-[14px] text-gray-900 group-hover:text-[#0f6cbd]">Bloquear Caja</span>
               <span className="text-[12px] text-gray-500 mt-1.5 leading-tight">
                 Proteger equipo sin cerrar turno.
               </span>
            </button>
          </div>

          <div className="bg-white px-6 py-4 border-t border-gray-200 flex justify-end">
            <button onClick={() => setActiveModal(null)} className="px-5 py-1.5 bg-white border border-gray-300 text-[13px] text-gray-700 font-semibold rounded-md shadow-sm hover:bg-gray-50 transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* VISTA 2: DECLARACIÓN DE EFECTIVO (ARQUEO) */}
      {vista === 'arqueo' && (
        <form 
          onSubmit={procesarArqueo} 
          className="bg-white rounded-md shadow-xl border border-gray-200 w-[460px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              setVista('opciones');
            }
          }}
        >
          {/* Header */}
          <div className="px-6 py-4 flex justify-between items-center border-b border-gray-100 bg-white">
            <h2 className="text-[17px] font-semibold text-slate-800">Declaración de Efectivo</h2>
            <button type="button" onClick={() => setActiveModal(null)} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>

          <div className="flex flex-col bg-white">
            
            {/* 1. EFECTIVO ESPERADO (Neutral Box) */}
            <div className="flex justify-between items-center px-6 py-3 bg-[#f8f9fa] border-b border-gray-200">
              <span className="text-[13px] text-gray-700 font-semibold">Efectivo esperado en sistema</span>
              <span className="font-semibold text-base text-slate-800">${(efectivoEsperado || 0).toFixed(2)}</span>
            </div>

            {/* 2. ENTRADA DE DATOS */}
            <div className="px-6 py-5 space-y-5">
               {/* Campo: Fondo Dejado */}
               <div className="flex justify-between items-center">
                 <div className="flex flex-col">
                    <span className="text-[14px] font-semibold text-slate-800">Fondo inicial siguiente turno</span>
                    <span className="text-[12px] text-gray-500">Dinero que se queda en el cajón</span>
                 </div>
                 <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500 font-semibold text-[13px]">$</span>
                    <input
                      ref={inputFondoRef}
                      type="number" step="0.50" min="0" placeholder="0.00"
                      value={fondoDejado}
                      onChange={(e) => setFondoDejado(e.target.value)}
                      onKeyDown={handleKeyDownFondo}
                      className="w-32 pl-6 pr-2 py-1.5 border border-gray-300 border-b-gray-500 rounded-sm outline-none text-right font-semibold text-slate-800 focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none bg-white shadow-sm"
                      required
                    />
                 </div>
               </div>

               {/* Campo: Efectivo Entregado */}
               <div className="flex justify-between items-center">
                 <div className="flex flex-col">
                    <span className="text-[14px] font-semibold text-slate-800">Efectivo a entregar (Retiro)</span>
                    <span className="text-[12px] text-gray-500">Ventas a resguardar fuera de caja</span>
                 </div>
                 <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500 font-semibold text-[13px]">$</span>
                    <input
                      ref={inputEfectivoRef}
                      type="number" step="0.50" min="0" placeholder="0.00"
                      value={efectivoEntregado}
                      onChange={(e) => setEfectivoEntregado(e.target.value)}
                      className="w-32 pl-6 pr-2 py-1.5 border border-gray-300 border-b-gray-500 rounded-sm outline-none text-right font-semibold text-slate-800 focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none bg-white shadow-sm"
                      required
                    />
                 </div>
               </div>
            </div>

            {/* 3. TOTAL FÍSICO CONTADO */}
            <div className="mx-6 p-4 bg-white border border-gray-200 rounded-md shadow-sm flex justify-between items-center mb-4">
              <span className="text-[13px] font-semibold text-gray-700">Total Físico Contado</span>
              <span className="font-bold text-xl text-slate-800">${totalDeclarado.toFixed(2)}</span>
            </div>

            {/* 4. DIFERENCIA (Alert Styles) */}
            <div className={`mx-6 mb-5 px-4 py-3 rounded-sm flex justify-between items-center ${
                  diferencia === 0 ? 'bg-[#dff6dd] border-l-4 border-[#107c10] text-[#107c10]' : 
                  diferencia < 0 ? 'bg-[#fde7e9] border-l-4 border-[#a4262c] text-[#a4262c]' : 
                  'bg-[#fff4ce] border-l-4 border-[#975a16] text-[#975a16]'
              }`}>
              <div className="flex flex-col leading-tight">
                <span className="text-[11px] font-semibold uppercase opacity-80">Diferencia de Arqueo</span>
                <span className="font-semibold text-[13px] mt-1">
                   {diferencia === 0 ? '✓ Todo en orden' : diferencia < 0 ? '⚠️ Faltante detectado' : '⚠️ Sobrante detectado'}
                </span>
              </div>
              <span className="font-bold text-lg">
                 {diferencia < 0 ? '-' : diferencia > 0 ? '+' : ''}${Math.abs(diferencia).toFixed(2)}
              </span>
            </div>

          </div>
          
          {/* Footer Botones */}
          <div className="bg-[#f8f9fa] px-6 py-4 flex justify-end gap-3 border-t border-gray-200">
             <button 
               type="button" 
               onClick={() => setVista('opciones')} 
               className="px-6 py-2 bg-white border border-gray-300 text-[14px] text-gray-700 font-semibold rounded-md shadow-sm hover:bg-gray-50 transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]"
             >
               Regresar
             </button>
             <button 
               type="submit" 
               className="px-6 py-2 bg-[#0f6cbd] hover:bg-[#115ea3] text-[14px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd] flex items-center justify-center"
             >
               Cerrar turno ahora
             </button>
          </div>
        </form>
      )}

      {/* 👇 VISTA 3: ALERTA DE DATOS PENDIENTES (GRACEFUL SHUTDOWN) 👇 */}
      {vista === 'advertencia_offline' && (
        <div className="bg-white border border-gray-200 shadow-2xl rounded-md w-[450px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          <div className="bg-white px-5 py-3 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100">
            <span>⚠️ Advertencia de Seguridad</span>
          </div>
          
          <div className="flex items-start p-6 gap-5 bg-white">
            <div className="bg-[#fde7e9] text-[#a4262c] rounded-full w-12 h-12 flex items-center justify-center shrink-0">
              <span className="text-2xl font-bold">!</span>
            </div>
            <div className="flex-1 pt-1">
              <h4 className="text-[15px] font-semibold text-gray-900 mb-2">Datos pendientes de envío</h4>
              <p className="text-[13px] text-gray-600 leading-relaxed">
                El sistema detectó que <b>no hay conexión a internet</b> o la sincronización aún no termina. Si cierras el turno ahora, el corte se guardará en esta computadora, pero <b>no aparecerá en el servidor principal</b> hasta que regrese la conexión.
              </p>
            </div>
          </div>
          
          <div className="bg-[#f3f2f1] px-5 py-4 flex justify-end gap-3 border-t border-gray-200">
             <button 
               type="button" 
               onClick={() => {
                  // Le damos 3 segundos al sistema para ver si mágicamente regresó el internet y lo intenta de nuevo
                  setVista('arqueo');
               }} 
               className="px-5 py-1.5 bg-white border border-gray-300 text-[13px] text-gray-700 font-semibold rounded-md shadow-sm hover:bg-gray-50 transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]"
             >
               Regresar y esperar
             </button>
             <button 
               type="button" 
               onClick={ejecutarCierreReal} 
               className="px-5 py-1.5 bg-[#a4262c] hover:bg-[#8e1f26] text-[13px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#a4262c]"
             >
               Salir bajo mi riesgo
             </button>
          </div>
        </div>
      )}

    </div>
  );
};