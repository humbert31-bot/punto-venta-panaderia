import React, { useState, useMemo, useEffect } from 'react';
import { db } from '../db.js';

export const Corte = ({
  fechaConsulta, setFechaConsulta,
  fondoInicial = 0,
  historialVentas = [], historialEntradas = [], historialSalidas = []
}) => {
  const [tipoCorteActivo, setTipoCorteActivo] = useState('dia'); // 'cajero' | 'dia'
  const [cajeroSeleccionado, setCajeroSeleccionado] = useState('');
  const [mostrarResultados, setMostrarResultados] = useState(false);
  
  const [historialCierres, setHistorialCierres] = useState([]);

  // --- OBTENER FECHA DE HOY ---
  const obtenerFechaHoy = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  useEffect(() => {
    if (!fechaConsulta) setFechaConsulta(obtenerFechaHoy());
    setMostrarResultados(false);

    const fetchCierres = async () => {
      try {
        const result = await db.allDocs({ include_docs: true });
        const cierres = result.rows.map(r => r.doc).filter(d => d.tipo_documento === 'cierre_turno');
        setHistorialCierres(cierres.sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime()));
      } catch(e) {}
    };
    fetchCierres();
  }, []); 

  const normalizeCajero = (nombreCajero) => {
    if (!nombreCajero) return 'Sin Cajero';
    return nombreCajero === 'Administrador' ? 'Admin' : nombreCajero;
  };

  // =======================================================================
  // --- DETECTAR TURNOS LÓGICOS (BLINDAJE DE TIEMPOS Y CAJEROS) ---
  // =======================================================================
  const turnosDelDia = useMemo(() => {
    const todasLasAperturas = historialEntradas
      .filter(e => e.motivo === 'APERTURA DE CAJA' || e.motivo === 'FONDO INICIAL')
      .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());

    const aperturasDeHoy = todasLasAperturas.filter(e => e.fecha?.startsWith(fechaConsulta));

    return aperturasDeHoy.map((apertura) => {
      const cajeroStr = normalizeCajero(apertura.cajero);
      const dateInicio = new Date(apertura.fecha);

      const cierresDelCajero = historialCierres
        .filter(c => normalizeCajero(c.cajero) === cajeroStr && new Date(c.fecha).getTime() >= dateInicio.getTime())
        .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());
      const cierreExacto = cierresDelCajero.length > 0 ? cierresDelCajero[0] : null;

      const siguientesAperturas = todasLasAperturas
        .filter(e => new Date(e.fecha).getTime() > dateInicio.getTime())
        .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());
      const proximaApertura = siguientesAperturas.length > 0 ? siguientesAperturas[0] : null;

      let fechaFinStr = null; 
      let turnoAbierto = true;

      if (cierreExacto && proximaApertura) {
         fechaFinStr = new Date(cierreExacto.fecha) < new Date(proximaApertura.fecha) ? cierreExacto.fecha : proximaApertura.fecha;
         turnoAbierto = false;
      } else if (cierreExacto) {
         fechaFinStr = cierreExacto.fecha;
         turnoAbierto = false;
      } else if (proximaApertura) {
         fechaFinStr = proximaApertura.fecha;
         turnoAbierto = false;
      }

      const isSameDay = (d1, d2) => d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate();
      const formatTime = (d) => d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
      const formatDateTime = (d) => `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${formatTime(d)}`;

      let labelTexto = '';
      if (turnoAbierto) {
         labelTexto = `${cajeroStr} (${formatTime(dateInicio)} - Turno Abierto)`;
      } else {
         const dateFinObj = new Date(fechaFinStr);
         labelTexto = `${cajeroStr} (${formatTime(dateInicio)} - ${isSameDay(dateInicio, dateFinObj) ? formatTime(dateFinObj) : formatDateTime(dateFinObj)})`;
      }

      return {
        id: apertura._id,
        cajeroId: cajeroStr,
        label: labelTexto,
        fechaInicio: apertura.fecha,
        fechaFin: fechaFinStr, 
        fondoInfo: parseFloat(apertura.cantidad) || 0,
        isOpen: turnoAbierto 
      };
    }).sort((a, b) => new Date(a.fechaInicio) - new Date(b.fechaInicio));
  }, [fechaConsulta, historialEntradas, historialCierres]);

  useEffect(() => {
    if (tipoCorteActivo === 'cajero') {
      const idsTurnos = turnosDelDia.map(c => c.id);
      if (!cajeroSeleccionado || !idsTurnos.includes(cajeroSeleccionado)) {
        setCajeroSeleccionado(idsTurnos.length > 0 ? idsTurnos[0] : '');
      }
    }
  }, [turnosDelDia, tipoCorteActivo, cajeroSeleccionado]);

  // =======================================================================
  // --- FILTRADO ESTRICTO ---
  // =======================================================================
  const perteneceAlTurno = (item) => {
    if (!item.fecha) return false;

    if (tipoCorteActivo === 'dia') return item.fecha.startsWith(fechaConsulta);

    const turnoSeleccionado = turnosDelDia.find(t => t.id === cajeroSeleccionado);
    if (!turnoSeleccionado) return false;

    if (normalizeCajero(item.cajero) !== turnoSeleccionado.cajeroId) return false;

    const dateItem = new Date(item.fecha).getTime();
    const tInicio = new Date(turnoSeleccionado.fechaInicio).getTime();
    
    const tFin = turnoSeleccionado.fechaFin ? new Date(turnoSeleccionado.fechaFin).getTime() : Infinity;

    return dateItem >= tInicio && dateItem <= (tFin === Infinity ? Infinity : tFin + 5000);
  };

  const ventasValidas = historialVentas.filter(perteneceAlTurno);
  const entradasBase = historialEntradas.filter(perteneceAlTurno);
  const salidasFiltradas = historialSalidas.filter(perteneceAlTurno);

  // VALIDACIONES PARA EVITAR PERDER DATOS
  const esCancelada = (v) => v.cancelado === true || v.cancelado === 'true' || String(v.estado).toLowerCase() === 'cancelado';
  const esEfectivo = (v) => !v.metodo_pago || v.metodo_pago === 'Efectivo';
  const esTransferencia = (v) => v.metodo_pago === 'Transferencia';

  const ventasCanceladas = ventasValidas.filter(esCancelada);

  // VENTAS BRUTAS (Todo lo marcado)
  const ventasEfectivoBrutas = ventasValidas.filter(esEfectivo).reduce((acc, v) => acc + (parseFloat(v.total) || 0), 0);
  const ventasTransBrutas = ventasValidas.filter(esTransferencia).reduce((acc, v) => acc + (parseFloat(v.total) || 0), 0);

  // DEVOLUCIONES
  const devolucionesEfectivo = ventasCanceladas.filter(esEfectivo).reduce((acc, v) => acc + (parseFloat(v.total) || 0), 0);
  const devolucionesTrans = ventasCanceladas.filter(esTransferencia).reduce((acc, v) => acc + (parseFloat(v.total) || 0), 0);

  const entradasF7 = entradasBase.filter(e => e.motivo !== 'APERTURA DE CAJA' && e.motivo !== 'FONDO INICIAL');
  
  let totalApertura = 0;
  if (tipoCorteActivo === 'dia') {
      totalApertura = turnosDelDia.reduce((acc, t) => acc + t.fondoInfo, 0); 
  } else {
      const turnoSel = turnosDelDia.find(t => t.id === cajeroSeleccionado);
      if (turnoSel) totalApertura = turnoSel.fondoInfo; 
  }

  const totalEntradasF7 = entradasF7.reduce((acc, e) => acc + (parseFloat(e.cantidad) || 0), 0);
  const totalSalidasF8 = salidasFiltradas.reduce((acc, s) => acc + (parseFloat(s.cantidad) || 0), 0);

  // --- VARIABLES DE DISPLAY MATEMÁTICAMENTE CORRECTAS ---
  const displayFondo = mostrarResultados ? totalApertura : 0;
  const displayVentasEf = mostrarResultados ? ventasEfectivoBrutas : 0;
  const displayVentasTrans = mostrarResultados ? ventasTransBrutas : 0;
  const displayDevoluciones = mostrarResultados ? (devolucionesEfectivo + devolucionesTrans) : 0;
  const displayDevolucionesEf = mostrarResultados ? devolucionesEfectivo : 0;
  
  // Total Vendido (Efectivo + Transferencia - Devoluciones)
  const displayTotalVendido = mostrarResultados ? (displayVentasEf + displayVentasTrans - displayDevoluciones) : 0;

  // COSTO Y UTILIDAD NETA
  const costoTotalVendido = ventasValidas.filter(v => !esCancelada(v)).reduce((acc, ticket) => {
      const costoTicket = ticket.articulos.reduce((sum, art) => {
          return sum + ((parseFloat(art.costo) || 0) * (parseFloat(art.cantidad) || 0));
      }, 0);
      return acc + costoTicket;
  }, 0);
  
  const displayCostoVendido = mostrarResultados ? costoTotalVendido : 0;
  const displayGananciaNeta = mostrarResultados ? (displayTotalVendido - displayCostoVendido) : 0;
  
  const displayEntradas = mostrarResultados ? totalEntradasF7 : 0;
  const displaySalidas = mostrarResultados ? totalSalidasF8 : 0;
  
  // Flujo Neto Efectivo (Ventas Ef + F7 - F8 - Dev Ef)
  const flujoNetoEfectivo = mostrarResultados ? (displayVentasEf + displayEntradas - displaySalidas - displayDevolucionesEf) : 0;
  
  // 👇 AQUÍ ESTÁ LA MAGIA: Esperado en caja físico = FONDO + FLUJO EFECTIVO
  const totalFisicoEsperado = mostrarResultados ? (displayFondo + flujoNetoEfectivo) : 0;

  const displayListaEntradas = mostrarResultados ? entradasF7 : [];
  const displayListaSalidas = mostrarResultados ? salidasFiltradas : [];

  // =======================================================================
  // --- BUSCAR ARQUEO DE CAJA (CIERRE DE TURNO) ---
  // =======================================================================
  const cierreDelTurno = useMemo(() => {
    if (tipoCorteActivo !== 'cajero' || !cajeroSeleccionado) return null;
    const turnoSel = turnosDelDia.find(t => t.id === cajeroSeleccionado);
    if (!turnoSel || turnoSel.isOpen) return null;

    return historialCierres.find(c =>
        normalizeCajero(c.cajero) === turnoSel.cajeroId &&
        new Date(c.fecha).getTime() >= new Date(turnoSel.fechaInicio).getTime() &&
        new Date(c.fecha).getTime() <= new Date(turnoSel.fechaFin).getTime() + 5000
    );
  }, [tipoCorteActivo, cajeroSeleccionado, turnosDelDia, historialCierres]);

  const arqueoDeclarado = cierreDelTurno ? (parseFloat(cierreDelTurno.cantidad_declarada) || 0) : 0;
  const arqueoFondoDejado = cierreDelTurno ? (parseFloat(cierreDelTurno.fondo_dejado) || 0) : 0;
  const arqueoEfectivoEntregado = cierreDelTurno ? (parseFloat(cierreDelTurno.efectivo_entregado) || 0) : 0;
  
  // Como Total Físico Esperado ya incluye el fondo, la diferencia es Declarado - Esperado
  const arqueoDiferencia = cierreDelTurno ? (arqueoDeclarado - totalFisicoEsperado) : 0;

  // --- FUNCIÓN DE IMPRESIÓN ---
  const imprimir = () => {
    if (!mostrarResultados) return;
    const ventana = window.open('', '', 'width=350,height=600');

    const fechaFormateada = fechaConsulta ? fechaConsulta.split('-').reverse().join('/') : '';
    const tituloDocumento = tipoCorteActivo === 'dia'
      ? `Corte Global del Día - ${fechaFormateada}`
      : `Corte de Cajero - ${fechaFormateada}`;

    let tituloCajero = '';
    let rangoTiempoStr = '';

    if (tipoCorteActivo === 'dia') {
        tituloCajero = 'Global (Todos los cajeros)';
        rangoTiempoStr = `Total de transacciones del día ${fechaFormateada}`;
    } else {
        const turnoSel = turnosDelDia.find(t => t.id === cajeroSeleccionado);
        if (turnoSel) {
            tituloCajero = `Cajero: ${turnoSel.cajeroId}`;
            if (turnoSel.isOpen) {
                rangoTiempoStr = `Apertura: ${new Date(turnoSel.fechaInicio).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })} <br> (Turno en curso)`;
            } else {
                const dInicio = new Date(turnoSel.fechaInicio);
                const dFin = new Date(turnoSel.fechaFin);
                const isSameDay = dInicio.getDate() === dFin.getDate() && dInicio.getMonth() === dFin.getMonth();
                const formatDT = (d) => `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}`;
                
                if (isSameDay) {
                    rangoTiempoStr = `Horario: ${dInicio.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })} a ${dFin.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}`;
                } else {
                    rangoTiempoStr = `Del ${formatDT(dInicio)} <br> Al ${formatDT(dFin)}`;
                }
            }
        }
    }

    const htmlMovimientos = `
        <div class="divider"></div>
        <h3 style="text-align: center; font-size: 15px; margin: 4px 0;">DESGLOSE DE MOVIMIENTOS</h3>
        <div class="divider"></div>
        <p class="bold" style="font-size: 14px; margin: 2px 0;">ENTRADAS F7</p>
        ${displayListaEntradas.map(m => `
            <div style="margin-bottom: 4px;">
                <div class="row">
                    <span style="font-size:13px;">${new Date(m.fecha).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })} - ${normalizeCajero(m.cajero)}</span>
                    <span style="font-size:13px; font-weight: bold;">+$${(parseFloat(m.cantidad) || 0).toFixed(2)}</span>
                </div>
                <div style="font-size:12px;">${m.motivo}</div>
            </div>
        `).join('')}
        ${displayListaEntradas.length === 0 ? '<p style="font-size:13px;">No hay entradas</p>' : ''}
        
        <div class="divider"></div>
        <p class="bold" style="font-size: 14px; margin: 2px 0;">SALIDAS F8</p>
        ${displayListaSalidas.map(m => `
            <div style="margin-bottom: 4px;">
                <div class="row">
                    <span style="font-size:13px;">${new Date(m.fecha).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })} - ${normalizeCajero(m.cajero)}</span>
                    <span style="font-size:13px; font-weight: bold;">-$${(parseFloat(m.cantidad) || 0).toFixed(2)}</span>
                </div>
                <div style="font-size:12px;">${m.motivo}</div>
            </div>
        `).join('')}
        ${displayListaSalidas.length === 0 ? '<p style="font-size:13px;">No hay salidas</p>' : ''}
    `;

    let htmlContenido = '';
    if (tipoCorteActivo === 'dia') {
        htmlContenido = `
            <div class="divider"></div>
            <p class="bold" style="font-size: 15px; margin: 2px 0;">1. VENTAS (INFORMATIVO)</p>
            <div class="row"><span>Ventas Efectivo:</span> <span>$${displayVentasEf.toFixed(2)}</span></div>
            <div class="row"><span>Ventas con Transferencia:</span> <span>$${displayVentasTrans.toFixed(2)}</span></div>
            <div class="row"><span>(-) Devoluciones / Cancelaciones:</span> <span>-$${displayDevoluciones.toFixed(2)}</span></div>
            <div class="row bold" style="margin-top: 4px;"><span>TOTAL VENDIDO:</span> <span>$${displayTotalVendido.toFixed(2)}</span></div>
            <div class="row" style="color: #4b5563;"><span>(-) Costo de Productos:</span> <span>-$${displayCostoVendido.toFixed(2)}</span></div>
            <div class="row bold" style="margin-top: 4px; font-size: 15px;"><span>UTILIDAD NETA:</span> <span>$${displayGananciaNeta.toFixed(2)}</span></div>

            <div class="divider"></div>
            <p class="bold" style="font-size: 16px; margin: 4px 0;">2. DINERO EN CAJA (EFECTIVO)</p>
            <div class="row"><span>(+) Ventas Efectivo:</span> <span>$${displayVentasEf.toFixed(2)}</span></div>
            <div class="row"><span>(+) Entradas (F7):</span> <span>$${displayEntradas.toFixed(2)}</span></div>
            <div class="row"><span>(-) Salidas (F8):</span> <span>-$${displaySalidas.toFixed(2)}</span></div>
            <div class="row"><span>(-) Devoluciones (Efectivo):</span> <span>-$${displayDevolucionesEf.toFixed(2)}</span></div>
            <div class="row bold" style="margin-top: 4px;"><span>EFECTIVO ESPERADO:</span> <span>$${flujoNetoEfectivo.toFixed(2)}</span></div>
        `;
    } else {
        htmlContenido = `
            <div class="divider"></div>
            <p class="bold" style="font-size: 15px; margin: 2px 0;">1. EFECTIVO EN CAJA (FLUJO)</p>
            <div class="row"><span>(+) Ventas Efectivo:</span> <span>$${displayVentasEf.toFixed(2)}</span></div>
            <div class="row"><span>(+) Entradas (F7):</span> <span>$${displayEntradas.toFixed(2)}</span></div>
            <div class="row"><span>(-) Salidas (F8):</span> <span>-$${displaySalidas.toFixed(2)}</span></div>
            <div class="row"><span>(-) Devoluciones (Efectivo):</span> <span>-$${displayDevolucionesEf.toFixed(2)}</span></div>
            <div class="row bold" style="margin-top: 4px;"><span>EFECTIVO NETO:</span> <span>$${flujoNetoEfectivo.toFixed(2)}</span></div>

            <div class="divider"></div>
            <p class="bold" style="font-size: 15px; margin: 4px 0;">2. FONDO INICIAL</p>
            <div class="row"><span>Fondo Asignado:</span> <span>$${displayFondo.toFixed(2)}</span></div>

            <div class="divider"></div>
            <div class="row bold" style="font-size: 17px;"><span>3. TOTAL ESPERADO:</span> <span>$${totalFisicoEsperado.toFixed(2)}</span></div>

            <div class="divider"></div>
            <p class="bold" style="font-size: 15px; margin: 2px 0;">4. VENTAS DEL TURNO</p>
            <div class="row"><span>Ventas Efectivo:</span> <span>$${displayVentasEf.toFixed(2)}</span></div>
            <div class="row"><span>Ventas con Transferencia:</span> <span>$${displayVentasTrans.toFixed(2)}</span></div>
            <div class="row"><span>(-) Devoluciones / Cancelaciones:</span> <span>-$${displayDevoluciones.toFixed(2)}</span></div>
            <div class="row bold" style="margin-top: 4px;"><span>TOTAL VENDIDO:</span> <span>$${displayTotalVendido.toFixed(2)}</span></div>
            <div class="row" style="color: #4b5563;"><span>(-) Costo de Productos:</span> <span>-$${displayCostoVendido.toFixed(2)}</span></div>
            <div class="row bold" style="margin-top: 4px; font-size: 15px;"><span>UTILIDAD NETA:</span> <span>$${displayGananciaNeta.toFixed(2)}</span></div>

            ${cierreDelTurno ? `
            <div class="divider"></div>
            <p class="bold" style="font-size: 16px; margin: 4px 0;">5. ARQUEO (CIERRE)</p>
            <div class="row"><span>Fondo Dejado:</span> <span>$${arqueoFondoDejado.toFixed(2)}</span></div>
            <div class="row"><span>Efectivo Entregado:</span> <span>$${arqueoEfectivoEntregado.toFixed(2)}</span></div>
            <div class="row bold" style="margin-top: 4px;"><span>Total Físico:</span> <span>$${arqueoDeclarado.toFixed(2)}</span></div>
            <div class="row bold" style="margin-top: 4px; font-size: 16px;">
                <span>DIFERENCIA:</span> 
                <span>${arqueoDiferencia < 0 ? '-' : arqueoDiferencia > 0 ? '+' : ''}$${Math.abs(arqueoDiferencia).toFixed(2)}</span>
            </div>
            ` : ''}
        `;
    }

    const htmlTicket = `
      <html>
      <head>
        <title>${tituloDocumento}</title>
        <style>
          @page { margin: 0; } 
          body { font-family: 'Courier New', Courier, monospace; width: 280px; margin: 0 auto; padding: 10px; color: #000; }
          .center { text-align: center; }
          .row { display: flex; justify-content: space-between; margin-bottom: 2px; font-size: 14px; align-items: flex-end;}
          .divider { border-top: 1px dashed #000; margin: 8px 0; }
          .bold { font-weight: bold; }
          h2 { margin: 5px 0; font-size: 18px; text-align: center;}
          p { margin: 2px 0; font-size: 13px; }
        </style>
      </head>
      <body>
        <h2>${tipoCorteActivo === 'dia' ? 'CORTE DEL DÍA (GLOBAL)' : 'CORTE DE CAJA (CAJERO)'}</h2>
        <p class="center">${tituloCajero}<br>${rangoTiempoStr}</p>
        
        ${htmlContenido}
        ${htmlMovimientos}
        
        <div class="divider"></div>
        <p class="center" style="margin-top: 10px;">*** FIN DEL REPORTE ***</p>
        <p class="center" style="margin-top: 20px; color: white;">.</p> 
      </body>
      </html>
    `;

    ventana.document.write(htmlTicket);
    ventana.document.close();

    setTimeout(() => {
      ventana.document.title = tituloDocumento;
      ventana.print();
      ventana.close();
    }, 300);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#faf9f8] h-full overflow-hidden font-sans">

      {/* 1. TÍTULO ESTÁTICO (VERDE JADE) */}
      <div className="bg-[#00897b] text-white font-semibold px-4 py-1.5 flex-none shrink-0 flex items-center gap-2 text-[14px]">
        Corte de Caja y Arqueos
      </div>

      {/* 2. BARRA DE HERRAMIENTAS */}
      <div className="bg-[#f3f2f1] border-b border-gray-300 shadow-sm flex-none flex px-4 py-2.5 gap-4 items-center shrink-0 flex-wrap">
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setTipoCorteActivo('dia');
              setMostrarResultados(false);
              setFechaConsulta(obtenerFechaHoy());
            }}
            className={`bg-white border rounded px-3 py-1.5 text-[13px] font-semibold flex items-center gap-2 outline-none shadow-sm transition-none ${tipoCorteActivo === 'dia' ? 'border-[#0f6cbd] text-[#0f6cbd]' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}
          >
            <span className="text-[14px]">📅</span> Corte del Día (Global)
          </button>
          <button
            onClick={() => {
              setTipoCorteActivo('cajero');
              setMostrarResultados(false);
              setFechaConsulta(obtenerFechaHoy());
              if (!turnosDelDia.map(c => c.id).includes(cajeroSeleccionado)) {
                setCajeroSeleccionado(turnosDelDia.length > 0 ? turnosDelDia[0].id : '');
              }
            }}
            className={`bg-white border rounded px-3 py-1.5 text-[13px] font-semibold flex items-center gap-2 outline-none shadow-sm transition-none ${tipoCorteActivo === 'cajero' ? 'border-[#0f6cbd] text-[#0f6cbd]' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}
          >
            <span className="text-[14px]">🧑‍💼</span> Corte de Cajero
          </button>
        </div>

        <div className="w-px h-5 bg-gray-300 mx-1"></div>

        <div className="flex items-center gap-2">
          <label className="text-[13px] text-gray-700 font-semibold">Día:</label>
          <input
            type="date"
            value={fechaConsulta}
            onChange={(e) => { setFechaConsulta(e.target.value); setMostrarResultados(false); }}
            className="border border-gray-300 rounded text-[13px] px-2 py-1 outline-none text-gray-900 bg-white focus:border-[#0f6cbd] h-[28px]"
          />

          {tipoCorteActivo === 'cajero' && (
            <>
              <label className="text-[13px] text-gray-700 font-semibold ml-2">Turnos:</label>
              <select
                value={cajeroSeleccionado}
                onChange={(e) => {
                  setCajeroSeleccionado(e.target.value);
                  setMostrarResultados(false);
                }}
                className="border border-gray-300 rounded text-[13px] px-2 py-1 outline-none text-gray-900 bg-white w-[300px] h-[28px] cursor-pointer focus:border-[#0f6cbd]"
              >
                {turnosDelDia.length === 0 ? <option value="">Sin turnos abiertos hoy</option> : null}
                {turnosDelDia.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </>
          )}

          <button
            onClick={() => setMostrarResultados(true)}
            className="ml-2 bg-[#0f6cbd] hover:bg-[#115ea3] text-white border border-[#0f6cbd] rounded px-3 py-1.5 text-[13px] font-semibold shadow-sm outline-none flex items-center gap-1 h-[28px]"
          >
            <span>✓</span> Hacer Corte
          </button>
        </div>

        {/* BOTÓN IMPRIMIR */}
        <div className="ml-auto">
          <button
            onClick={imprimir}
            disabled={!mostrarResultados}
            className={`bg-white border border-gray-300 rounded px-4 py-1.5 text-[13px] font-semibold flex items-center gap-2 outline-none shadow-sm h-[28px] ${mostrarResultados ? 'hover:bg-gray-50 text-gray-800' : 'bg-gray-100 text-gray-400 cursor-not-allowed'}`}
          >
            <span>🖨️</span> Imprimir
          </button>
        </div>
      </div>

      {/* 3. CONTENIDO PRINCIPAL (3 COLUMNAS ASIMÉTRICAS: 25% - 25% - 50%) */}
      <div className={`flex-1 overflow-hidden p-4 flex flex-col md:flex-row gap-6 transition-opacity duration-150 ${!mostrarResultados ? 'opacity-30 pointer-events-none' : 'opacity-100'}`}>

        {/* ========================================================================= */}
        {/* COLUMNA IZQUIERDA (25%) */}
        {/* ========================================================================= */}
        <div className="w-full md:w-1/4 flex flex-col gap-4 overflow-y-auto pr-1 shrink-0 pb-2">

          {/* === MODO GLOBAL: VENTAS === */}
          {tipoCorteActivo === 'dia' && (
            <>
              {/* KPI GIGANTE */}
              <div className="shrink-0">
                <div className="bg-white p-5 rounded-md shadow-sm border border-gray-200 border-l-4 border-l-[#0f6cbd] flex justify-between items-center">
                  <div>
                    <p className="text-[14px] font-bold text-gray-500 uppercase tracking-wider mb-1">Ventas Totales</p>
                    <p className="text-[34px] font-bold text-gray-900 leading-none">${displayTotalVendido.toFixed(2)}</p>
                  </div>
                  <div className="text-[36px] opacity-20">💰</div>
                </div>
              </div>

              {/* 1. TABLA VENTAS */}
              <div className="bg-white border border-gray-200 shadow-sm rounded-md overflow-hidden flex-none">
                <div className="bg-[#f8f9fa] border-b border-gray-200 px-4 py-3">
                  <h3 className="font-bold text-[#1e3a8a] text-[15px] uppercase tracking-wider">1. Ventas</h3>
                </div>
                <div className="p-4 space-y-3">
                  <div className="flex justify-between items-center text-[15px]">
                    <span className="text-[#4b5563]">Ventas en Efectivo:</span>
                    <span className="font-bold text-gray-900">${displayVentasEf.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-[15px]">
                    <span className="text-[#4b5563]">Ventas con Transferencia:</span>
                    <span className="font-bold text-gray-900">${displayVentasTrans.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-[15px] border-b border-gray-100 pb-3">
                    <span className="text-[#4b5563]">(-) Devoluciones / Cancelaciones:</span>
                    <span className="font-bold text-[#a4262c]">-${displayDevoluciones.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center pt-1">
                    <span className="text-[15px] font-bold text-gray-900">Total Vendido:</span>
                    <span className="font-bold text-[16px] text-gray-900 leading-none">${displayTotalVendido.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-[14px] text-[#4b5563]">
                    <span>(-) Costo de lo vendido:</span>
                    <span className="font-semibold">-${displayCostoVendido.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center mt-2 pt-3 border-t border-gray-200">
                    <span className="text-[16px] font-bold text-[#5c2d91] uppercase tracking-wider">Utilidad Neta:</span>
                    <span className="font-bold text-[22px] text-[#5c2d91] leading-none">${displayGananciaNeta.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* === MODO CAJERO: LA MATEMÁTICA DEL CAJÓN === */}
          {tipoCorteActivo === 'cajero' && (
            <>
              {/* 1. EFECTIVO EN CAJA (Flujo) */}
              <div className="bg-white border border-gray-200 shadow-sm rounded-md overflow-hidden flex-none">
                <div className="bg-[#f8f9fa] border-b border-gray-200 px-4 py-3">
                  <h3 className="font-bold text-[#1e3a8a] text-[15px] uppercase tracking-wider">1. Efectivo en Caja (Flujo)</h3>
                </div>
                <div className="p-4 space-y-3.5">
                  <div className="flex justify-between items-center text-[15px]">
                    <span className="text-[#4b5563]">(+) Ventas en Efectivo:</span>
                    <span className="font-bold text-[#107c10]">+${displayVentasEf.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-[15px]">
                    <span className="text-[#4b5563]">(+) Entradas (F7):</span>
                    <span className="font-bold text-[#107c10]">+${displayEntradas.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-[15px]">
                    <span className="text-[#4b5563]">(-) Salidas (F8):</span>
                    <span className="font-bold text-[#a4262c]">-${displaySalidas.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-[15px] border-b border-gray-100 pb-3">
                    <span className="text-[#4b5563]">(-) Devoluciones (Efectivo):</span>
                    <span className="font-bold text-[#a4262c]">-${displayDevolucionesEf.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-[16px] pt-1">
                    <span className="font-bold text-gray-900">Efectivo Neto:</span>
                    <span className="font-bold text-[20px] text-[#107c10] leading-none">${flujoNetoEfectivo.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* 2. FONDO INICIAL */}
              <div className="bg-white border border-gray-200 shadow-sm rounded-md overflow-hidden flex-none">
                <div className="bg-[#f8f9fa] border-b border-gray-200 px-4 py-3">
                  <h3 className="font-bold text-[#1e3a8a] text-[15px] uppercase tracking-wider">2. Fondo Inicial</h3>
                </div>
                <div className="p-4 flex justify-between items-center text-[16px]">
                  <span className="text-[#4b5563] font-medium">Fondo Asignado:</span>
                  <span className="font-bold text-gray-900">${displayFondo.toFixed(2)}</span>
                </div>
              </div>

              {/* 3. TOTAL FÍSICO ESPERADO */}
              <div className="bg-[#f0fdf4] border border-[#bbf7d0] rounded-md shadow-sm p-5 flex flex-col items-center justify-center text-center flex-none">
                <span className="text-[15px] text-[#166534] font-bold uppercase tracking-wider mb-2">3. Total Físico Esperado</span>
                <span className="font-bold text-[38px] text-[#14532d] leading-none">${totalFisicoEsperado.toFixed(2)}</span>
              </div>
            </>
          )}

        </div>

        {/* ========================================================================= */}
        {/* COLUMNA CENTRAL (25%) */}
        {/* ========================================================================= */}
        <div className="w-full md:w-1/4 flex flex-col gap-4 overflow-y-auto pr-1 shrink-0 pb-2">

          {/* === MODO GLOBAL: DINERO EN CAJA === */}
          {tipoCorteActivo === 'dia' && (
            <div className="bg-white border border-gray-200 shadow-sm rounded-md overflow-hidden flex-none">
              <div className="bg-[#f8f9fa] border-b border-gray-200 px-4 py-3">
                <h3 className="font-bold text-[#1e3a8a] text-[15px] uppercase tracking-wider">2. Dinero en Caja (Efectivo)</h3>
              </div>
              <div className="p-4 space-y-3.5">
                <div className="flex justify-between items-center text-[15px]">
                  <span className="text-[#4b5563]">(+) Ventas en Efectivo:</span>
                  <span className="font-bold text-[#107c10]">+${displayVentasEf.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-[15px]">
                  <span className="text-[#4b5563]">(+) Entradas (F7):</span>
                  <span className="font-bold text-[#107c10]">+${displayEntradas.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-[15px]">
                  <span className="text-[#4b5563]">(-) Salidas (F8):</span>
                  <span className="font-bold text-[#a4262c]">-${displaySalidas.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-[15px] border-b border-gray-100 pb-3">
                  <span className="text-[#4b5563]">(-) Devoluciones (Efectivo):</span>
                  <span className="font-bold text-[#a4262c]">-${displayDevolucionesEf.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-[16px] pt-1">
                  <span className="font-bold text-gray-900">Efectivo Esperado:</span>
                  <span className="font-bold text-[20px] text-[#107c10] leading-none">${flujoNetoEfectivo.toFixed(2)}</span>
                </div>
              </div>
            </div>
          )}

          {/* === MODO CAJERO: RESULTADOS === */}
          {tipoCorteActivo === 'cajero' && (
            <>
              {/* 4. VENTAS DEL TURNO */}
              <div className="bg-white border border-gray-200 shadow-sm rounded-md overflow-hidden flex-none">
                <div className="bg-[#f8f9fa] border-b border-gray-200 px-4 py-3">
                  <h3 className="font-bold text-[#1e3a8a] text-[15px] uppercase tracking-wider">4. Ventas del Turno</h3>
                </div>
                <div className="p-4 space-y-3">
                  <div className="flex justify-between items-center text-[15px]">
                    <span className="text-[#4b5563]">Ventas en Efectivo:</span>
                    <span className="font-bold text-gray-900">${displayVentasEf.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-[15px]">
                    <span className="text-[#4b5563]">Ventas con Transferencia:</span>
                    <span className="font-bold text-gray-900">${displayVentasTrans.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-[15px] border-b border-gray-100 pb-3">
                    <span className="text-[#4b5563]">(-) Devoluciones / Cancelaciones:</span>
                    <span className="font-bold text-[#a4262c]">-${displayDevoluciones.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center pt-1">
                    <span className="text-[15px] font-bold text-gray-900">Total Vendido:</span>
                    <span className="font-bold text-[16px] text-gray-900 leading-none">${displayTotalVendido.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-[14px] text-[#4b5563]">
                    <span>(-) Costo de lo vendido:</span>
                    <span className="font-semibold">-${displayCostoVendido.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center mt-2 pt-3 border-t border-gray-200">
                    <span className="text-[16px] font-bold text-[#5c2d91] uppercase tracking-wider">Utilidad Neta:</span>
                    <span className="font-bold text-[22px] text-[#5c2d91] leading-none">${displayGananciaNeta.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* 5. ARQUEO (CIERRE) */}
              {cierreDelTurno ? (
                <div className="bg-white border border-gray-200 shadow-sm rounded-md overflow-hidden flex-none mb-2">
                  <div className="bg-[#f8f9fa] border-b border-gray-200 px-4 py-3">
                    <h3 className="font-bold text-[#1e3a8a] text-[15px] uppercase tracking-wider">5. Arqueo (Cierre)</h3>
                  </div>
                  <div className="p-4 space-y-3.5">
                    <div className="flex justify-between items-center text-[15px]">
                      <span className="text-[#4b5563]">Fondo Dejado:</span>
                      <span className="font-bold text-gray-900">${arqueoFondoDejado.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center text-[15px] border-b border-gray-100 pb-3">
                      <span className="text-[#4b5563]">Efectivo Retirado:</span>
                      <span className="font-bold text-gray-900">${arqueoEfectivoEntregado.toFixed(2)}</span>
                    </div>
                    
                    <div className="flex justify-between items-center text-[16px]">
                      <span className="font-bold text-gray-900">Total Físico Contado:</span>
                      <span className="font-bold text-[18px] text-gray-900">${arqueoDeclarado.toFixed(2)}</span>
                    </div>

                    {/* Alerta de Diferencia */}
                    <div className={`flex justify-between items-center p-3 mt-2 rounded-sm border ${
                      arqueoDiferencia < 0 ? 'bg-[#fde7e9] border-[#fad2d5] text-[#a4262c]' : 
                      arqueoDiferencia > 0 ? 'bg-[#fff4ce] border-[#fde7a9] text-[#975a16]' : 
                      'bg-[#dff6dd] border-[#c3f0c0] text-[#107c10]'
                    }`}>
                      <span className="text-[15px] font-bold uppercase tracking-wider">Diferencia:</span>
                      <span className="font-bold text-[20px]">
                        {arqueoDiferencia < 0 ? '-' : arqueoDiferencia > 0 ? '+' : ''}${Math.abs(arqueoDiferencia).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-gray-200 shadow-sm rounded-md p-5 flex flex-col items-center justify-center text-center flex-none mb-2">
                  <span className="text-[24px] mb-2">⏳</span>
                  <span className="text-[15px] font-semibold text-gray-800">Turno en curso</span>
                  <span className="text-[13px] text-gray-500 mt-1">Los datos de arqueo aparecerán aquí al cerrar el turno.</span>
                </div>
              )}
            </>
          )}

        </div>

        {/* ========================================================================= */}
        {/* COLUMNA DERECHA (50%): TABLAS F7 Y F8 */}
        {/* ========================================================================= */}
        <div className="w-full md:w-2/4 flex flex-col gap-6 min-w-0 pb-2">

          {/* Entradas F7 */}
          <div className="flex-1 bg-white border border-gray-200 shadow-sm rounded-md flex flex-col min-h-[200px] overflow-hidden">
            <div className="bg-[#107c10] px-4 py-2.5 flex justify-between items-center flex-none">
              <h3 className="font-semibold text-white text-[15px]">📥 Entradas de Efectivo (F7)</h3>
              <span className="bg-white/20 text-white text-[13px] font-bold px-2 py-0.5 rounded-full">{displayListaEntradas.length}</span>
            </div>
            <div className="flex-1 overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-gray-50 border-b border-gray-200 sticky top-0">
                  <tr className="text-[13px] font-bold text-gray-500 uppercase tracking-wider">
                    <th className="py-2.5 px-4 w-[90px]">Hora</th>
                    <th className="py-2.5 px-4">Motivo / Cajero</th>
                    <th className="py-2.5 px-4 text-right w-[120px]">Monto</th>
                  </tr>
                </thead>
                <tbody className="text-[15px] divide-y divide-gray-50">
                  {displayListaEntradas.length > 0 ? displayListaEntradas.map((e, idx) => (
                    <tr key={idx} className="hover:bg-gray-50">
                      <td className="py-3 px-4 text-gray-500 font-mono whitespace-nowrap">{new Date(e.fecha).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}</td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-gray-800 block mb-0.5">{e.motivo}</span>
                        <span className="text-[13px] text-gray-400">{normalizeCajero(e.cajero)}</span>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-[#107c10] whitespace-nowrap">+${parseFloat(e.cantidad).toFixed(2)}</td>
                    </tr>
                  )) : (
                    <tr><td colSpan="3" className="text-center py-8 text-gray-400 italic text-[15px]">Sin datos</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Salidas F8 */}
          <div className="flex-1 bg-white border border-gray-200 shadow-sm rounded-md flex flex-col min-h-[200px] overflow-hidden">
            <div className="bg-[#a4262c] px-4 py-2.5 flex justify-between items-center flex-none">
              <h3 className="font-semibold text-white text-[15px]">📤 Salidas de Efectivo (F8)</h3>
              <span className="bg-white/20 text-white text-[13px] font-bold px-2 py-0.5 rounded-full">{displayListaSalidas.length}</span>
            </div>
            <div className="flex-1 overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-gray-50 border-b border-gray-200 sticky top-0">
                  <tr className="text-[13px] font-bold text-gray-500 uppercase tracking-wider">
                    <th className="py-2.5 px-4 w-[90px]">Hora</th>
                    <th className="py-2.5 px-4">Motivo / Cajero</th>
                    <th className="py-2.5 px-4 text-right w-[120px]">Monto</th>
                  </tr>
                </thead>
                <tbody className="text-[15px] divide-y divide-gray-50">
                  {displayListaSalidas.length > 0 ? displayListaSalidas.map((s, idx) => (
                    <tr key={idx} className="hover:bg-gray-50">
                      <td className="py-3 px-4 text-gray-500 font-mono whitespace-nowrap">{new Date(s.fecha).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}</td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-gray-800 block mb-0.5">{s.motivo}</span>
                        <span className="text-[13px] text-gray-400">{normalizeCajero(s.cajero)}</span>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-[#a4262c] whitespace-nowrap">-${parseFloat(s.cantidad).toFixed(2)}</td>
                    </tr>
                  )) : (
                    <tr><td colSpan="3" className="text-center py-8 text-gray-400 italic text-[15px]">Sin datos</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};