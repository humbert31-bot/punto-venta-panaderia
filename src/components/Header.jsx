import React, { useState, useEffect, useRef } from 'react';
import { db } from '../db.js';

export const Header = ({ usuarioActual, setActiveModal }) => {
  const [logoBase64, setLogoBase64] = useState(null);
  
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  
  const isOnlineRef = useRef(navigator.onLine);
  const sucursalActiva = localStorage.getItem('sucursal_activa') || 'SIN SUCURSAL';

  useEffect(() => {
    const cargarLogo = async () => {
      try {
        const configDB = await db.get('configuracion_general');
        if (configDB.logoBase64) {
          setLogoBase64(configDB.logoBase64);
        }
      } catch (error) {}
    };

    cargarLogo();

    let reconectarTimeout; // Para el amarillo de reconexión

    // 👇 1. EL PING "INPACIENTE" (Con cronómetro estricto) 👇
    const checkConnection = async () => {
      // Le damos solo 1.5 segundos al servidor para responder
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1500);

      try {
        // Le agregamos un "?ping=hora" para evitar que el navegador nos mienta con memoria caché
        await fetch(window.location.origin + '/?ping=' + Date.now(), { 
          method: 'HEAD', 
          cache: 'no-store',
          signal: controller.signal 
        });
        clearTimeout(timeoutId);
        
        // ¡HAY INTERNET!
        if (!isOnlineRef.current) {
          isOnlineRef.current = true;
          setIsOnline(true);
          
          // 🌟 MAGIA VISUAL: Al reconectar, simulamos sincronización por 3 segundos
          // para darte la paz mental de que los tickets offline se están subiendo.
          setIsSyncing(true);
          clearTimeout(reconectarTimeout);
          reconectarTimeout = setTimeout(() => {
            setIsSyncing(false);
          }, 3000);
        }
      } catch (error) {
        // EL SERVIDOR TARDÓ MÁS DE 1.5 SEGUNDOS O FALLÓ
        if (isOnlineRef.current) {
          isOnlineRef.current = false;
          setIsOnline(false);
          setIsSyncing(false); // Apagamos el amarillo a la fuerza
        }
      }
    };

    // Checamos cada 2 segundos (más rápido)
    const intervalPing = setInterval(checkConnection, 2000);
    checkConnection();

    // 👇 2. EL ESPÍA DE LA BASE DE DATOS 👇
    let syncTimeout;
    const cambios = db.changes({
      since: 'now',
      live: true,
      include_docs: true
    }).on('change', (change) => {
      if (change.id === 'configuracion_general') {
        setLogoBase64(change.doc.logoBase64 || null);
      }
      
      // Mostrar amarillo por movimientos normales
      if (isOnlineRef.current) {
        setIsSyncing(true);
        clearTimeout(syncTimeout);
        syncTimeout = setTimeout(() => setIsSyncing(false), 1000);
      }
    });

    // 👇 3. REFUERZO DE RED DEL NAVEGADOR 👇
    const handleOnline = () => checkConnection();
    const handleOffline = () => { 
      isOnlineRef.current = false;
      setIsOnline(false);
      setIsSyncing(false); 
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      clearInterval(intervalPing);
      cambios.cancel();
      clearTimeout(syncTimeout);
      clearTimeout(reconectarTimeout);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // INDICADOR VISUAL ESTILO FLUENT DESIGN
  const renderIndicador = () => {
    const clasesBase = "flex items-center justify-center gap-2 font-semibold text-[13px] px-3 py-1.5 rounded-md transition-all min-w-[130px] border border-transparent shadow-sm";

    if (!isOnline) {
      return (
        <div className={`${clasesBase} text-[#a4262c] bg-[#fde7e9] border-[#fad2d5]`}>
          <span className="text-[10px] leading-none">🔴</span> Modo Offline
        </div>
      );
    }

    if (isSyncing) {
      return (
        <div className={`${clasesBase} text-[#975a16] bg-[#fff4ce] border-[#fde7e9]`}>
          <span className="animate-spin text-sm leading-none">🔄</span> Sincronizando...
        </div>
      );
    }
    
    return (
      <div className={`${clasesBase} text-[#107c10] bg-[#dff6dd] border-[#c1e7c1]`}>
        <div className="w-2.5 h-2.5 bg-[#107c10] rounded-full animate-pulse"></div>
        Conectado
      </div>
    );
  };

  return (
    <div className="bg-white flex justify-between items-center px-6 py-2.5 border-b border-gray-200 flex-none shrink-0 shadow-sm z-10">
      <div className="flex items-center gap-3 h-[45px] w-auto">
        {logoBase64 ? (
          <img
            src={logoBase64}
            alt="Logotipo de la Empresa"
            className="h-full object-contain"
          />
        ) : (
          <>
            <div className="text-3xl text-[#0f6cbd]">💻</div>
            <div className="flex flex-col leading-none">
              <span className="text-xl font-semibold text-gray-900 tracking-tight">
                Panadería PDV
              </span>
            </div>
          </>
        )}
      </div>

      <div className="flex items-center gap-4">
        <div className="bg-[#f3f2f1] text-[#323130] font-bold text-[12px] px-3 py-1.5 rounded-md uppercase tracking-wider flex items-center gap-1.5 border border-gray-200 shadow-sm">
          <span className="text-base leading-none opacity-80">📍</span>
          {sucursalActiva}
        </div>

        {renderIndicador()}

        <div className="bg-[#f3f2f1] hover:bg-[#e1dfdd] transition-colors rounded-md px-4 py-1.5 flex items-center justify-center gap-3 select-none w-auto cursor-default border border-gray-200 shadow-sm">
          <span className="text-[11px] text-gray-500 font-semibold uppercase tracking-wider border-r border-gray-300 pr-3 shrink-0">
            Le atiende
          </span>
          <span className="text-[#0f6cbd] text-[16px] leading-none shrink-0">🧑‍💼</span>
          <span className="text-[14px] font-semibold text-gray-900 whitespace-nowrap">
            {usuarioActual ? usuarioActual.nombre : 'Administrador de la Tienda'}
          </span>
        </div>
      </div>
    </div>
  );
};