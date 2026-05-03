import React, { useState, useEffect } from 'react';
import { db, cambiarSucursalDB } from '../db.js'; // 👈 Agregamos cambiarSucursalDB

export const Login = ({ onLoginSuccess, showToast, isModal = false, onClose }) => {
  const [cajeros, setCajeros] = useState([]);
  const [usuarioInput, setUsuarioInput] = useState('');
  const [clave, setClave] = useState('');
  const [errorLocal, setErrorLocal] = useState('');
  const [mostrarOlvideClave, setMostrarOlvideClave] = useState(false);
  const [turnoAbierto, setTurnoAbierto] = useState(false); // 👈 NUEVO ESTADO

  // 👇 NUEVO EFECTO PARA DETECTAR TURNO BLOQUEADO 👇
  useEffect(() => {
    const sesionGuardada = localStorage.getItem('sesion_pdv');
    if (sesionGuardada) {
       try {
          const data = JSON.parse(sesionGuardada);
          if (data.usuario) setTurnoAbierto(true);
       } catch (e) {}
    }
  }, []);

  useEffect(() => {
    const cargarCajeros = async () => {
      try {
        const result = await db.allDocs({ include_docs: true });
        const lista = result.rows.map(r => r.doc).filter(d => d.tipo === 'cajero');
        
        const adminExiste = lista.find(c => c.usuario === 'admin');
        if (!adminExiste) {
          const adminMaestro = { 
            _id: 'cajero_admin', 
            tipo: 'cajero', 
            usuario: 'admin', 
            clave: 'admin123', 
            nombre: 'Administrador de la Tienda',
            permisos: { 
              v_cobrar: true, v_comun: true, v_entradas: true, v_salidas: true, 
              v_descuentos: true, v_cancelar: true, p_crear: true, p_modificar: true, 
              p_eliminar: true, i_agregar: true, i_ajustar: true, i_movimientos: true, 
              o_configuracion: true, o_corte: true 
            }
          };
          await db.put(adminMaestro);
          setCajeros([...lista, adminMaestro]);
        } else {
          setCajeros(lista);
        }
      } catch (error) {
        console.error("Error cargando cajeros", error);
      }
    };
    cargarCajeros();
  }, []);

  // 👇 ATAJO DIRECTO PARA CAMBIAR SUCURSAL (F1) 👇
  useEffect(() => {
    const handleAtajoSecreto = (e) => {
      if (isModal) return; 
      
      if (e.key === 'F1') {
        e.preventDefault(); // Evita que el navegador abra la ventana de Ayuda
        
        localStorage.removeItem('sucursal_activa'); 
        window.dispatchEvent(new Event('storage')); 
        window.location.href = '/'; 
      }
    };

    window.addEventListener('keydown', handleAtajoSecreto);
    return () => window.removeEventListener('keydown', handleAtajoSecreto);
  }, [isModal]);

  const handleAcceder = (e) => {
    if (e) e.preventDefault();
    setErrorLocal(''); 
    
    const userABuscar = usuarioInput.toLowerCase().trim();
    const cajeroEncontrado = cajeros.find(c => c.usuario === userABuscar);
    
    if (cajeroEncontrado) {
      if (cajeroEncontrado.clave === clave) {
        const mensajeDeBloqueo = onLoginSuccess(cajeroEncontrado);
        if (mensajeDeBloqueo) {
           setErrorLocal(mensajeDeBloqueo);
        }
      } else {
        setErrorLocal('❌ Contraseña incorrecta.');
        if(showToast) showToast("Contraseña incorrecta", "error");
      }
    } else {
      setErrorLocal(`❌ El usuario '${userABuscar}' no existe.`);
      if(showToast) showToast("Usuario no encontrado.", "error");
    }
  };

  const handleSalir = () => {
    if (turnoAbierto) return; // 👈 Evita salir si hay turno

    window.close();
    setTimeout(() => {
      window.open('', '_self', '');
      window.close();
    }, 100);
    setTimeout(() => {
      if (!isModal && showToast) {
         showToast("El navegador bloqueó el cierre automático. Presiona Alt + F4 para salir.", "error");
      }
    }, 500);
  };

  return (
    <div 
      className={
        isModal 
          ? "absolute inset-0 bg-black/20 backdrop-blur-[2px] z-[9999] flex items-center justify-center font-sans text-sm select-none" 
          : "h-screen w-full flex items-center justify-center font-sans text-sm select-none overflow-hidden relative"
      } 
      style={
        isModal 
          ? {} 
          : { backgroundImage: "url('https://images.unsplash.com/photo-1506744626753-aba71415b428?ixlib=rb-1.2.1&auto=format&fit=crop&w=1920&q=80')", backgroundSize: 'cover', backgroundPosition: 'center' }
      }
    >
      {!isModal && <div className="absolute inset-0 bg-black/30 backdrop-blur-[3px] z-0"></div>}

      <form 
        onSubmit={handleAcceder} 
        onKeyDown={(e) => {
          if (mostrarOlvideClave) return;
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
             e.preventDefault();
             if (document.activeElement.id === 'btn-aceptar-login') {
               document.getElementById('btn-salir-login')?.focus();
             } else {
               document.getElementById('btn-aceptar-login')?.focus();
             }
          }
          if (e.key === 'Escape') {
             e.preventDefault();
             handleSalir();
          }
        }}
        className="bg-white rounded-md shadow-2xl border border-gray-200 w-[420px] flex flex-col overflow-hidden relative z-10 animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Header Fluent */}
        <div className="px-5 py-3 flex justify-between items-center bg-white border-b border-gray-100 relative">
          <span className="text-[13px] font-semibold text-gray-500">Acceso al Sistema</span>
          
          {/* 👇 ETIQUETA DE SUCURSAL ACTUAL 👇 */}
          <span className="absolute left-1/2 -translate-x-1/2 text-[10px] font-bold uppercase tracking-widest text-[#0f6cbd] bg-[#f0f6ff] px-2.5 py-0.5 rounded-full border border-[#0f6cbd]/20 shadow-sm">
             {localStorage.getItem('sucursal_activa') || 'SIN SUCURSAL'}
          </span>
        </div>
        
        <div className="p-8 flex flex-col bg-[#faf9f8]">
          <div className="flex items-center gap-5 mb-8">
            {/* Solo se dejó el candado */}
            <div className="flex justify-center shrink-0">
              <span className="text-[50px] leading-none drop-shadow-sm">🔐</span>
            </div>
            <div className="flex-1">
              <h2 className="text-xl font-semibold text-gray-900 mb-1">Bienvenido</h2>
              <p className="text-[13px] text-gray-600 leading-tight">Por favor, ingrese sus credenciales para continuar.</p>
            </div>
          </div>
          
          <div className="space-y-5">
            <div>
              <label className="text-[13px] font-semibold text-gray-700 block mb-1.5">Usuario</label>
              <input 
                type="text" 
                value={usuarioInput}
                onChange={(e) => { setUsuarioInput(e.target.value); setErrorLocal(''); }}
                className="w-full border border-gray-300 border-b-gray-500 rounded-sm h-[36px] px-3 outline-none text-[14px] text-gray-900 bg-white focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none shadow-sm" 
                autoFocus 
                required 
              />
            </div>
            
            <div>
              <div className="flex justify-between items-end mb-1.5">
                <label className="text-[13px] font-semibold text-gray-700">Contraseña</label>
                <button 
                  type="button"
                  onClick={() => setMostrarOlvideClave(true)} 
                  className="text-[#0f6cbd] hover:underline text-[12px] font-semibold outline-none focus:ring-1 focus:ring-[#0f6cbd]"
                >
                  ¿Olvidó su clave?
                </button>
              </div>
              <input 
                type="password" 
                value={clave}
                onChange={(e) => { setClave(e.target.value); setErrorLocal(''); }}
                className="w-full border border-gray-300 border-b-gray-500 rounded-sm h-[36px] px-3 outline-none text-[14px] text-gray-900 bg-white focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none shadow-sm" 
                required 
              />
            </div>
          </div>

          <div className="min-h-[32px] mt-4 flex items-center">
            {errorLocal && (
              <div className="bg-[#fde7e9] text-[#a4262c] px-3 py-1.5 rounded-sm w-full text-[12px] font-semibold border-l-4 border-[#a4262c]">
                {errorLocal}
              </div>
            )}
          </div>
          
          <div className="flex gap-3 mt-4">
            <button 
              id="btn-aceptar-login"
              type="submit" 
              className="flex-1 bg-[#0f6cbd] hover:bg-[#115ea3] text-white font-semibold rounded-md h-[36px] flex justify-center items-center gap-2 shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd]"
            >
              <span>Acceder</span>
            </button>
            
            {/* 👇 OCULTAMOS EL BOTÓN "SALIR" SI EL TURNO ESTÁ ABIERTO 👇 */}
            {!turnoAbierto && (
               <button 
                 id="btn-salir-login"
                 type="button" 
                 onClick={handleSalir} 
                 className="flex-1 bg-white border border-gray-300 hover:bg-gray-50 text-gray-800 font-semibold rounded-md h-[36px] flex justify-center items-center shadow-sm transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]"
               >
                  {isModal ? 'Cancelar' : 'Salir'}
               </button>
            )}
          </div>
        </div>
      </form>

      {/* MODAL OLVIDÉ MI CONTRASEÑA FLUENT STYLE */}
      {mostrarOlvideClave && (
        <div className="absolute inset-0 bg-black/20 z-[9999] flex items-center justify-center font-sans text-sm select-none transition-opacity duration-150">
          <div className="bg-white border border-gray-200 shadow-2xl rounded-md w-[450px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-white px-5 py-3 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100">
              <span>Información</span>
              <button type="button" onClick={() => setMostrarOlvideClave(false)} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors outline-none">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="flex items-start p-6 gap-5 bg-white">
              <div className="bg-[#f0f6ff] text-[#0f6cbd] rounded-full w-12 h-12 flex items-center justify-center shrink-0">
                <span className="text-2xl font-serif font-bold italic">i</span>
              </div>
              <div className="flex-1 pt-1">
                <h4 className="text-[15px] font-semibold text-gray-900 mb-2">Restablecer contraseña</h4>
                <p className="text-[13px] text-gray-600 leading-relaxed">
                  Si olvidó su contraseña, debe solicitar al administrador del sistema que la restablezca desde el módulo de <b>Configuración {'>'} Cajeros</b>.
                </p>
              </div>
            </div>
            <div className="bg-[#f3f2f1] px-5 py-4 flex justify-end border-t border-gray-200">
              <button 
                type="button" 
                onClick={() => setMostrarOlvideClave(false)} 
                onKeyDown={(e) => { if (e.key === 'Escape' || e.key === 'Enter') setMostrarOlvideClave(false); }}
                className="px-8 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]"
                autoFocus
              >
                Aceptar
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};