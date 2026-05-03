import React, { useState, useRef, useEffect } from 'react';
import { db } from '../db.js';

export const VentasF1 = ({
  usuarioActual,
  activeModal, setActiveModal, handleAceptar,
  showNotas, setShowNotas,
  codigoBusqueda, setCodigoBusqueda, agregarProducto, inputRef,
  carrito, selectedItemIndex, setSelectedItemIndex,
  totalVenta, procesarVenta,
  fechaConsulta, setFechaConsulta, historialVentas,
  agregarProductoVarios, agregarProductoComun, registrarSalida,
  resultadosBusqueda, realizarBusqueda, irAModificarDesdeBusqueda, irAEliminarDesdeBusqueda,
  prodPesaje, setProdPesaje, // 👈 RECIBIMOS LOS PROPS DEL GRANEL
  ticketsPendientes, ticketActivoId, setTicketActivoId, addTicket, deleteTicket,
  historialEntradas, historialSalidas, registrarEntrada, eliminarMovimientoCaja,
  notasActuales, setNotasActuales,
  cancelarVentaHistorial,
  devolverArticuloVenta,
  aplicarDescuento,
  showToast
}) => {

  // ==========================================
  // ESCUCHADOR GLOBAL DEL ESCÁNER DE CÓDIGOS
  // ==========================================
  const bufferEscanner = useRef("");
  const timerEscanner = useRef(null);

  useEffect(() => {
    const handleKeyDownGlobal = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key.length !== 1 && e.key !== 'Enter') return;

      if (e.key === 'Enter') {
        if (bufferEscanner.current.length > 2) {
          const codigoLeido = bufferEscanner.current.toUpperCase();
          db.get(codigoLeido).then(doc => {
            agregarProductoVarios(codigoLeido, 1);
          }).catch(err => {
            if (showToast) showToast(`El producto ${codigoLeido} no existe.`, 'error');
          });
        }
        bufferEscanner.current = "";
        return;
      }

      bufferEscanner.current += e.key;
      clearTimeout(timerEscanner.current);
      timerEscanner.current = setTimeout(() => {
        bufferEscanner.current = "";
      }, 80);
    };

    window.addEventListener('keydown', handleKeyDownGlobal);
    return () => {
      window.removeEventListener('keydown', handleKeyDownGlobal);
      clearTimeout(timerEscanner.current);
    };
  }, []);

  const [ticketHoverIndex, setTicketHoverIndex] = useState(0);

  useEffect(() => {
    if (activeModal === 'cambio_ticket') {
      const idx = ticketsPendientes?.findIndex(t => t.id === ticketActivoId);
      setTicketHoverIndex(idx !== -1 ? idx : 0);
    }
  }, [activeModal, ticketActivoId, ticketsPendientes]);

  const [pagoCliente, setPagoCliente] = useState('');
  const pagoNum = parseFloat(pagoCliente) || 0;
  const cambio = pagoNum > totalVenta ? (pagoNum - totalVenta).toFixed(2) : '0.00';

  const [codigoVerificador, setCodigoVerificador] = useState('');
  const [productoVerificado, setProductoVerificado] = useState(null);
  const verificadorInputRef = useRef(null);

  const [metodoPago, setMetodoPago] = useState('Efectivo');
  const [referenciaTransfer, setReferenciaTransfer] = useState('');

  useEffect(() => {
    const handleFlechasCarrito = (e) => {
      if (activeModal || carrito.length === 0) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedItemIndex(prev => prev === null ? 0 : Math.min(prev + 1, carrito.length - 1));
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedItemIndex(prev => prev === null ? carrito.length - 1 : Math.max(prev - 1, 0));
      }
      if (activeModal !== 'verificador') {
        setCodigoVerificador('');
        setProductoVerificado(null);
      }
    };
    window.addEventListener('keydown', handleFlechasCarrito);
    return () => window.removeEventListener('keydown', handleFlechasCarrito);
  }, [activeModal, carrito.length, setSelectedItemIndex]);

  const entInputRef = useRef(null);
  const salInputRef = useRef(null);
  const pagoInputRef = useRef(null);

  const [codVarios, setCodVarios] = useState('');
  const [cantVarios, setCantVarios] = useState('0.00');
  const [descComun, setDescComun] = useState('Producto común');
  const [cantComun, setCantComun] = useState('1');
  const [precioComun, setPrecioComun] = useState('0.00');
  const [textoBusqueda, setTextoBusqueda] = useState('');
  const [filaSelecBusqueda, setFilaSelecBusqueda] = useState(0);

  const [notaLocal, setNotaLocal] = useState('');
  const [pesoGranel, setPesoGranel] = useState('');
  const [datosUltimaVenta, setDatosUltimaVenta] = useState(null); // 👈 Memoria de última venta
  
  useEffect(() => {
    if (showNotas) {
      setNotaLocal(notasActuales || '');
    } else {
      setNotaLocal('');
    }
  }, [showNotas, notasActuales]);

  useEffect(() => {
    if (activeModal === 'descuento' && selectedItemIndex !== null) {
      setPrecioDescuento(carrito[selectedItemIndex].precio);
    }
  }, [activeModal, selectedItemIndex, carrito]);

  useEffect(() => {
    if (activeModal !== 'cobrar') {
      setNotaLocal('');
      setPagoCliente('');
      setMetodoPago('Efectivo');
      setReferenciaTransfer('');
      if (showNotas) setShowNotas(false);
    }
    if (activeModal !== 'ventas_dia') setBusquedaVenta('');
    if (activeModal !== 'varios') {
      setCodVarios('');
      setCantVarios('0.00');
    }
    if (activeModal !== 'comun') {
      setDescComun('Producto común');
      setCantComun('1');
      setPrecioComun('0.00');
    }
    
    // Limpiar el peso si se cierra el modal de granel
    if (activeModal !== 'pedir_peso') {
      setPesoGranel('');
    }

    // 👇 AQUÍ ESTÁ LA MAGIA PARA EL VERIFICADOR (F9)
    if (activeModal !== 'verificador') {
      setCodigoVerificador('');
      setProductoVerificado(null);
    } else if (activeModal === 'verificador') {
      setTimeout(() => { if (verificadorInputRef.current) verificadorInputRef.current.focus(); }, 50);
    }
  }, [activeModal, showNotas, setShowNotas]);

  useEffect(() => {
    const mantenerFoco = (e) => {
      if (!activeModal && inputRef.current && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
        inputRef.current.focus();
      }
    };
    window.addEventListener('click', mantenerFoco);
    return () => window.removeEventListener('click', mantenerFoco);
  }, [activeModal, inputRef]);

  const [cantEntrada, setCantEntrada] = useState('0.00');
  const [motivoEntrada, setMotivoEntrada] = useState('');
  const [verHistorialE, setVerHistorialE] = useState(false);
  const [selE, setSelE] = useState(null);

  const [cantSalida, setCantSalida] = useState('0.00');
  const [motivoSalida, setMotivoSalida] = useState('');
  const [verHistorialS, setVerHistorialS] = useState(false);
  const [selS, setSelS] = useState(null);

  const [confirmMovData, setConfirmMovData] = useState(null);

  // =======================================================================
  // --- INICIO DE NUEVO CÓDIGO: FILTRADO DE ENTRADAS/SALIDAS DEL TURNO ---
  // =======================================================================
  // 1. Filtramos solo los de hoy y los ordenamos estrictamente por hora
  const entradasDelDia = [...(historialEntradas || [])]
    .filter(e => e.fecha && e.fecha.startsWith(fechaConsulta))
    .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());

  const salidasDelDia = [...(historialSalidas || [])]
    .filter(s => s.fecha && s.fecha.startsWith(fechaConsulta))
    .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());

  // 2. Buscamos la última apertura de CAJA DEL DÍA
  const ultimaApertura = [...entradasDelDia].reverse().find(e => e.motivo === 'APERTURA DE CAJA' || e.motivo === 'FONDO INICIAL');
  const tiempoInicioTurno = ultimaApertura ? new Date(ultimaApertura.fecha).getTime() : 0;

  // 3. Dejamos solo los movimientos hechos DESPUÉS de esa apertura
  const entradasF7DelTurno = entradasDelDia.filter(e => 
    e.motivo !== 'APERTURA DE CAJA' && 
    e.motivo !== 'FONDO INICIAL' &&
    new Date(e.fecha).getTime() >= tiempoInicioTurno
  );

  const salidasF8DelTurno = salidasDelDia.filter(s => 
    new Date(s.fecha).getTime() >= tiempoInicioTurno
  );
  // =======================================================================

  const [ventaSeleccionadaIdx, setVentaSeleccionadaIdx] = useState(0);
  const [articuloSelHistorial, setArticuloSelHistorial] = useState(0);
  const [busquedaVenta, setBusquedaVenta] = useState('');
  const [filtroCajeroVD, setFiltroCajeroVD] = useState('');
  const [devoluciones, setDevoluciones] = useState({});
  const [focoPanelVentasDia, setFocoPanelVentasDia] = useState('tickets');
  const [cantADevolver, setCantADevolver] = useState('');

  const [nombreNuevoTicket, setNombreNuevoTicket] = useState(`Ticket ${(ticketsPendientes?.length || 0) + 1}`);

  const activeTicket = ticketsPendientes?.find(t => t.id === ticketActivoId);
  const activeTicketName = activeTicket ? activeTicket.name : 'Ticket 1';

  const ventasDelDia = historialVentas?.filter(t => t.fecha.startsWith(fechaConsulta)) || [];
  const ticketSeleccionado = ventasDelDia[ventaSeleccionadaIdx];

  useEffect(() => {
    setVentaSeleccionadaIdx(0);
    setArticuloSelHistorial(0);
    setBusquedaVenta('');
    setFiltroCajeroVD('');
    setFocoPanelVentasDia('tickets');
  }, [fechaConsulta, activeModal]);

  useEffect(() => {
    const handleFlechasBuscador = (e) => {
      if (activeModal !== 'buscar') return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setFilaSelecBusqueda(prev => Math.min(prev + 1, resultadosBusqueda.length - 1));
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setFilaSelecBusqueda(prev => Math.max(prev - 1, 0));
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (resultadosBusqueda.length > 0) {
          const productoSeleccionado = resultadosBusqueda[filaSelecBusqueda];
          if (productoSeleccionado) {
            agregarProductoVarios(productoSeleccionado._id, 1);
            cerrarBusqueda();
          }
        }
      }
    };
    window.addEventListener('keydown', handleFlechasBuscador);
    return () => window.removeEventListener('keydown', handleFlechasBuscador);
  }, [activeModal, resultadosBusqueda, filaSelecBusqueda]);

  useEffect(() => {
    const handleFlechasVentasDia = (e) => {
      if (activeModal !== 'ventas_dia') return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (focoPanelVentasDia === 'tickets') {
          setVentaSeleccionadaIdx(prev => Math.min(prev + 1, ventasDelDia.length - 1));
          setArticuloSelHistorial(0);
        } else if (focoPanelVentasDia === 'articulos' && ticketSeleccionado) {
          setArticuloSelHistorial(prev => Math.min(prev + 1, ticketSeleccionado.articulos.length - 1));
        }
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (focoPanelVentasDia === 'tickets') {
          setVentaSeleccionadaIdx(prev => Math.max(prev - 1, 0));
          setArticuloSelHistorial(0);
        } else if (focoPanelVentasDia === 'articulos') {
          setArticuloSelHistorial(prev => Math.max(prev - 1, 0));
        }
      }
      if (e.key === 'ArrowRight') setFocoPanelVentasDia('articulos');
      if (e.key === 'ArrowLeft') setFocoPanelVentasDia('tickets');
    };
    window.addEventListener('keydown', handleFlechasVentasDia);
    return () => window.removeEventListener('keydown', handleFlechasVentasDia);
  }, [activeModal, focoPanelVentasDia, ventasDelDia.length, ticketSeleccionado]);

  useEffect(() => {
    if (activeModal === 'buscar') {
      setTextoBusqueda('');
      setFilaSelecBusqueda(0);
      realizarBusqueda('');
    }
    if (activeModal === 'entradas' && entInputRef.current) setTimeout(() => { if (entInputRef.current) entInputRef.current.select(); }, 50);
    if (activeModal === 'salidas' && salInputRef.current) setTimeout(() => { if (salInputRef.current) salInputRef.current.select(); }, 50);
    if (activeModal === 'cobrar') {
      setPagoCliente('');
      setTimeout(() => { if (pagoInputRef.current) pagoInputRef.current.select(); }, 50);
    }
    if (activeModal === 'nombre_nuevo_ticket') {
      let max = 0;
      ticketsPendientes?.forEach(t => {
        const match = t.name.match(/Ticket (\d+)/i);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > max) max = num;
        }
      });
      setNombreNuevoTicket(`Ticket ${max + 1}`);
    }
  }, [activeModal, ticketsPendientes]);

  const handleCrearTicket = (e) => {
    e.preventDefault();
    const existe = ticketsPendientes?.some(t => t.name.toLowerCase() === nombreNuevoTicket.toLowerCase());
    if (existe) {
      showToast(`¡Error! El ticket "${nombreNuevoTicket}" ya existe.`, "error");
      let max = 0;
      ticketsPendientes?.forEach(t => {
        const match = t.name.match(/Ticket (\d+)/i);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > max) max = num;
        }
      });
      setNombreNuevoTicket(`Ticket ${max + 1}`);
    } else {
      addTicket(nombreNuevoTicket);
      setActiveModal(null);
    }
  };

  const cerrarBusqueda = () => {
    setActiveModal(null);
    setTextoBusqueda('');
    realizarBusqueda('');
    setFilaSelecBusqueda(0);
    setBusquedaVenta('');
  };

  const handleFocus = (e) => e.target.select();

  const intentarCobrar = (conImpresion) => {
    if (carrito.length === 0) {
      showToast("Ticket con CERO PRODUCTOS... Imposible cobrar.", "error");
      return;
    }
    if (metodoPago === 'Transferencia' && (!referenciaTransfer || referenciaTransfer.trim() === '')) {
      showToast("Por favor ingresa el folio o referencia de la transferencia o depósito.", "error");
      return;
    }
    
    // 👇 Guardamos en memoria la última venta antes de limpiar
    setDatosUltimaVenta({ total: totalVenta, pago: pagoNum || totalVenta, cambio: cambio });

    if (conImpresion) {
      imprimirTicketVenta(carrito, totalVenta, pagoCliente, cambio, false, metodoPago);
      showToast("Imprimiendo ticket...", "success");
    }
    procesarVenta(metodoPago, referenciaTransfer);
    setPagoCliente('');
    setReferenciaTransfer('');
  };

  // Navegación para las tablas F7 y F8
  const handleKeyDownF7 = (e) => {
    if (entradasF7DelTurno.length === 0) return;
    const currentIndex = entradasF7DelTurno.findIndex(ent => ent._id === selE);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = currentIndex < entradasF7DelTurno.length - 1 ? currentIndex + 1 : currentIndex < 0 ? 0 : currentIndex;
      setSelE(entradasF7DelTurno[next]._id);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = currentIndex > 0 ? currentIndex - 1 : 0;
      setSelE(entradasF7DelTurno[prev]._id);
    }
  };

  const handleKeyDownF8 = (e) => {
    if (salidasF8DelTurno.length === 0) return;
    const currentIndex = salidasF8DelTurno.findIndex(sal => sal._id === selS);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = currentIndex < salidasF8DelTurno.length - 1 ? currentIndex + 1 : currentIndex < 0 ? 0 : currentIndex;
      setSelS(salidasF8DelTurno[next]._id);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = currentIndex > 0 ? currentIndex - 1 : 0;
      setSelS(salidasF8DelTurno[prev]._id);
    }
  };

  const getCantDisponible = () => {
    if (!ticketSeleccionado) return 0;
    const art = ticketSeleccionado.articulos[articuloSelHistorial];
    return art ? art.cantidad : 0;
  };

  const handleDevolverArticulo = () => {
    if (!ticketSeleccionado || ticketSeleccionado.articulos.length === 0) return;
    let totalPiezas = 0;
    ticketSeleccionado.articulos.forEach(a => { totalPiezas += a.cantidad; });
    if (totalPiezas <= 1) setActiveModal('cancelar_unico_articulo');
    else {
      setCantADevolver('');
      setActiveModal('devolver_cantidad');
    }
  };

  const confirmarDevolucion = (e) => {
    e.preventDefault();
    const aDevolver = parseFloat(cantADevolver);
    const disponible = getCantDisponible();
    if (!aDevolver || aDevolver <= 0 || aDevolver > disponible) {
      showToast("Cantidad inválida. Ingresa un número menor o igual a lo disponible.", "error");
      return;
    }
    let totalRestante = 0;
    ticketSeleccionado.articulos.forEach((art, idx) => {
      if (idx === articuloSelHistorial) totalRestante += (art.cantidad - aDevolver);
      else totalRestante += art.cantidad;
    });
    if (totalRestante <= 0) cancelarVentaHistorial(ticketSeleccionado);
    else devolverArticuloVenta(ticketSeleccionado, articuloSelHistorial, aDevolver);
    setActiveModal('ventas_dia');
  };

  // 👇 NUEVO: Función para agregar el producto a granel 👇
  const confirmarPesoGranel = (e) => {
    e.preventDefault();
    const peso = parseFloat(pesoGranel);
    if (!peso || peso <= 0) {
      if(showToast) showToast("Ingrese un peso válido.", "error");
      return;
    }
    agregarProductoVarios(prodPesaje._id, peso);
    if(setProdPesaje) setProdPesaje(null);
    setPesoGranel('');
    setActiveModal(null);
  };

  const imprimirTicketVenta = async (articulos, total, pago, cambio, esCopia = false, metodo = 'Efectivo') => {
    let confTicket = { linea1: 'Mi Negocio', linea2: 'Dirección', linea3: 'Teléfono', pie1: '¡Gracias por su compra!', pie2: 'Vuelva pronto', espacioArriba: 0, espacioAbajo: 3 };
    try {
      const configDB = await db.get('configuracion_general');
      if (configDB.ticket) confTicket = configDB.ticket;
    } catch (error) {}

    const generarEspacio = (cantidad) => {
      let html = '';
      for (let i = 0; i < (parseInt(cantidad) || 0); i++) html += '<div style="color: white; font-size: 10px;">.</div>';
      return html;
    };

    const lineasArriba = generarEspacio(confTicket.espacioArriba);
    const lineasAbajo = generarEspacio(confTicket.espacioAbajo);
    const ventana = window.open('', '', 'width=350,height=600');
    
    if (!ventana || ventana.closed || typeof ventana.closed === 'undefined') {
        if (showToast) showToast("¡Atención! El navegador bloqueó el ticket. Permite las ventanas emergentes arriba en la barra de direcciones.", "error");
        return;
    }

    const fecha = new Date().toLocaleString('es-MX');
    const titulo = esCopia ? "COPIA DE TICKET" : "TICKET DE VENTA";

    const htmlTicket = `
      <html><head><title>${titulo}</title>
      <style>
        @page { margin: 0; }
        body { font-family: 'Courier New', Courier, monospace; width: 280px; margin: 0 auto; padding: 10px; font-size: 12px; color: #000; }
        .center { text-align: center; } .bold { font-weight: bold; }
        .divider { border-top: 1px dashed #000; margin: 8px 0; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 1px 0; vertical-align: top; }
        .w-cant { width: 15%; text-align: left; }
        .w-desc { width: 55%; text-align: left; overflow: hidden; white-space: nowrap; }
        .w-imp { width: 30%; text-align: right; }
        .w-left { text-align: left; } .w-right { text-align: right; }
        h2 { margin: 5px 0; font-size: 16px; text-align: center; }
      </style></head>
      <body>
        ${lineasArriba}
        <h2 class="center" style="margin-bottom: 2px;">${confTicket.linea1}</h2>
        <p class="center" style="margin: 0;">${confTicket.linea2}</p>
        <p class="center" style="margin: 0;">${confTicket.linea3}</p>
        <div class="divider"></div>
        <h3 class="center" style="margin: 5px 0; font-size: 13px;">${titulo}</h3>
        <p class="center" style="margin: 0;">Fecha: ${fecha}</p>
        <div class="divider"></div>
        <table>
          <tr class="bold"><td class="w-cant">Cant.</td><td class="w-desc">Descripción</td><td class="w-imp">Importe</td></tr>
          ${articulos.map(art => `<tr><td class="w-cant">${art.cantidad}</td><td class="w-desc">${art.descripcion || art.codigo}</td><td class="w-imp">$${(art.precio * art.cantidad).toFixed(2)}</td></tr>`).join('')}
        </table>
        <div class="divider"></div>
        <table style="margin-bottom: 4px;">
          <tr class="bold" style="font-size: 14px;"><td class="w-left">TOTAL:</td><td class="w-right">$${total.toFixed(2)}</td></tr>
        </table>
        <table>
          <tr><td class="w-left">MÉTODO:</td><td class="w-right">${metodo === 'Transferencia' ? 'TRANSFERENCIA' : 'EFECTIVO'}</td></tr>
          <tr><td class="w-left">PAGÓ CON:</td><td class="w-right">$${(parseFloat(pago) || total).toFixed(2)}</td></tr>
          <tr><td class="w-left">CAMBIO:</td><td class="w-right">$${(parseFloat(cambio) || 0).toFixed(2)}</td></tr>
        </table>
        <div class="divider"></div>
        <p class="center bold" style="margin: 2px 0;">${confTicket.pie1}</p>
        <p class="center" style="margin: 2px 0;">${confTicket.pie2}</p>
        <p class="center" style="margin-top: 10px;">*** FIN DEL TICKET ***</p>
        ${lineasAbajo}
        <p class="center" style="margin-top: 10px; color: white;">.</p>
      </body></html>
    `;

    ventana.document.write(htmlTicket);
    ventana.document.close();
    setTimeout(() => { ventana.print(); ventana.close(); }, 400);
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!activeModal) {
        if (e.key === 'Insert') { e.preventDefault(); setActiveModal('varios'); }
        if (e.ctrlKey && (e.key === 'p' || e.key === 'P')) { e.preventDefault(); if (usuarioActual?.permisos?.v_comun) setActiveModal('comun'); else setActiveModal('auth_ventas_comun'); }
        if (e.key === 'F10') { e.preventDefault(); setActiveModal('buscar'); }
        
        // 👇 TECLA F11 MAYOREO (CON PERMISO DE DESCUENTO) 👇
        if (e.key === 'F11') { 
            e.preventDefault(); 
            if (!usuarioActual?.permisos?.v_descuentos) {
               setActiveModal('auth_ventas_descuentos');
               return;
            }
            if (selectedItemIndex !== null) {
              const item = carrito[selectedItemIndex];
              if (item.codigo === 'COMUN') {
                 if (showToast) showToast("El producto común no tiene mayoreo.", "error");
                 return;
              }
              // Vamos a la base de datos a traer el precio más fresco
              db.get(item.codigo).then(prod => {
                 const pm = parseFloat(prod.precio_mayoreo) || 0;
                 if (pm > 0) {
                    aplicarDescuento(selectedItemIndex, pm);
                 } else {
                    if (showToast) showToast("Este producto no tiene precio de mayoreo guardado en la base de datos.", "error");
                 }
              }).catch(() => {
                 if (showToast) showToast("Error al verificar el producto.", "error");
              });
            } else {
              if (showToast) showToast("Seleccione un producto del carrito primero.", "error");
            }
        }
        
        if (e.key === 'F7') { e.preventDefault(); if (usuarioActual?.permisos?.v_entradas) setActiveModal('entradas'); else setActiveModal('auth_ventas_entradas'); }
        if (e.key === 'F8') { e.preventDefault(); if (usuarioActual?.permisos?.v_salidas) setActiveModal('salidas'); else setActiveModal('auth_ventas_salidas'); }
        if (e.key === 'F9') { e.preventDefault(); setActiveModal('verificador'); }
        if (e.key === 'Delete') {
          e.preventDefault();
          if (selectedItemIndex !== null) {
            if (usuarioActual?.permisos?.v_borrar_item) setActiveModal('borrar');
            else setActiveModal('auth_ventas_borrar_item');
          } else showToast("Seleccione un producto para borrarlo.", "error");
        }
        if (e.key === 'F5') { e.preventDefault(); setActiveModal('cambio_ticket'); }
        if (e.key === 'F6') { e.preventDefault(); setActiveModal('nombre_nuevo_ticket'); }
        if (e.key === 'F12') { e.preventDefault(); if (usuarioActual?.permisos?.v_cobrar) setActiveModal('cobrar'); else setActiveModal('auth_ventas_cobrar'); }
      }

      if (activeModal === 'cobrar') {
        if (showNotas) {
          if (e.key === 'F1') { e.preventDefault(); setNotasActuales(notaLocal); setShowNotas(false); }
          if (e.key === 'Escape') { e.preventDefault(); setShowNotas(false); }
        } else {
          if (e.key === 'F5') { e.preventDefault(); setMetodoPago('Efectivo'); }
          if (e.key === 'F6') { e.preventDefault(); setMetodoPago('Transferencia'); }
          if (e.key === 'F1') { e.preventDefault(); intentarCobrar(true); }
          if (e.key === 'F2') { e.preventDefault(); intentarCobrar(false); }
          if (e.key === 'F4') { e.preventDefault(); setShowNotas(true); }
          if (e.key === 'Escape') { e.preventDefault(); setActiveModal(null); }
        }
      }

      if (activeModal === 'verificador') {
        if (e.key === 'F1') {
          e.preventDefault();
          if (productoVerificado) { agregarProductoVarios(productoVerificado._id, 1); setActiveModal(null); }
        }
      }

      if (activeModal === 'cambio_ticket') {
        if (e.key === 'ArrowDown') { e.preventDefault(); setTicketHoverIndex(prev => (prev + 1) % ticketsPendientes.length); }
        if (e.key === 'ArrowUp') { e.preventDefault(); setTicketHoverIndex(prev => (prev - 1 + ticketsPendientes.length) % ticketsPendientes.length); }
        if (e.key === 'Enter') {
          e.preventDefault();
          const selectedTicket = ticketsPendientes[ticketHoverIndex];
          if (selectedTicket) { setTicketActivoId(selectedTicket.id); setActiveModal(null); }
        }
      }

      if (activeModal && activeModal !== 'cobrar' && e.key === 'Escape') { e.preventDefault(); setActiveModal(null); }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [activeModal, showNotas, notaLocal, selectedItemIndex, intentarCobrar, setShowNotas, setActiveModal, setNotasActuales, showToast, ticketHoverIndex, ticketsPendientes, setTicketActivoId, usuarioActual]);

  return (
    <div className="flex-1 flex flex-col relative overflow-hidden bg-[#faf9f8]">

      {/* MODAL BONITO PARA ELIMINAR MOVIMIENTO */}
      {confirmMovData && (
        <div className="absolute inset-0 bg-black/20 z-[100] flex items-center justify-center font-sans transition-opacity duration-150">
          <div className="bg-white border border-gray-200 shadow-lg rounded-md w-[380px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-white px-5 py-3 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100">
              <span>Confirmar Eliminación</span>
              <button onClick={() => setConfirmMovData(null)} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f6cbd]">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-6 flex items-start gap-4 bg-white">
              <span className="text-3xl text-[#a4262c]">⚠️</span>
              <p className="text-[13px] text-gray-800 leading-relaxed mt-1">¿Seguro que deseas eliminar este registro de <b>{confirmMovData.tipo}</b>? Esta acción no se puede deshacer.</p>
            </div>
            <div className="bg-[#f3f2f1] px-5 py-4 flex justify-end gap-2 border-t border-gray-200">
              <button onClick={() => setConfirmMovData(null)} className="px-4 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold rounded-md transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]" autoFocus>
                Cancelar
              </button>
              <button onClick={() => {
                eliminarMovimientoCaja(confirmMovData.id);
                if (confirmMovData.tipo === 'entrada') setSelE(null);
                else setSelS(null);
                setConfirmMovData(null);
              }} className="px-4 py-1.5 bg-[#a4262c] hover:bg-[#8e1f26] text-[13px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#a4262c]">
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL VARIOS */}
      {activeModal === 'varios' && (
        <div className="absolute inset-0 bg-black/20 z-50 flex items-center justify-center transition-opacity duration-150">
          <form onSubmit={(e) => { e.preventDefault(); agregarProductoVarios(codVarios, cantVarios); setActiveModal(null); setCodVarios(''); setCantVarios('0.00'); }} className="bg-white border border-gray-200 shadow-lg rounded-md w-[450px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-white px-5 py-3 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100">
              <div className="flex items-center gap-2"><span className="text-[#0f6cbd]">📄</span> <span>Insertar Varios Productos</span></div>
              <button type="button" onClick={() => setActiveModal(null)} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f6cbd]">
                 <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="flex bg-[#faf9f8]">
              <div className="flex-1 flex flex-col p-6 text-gray-900 bg-white border-r border-gray-200">
                <div className="mb-4">
                  <label className="text-[13px] font-semibold text-gray-700 block mb-1.5">Código del Producto</label>
                  <input type="text" value={codVarios} onChange={(e) => setCodVarios(e.target.value)} className="border border-gray-300 border-b-gray-500 rounded-sm outline-none h-[32px] w-full px-3 text-gray-900 uppercase focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none" autoFocus required />
                </div>
                <div>
                  <label className="text-[13px] font-semibold text-gray-700 block mb-1.5">Cantidad</label>
                  <input type="number" step="1" min="1" value={cantVarios} onChange={(e) => setCantVarios(e.target.value)} onFocus={handleFocus} className="border border-gray-300 border-b-gray-500 rounded-sm h-[32px] w-full px-3 outline-none text-gray-900 bg-white focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none" required />
                </div>
              </div>
              <div className="w-[140px] bg-[#f3f2f1] p-4 flex flex-col items-center justify-center shrink-0">
                <button type="submit" className="w-full bg-[#0f6cbd] hover:bg-[#115ea3] text-white font-semibold rounded-md py-2 mb-3 flex items-center justify-center gap-2 shadow-sm outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd] transition-none text-[13px]">
                  Agregar
                </button>
                <button type="button" onClick={() => setActiveModal(null)} className="w-full bg-white border border-gray-300 hover:bg-gray-50 text-gray-800 font-semibold rounded-md py-2 flex items-center justify-center gap-2 shadow-sm outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none text-[13px]">
                  Cancelar
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL PESAJE / GRANEL */}
      {activeModal === 'pedir_peso' && prodPesaje && (
        <div className="absolute inset-0 bg-black/20 z-[100] flex items-center justify-center font-sans transition-opacity duration-150">
          <form 
             onSubmit={confirmarPesoGranel}
             className="bg-white border border-gray-200 shadow-lg rounded-md w-[400px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="bg-[#0f6cbd] px-5 py-3 flex justify-between items-center text-[15px] font-semibold text-white">
              <div className="flex items-center gap-2"><span>⚖️</span> <span>Venta a Granel</span></div>
              <button type="button" onClick={() => { setActiveModal(null); if(setProdPesaje) setProdPesaje(null); setPesoGranel(''); }} className="text-white hover:bg-[#115ea3] p-1.5 rounded-sm transition-colors focus:outline-none">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            
            <div className="p-6 flex flex-col items-center bg-[#faf9f8] border-b border-gray-200">
              <span className="text-[16px] text-gray-900 font-semibold mb-1 uppercase text-center leading-tight px-4">{prodPesaje.descripcion}</span>
              <span className="text-[13px] text-gray-500 font-medium mb-6">Precio base: ${prodPesaje.precio.toFixed(2)} x Kg</span>
              
              <label className="text-[13px] text-gray-700 font-semibold mb-2">Ingrese el peso (Kg/Gr):</label>
              <div className="flex items-center border border-gray-300 border-b-gray-500 rounded-sm px-3 h-[40px] bg-white focus-within:border-[#0f6cbd] focus-within:border-b-2 hover:border-gray-400 transition-none w-full max-w-[200px]">
                <input
                  type="number" step="0.001" min="0.001"
                  value={pesoGranel}
                  onChange={(e) => setPesoGranel(e.target.value)}
                  className="w-full outline-none text-[18px] text-gray-900 font-bold text-center bg-transparent"
                  placeholder="0.000"
                  autoFocus
                  required
                />
                <span className="text-gray-400 ml-2 font-semibold">Kg</span>
              </div>
            </div>

            <div className="bg-white px-5 py-4 flex justify-end gap-2">
              <button type="button" onClick={() => { setActiveModal(null); if(setProdPesaje) setProdPesaje(null); setPesoGranel(''); }} className="px-4 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold rounded-md shadow-sm outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none">
                Cancelar
              </button>
              <button type="submit" className="px-5 py-1.5 bg-[#0f6cbd] hover:bg-[#115ea3] text-[13px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd]">
                Agregar (Enter)
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL COMUN */}
      {activeModal === 'comun' && (
        <div className="absolute inset-0 bg-black/20 z-50 flex items-center justify-center transition-opacity duration-150">
          <form onSubmit={(e) => { e.preventDefault(); agregarProductoComun(descComun, cantComun, precioComun); setActiveModal(null); setDescComun('Producto común'); setCantComun('1'); setPrecioComun('0.00'); }} className="bg-white border border-gray-200 shadow-lg rounded-md w-[500px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-white px-5 py-3 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100">
              <div className="flex items-center gap-2"><span className="text-[#0f6cbd]">⌨</span> <span>Producto Común</span></div>
              <button type="button" onClick={() => setActiveModal(null)} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f6cbd]">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="flex bg-[#faf9f8]">
              <div className="flex-1 flex flex-col p-6 text-gray-900 bg-white border-r border-gray-200">
                <div className="mb-4">
                  <label className="text-[13px] font-semibold text-gray-700 block mb-1.5">Descripción del Producto</label>
                  <input type="text" value={descComun} onChange={(e) => setDescComun(e.target.value)} onFocus={handleFocus} className="border border-gray-300 border-b-gray-500 rounded-sm outline-none h-[32px] w-full px-3 text-[13px] text-gray-900 bg-white focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none" autoFocus required />
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex flex-col flex-1">
                    <label className="text-[13px] font-semibold text-gray-700 mb-1.5">Cantidad</label>
                    <input type="number" step="1" min="1" value={cantComun} onChange={(e) => setCantComun(e.target.value)} onFocus={handleFocus} className="border border-gray-300 border-b-gray-500 rounded-sm h-[32px] w-full px-3 outline-none text-gray-900 bg-white focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none" required />
                  </div>
                  <span className="font-semibold text-gray-400 mt-6">x</span>
                  <div className="flex flex-col flex-1">
                    <label className="text-[13px] font-semibold text-gray-700 mb-1.5">Precio Unitario</label>
                    <div className="flex items-center border border-gray-300 border-b-gray-500 rounded-sm bg-white h-[32px] w-full px-3 focus-within:border-[#0f6cbd] focus-within:border-b-2 hover:border-gray-400 transition-none">
                      <span className="text-gray-500 font-semibold mr-1.5">$</span>
                      <input type="number" step="0.50" min="0" value={precioComun} onChange={(e) => setPrecioComun(e.target.value)} onFocus={handleFocus} className="w-full outline-none text-gray-900 bg-transparent" required />
                    </div>
                  </div>
                </div>
              </div>
              <div className="w-[140px] bg-[#f3f2f1] p-4 flex flex-col items-center justify-center shrink-0">
                <button type="submit" className="w-full bg-[#0f6cbd] hover:bg-[#115ea3] text-white font-semibold rounded-md py-2 mb-3 flex items-center justify-center gap-2 shadow-sm outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd] transition-none text-[13px]">
                  Aceptar
                </button>
                <button type="button" onClick={() => setActiveModal(null)} className="w-full bg-white border border-gray-300 hover:bg-gray-50 text-gray-800 font-semibold rounded-md py-2 flex items-center justify-center gap-2 shadow-sm outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none text-[13px]">
                  Cancelar
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL BÚSQUEDA F10 */}
      {activeModal === 'buscar' && (
        <div className="absolute inset-0 bg-black/20 z-50 flex items-center justify-center transition-opacity duration-150">
          <form onSubmit={(e) => e.preventDefault()} className="bg-white border border-gray-200 shadow-lg rounded-md w-[700px] flex flex-col overflow-hidden h-[550px] animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-white px-5 py-4 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100 flex-none shrink-0">
              <div className="flex items-center gap-2"><span className="text-[#0f6cbd]">🔍</span> <span>Búsqueda de Productos (F10)</span></div>
              <button type="button" onClick={cerrarBusqueda} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f6cbd]">
                 <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            
            <div className="p-5 flex flex-col flex-none shrink-0 bg-[#faf9f8] border-b border-gray-200">
              <label className="text-[13px] font-semibold text-gray-700 mb-2">Escribe parte del código o descripción:</label>
              <div className="flex items-center border border-gray-300 border-b-gray-500 rounded-sm px-3 h-[36px] bg-white focus-within:border-[#0f6cbd] focus-within:border-b-2 hover:border-gray-400 transition-none">
                <span className="text-[15px] text-gray-500 mr-2">🔍</span>
                <input
                  type="text"
                  value={textoBusqueda}
                  onChange={(e) => {
                    setTextoBusqueda(e.target.value);
                    realizarBusqueda(e.target.value);
                    setFilaSelecBusqueda(0);
                  }}
                  onFocus={handleFocus}
                  className="outline-none w-full text-[14px] text-gray-900 bg-transparent"
                  placeholder="Buscar..."
                  autoFocus
                />
              </div>
            </div>

            <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-white">
              <div className="flex bg-[#f3f2f1] border-b border-gray-200 text-[12px] font-semibold text-gray-700 p-2 flex-none shrink-0">
                <div className="w-32 pl-2">Código</div>
                <div className="flex-1 pl-2">Descripción del Producto</div>
                <div className="w-24 text-right pr-4">Precio</div>
                <div className="w-24 text-center pr-2">Inventario</div>
              </div>
              <div className="flex-1 flex flex-col w-full overflow-y-auto">
                {resultadosBusqueda.map((prod, idx) => (
                  <div
                    key={prod._id}
                    onClick={() => setFilaSelecBusqueda(idx)}
                    className={`flex text-[13px] items-center cursor-pointer transition-none border-b border-gray-100 ${filaSelecBusqueda === idx ? 'bg-[#116dbd]' : 'bg-white hover:bg-gray-50'}`}
                  >
                    <div className={`w-32 pl-4 py-2 font-mono truncate ${filaSelecBusqueda === idx ? 'text-white' : 'text-gray-600'}`}>{prod._id}</div>
                    <div className={`flex-1 pl-2 py-2 font-medium truncate ${filaSelecBusqueda === idx ? 'text-white' : 'text-gray-900'}`}>{prod.descripcion || 'Sin descripción'}</div>
                    <div className={`w-24 text-right pr-4 py-2 font-semibold ${filaSelecBusqueda === idx ? 'text-white' : 'text-gray-900'}`}>${prod.precio.toFixed(2)}</div>
                    <div className={`w-24 text-center pr-2 py-2 font-medium ${filaSelecBusqueda === idx ? 'text-white' : 'text-gray-500'}`}>{prod.existencia !== undefined ? prod.existencia : 'N/A'}</div>
                  </div>
                ))}
                {resultadosBusqueda.length === 0 && (
                   <div className="flex-1 flex justify-center items-center text-gray-500 text-[13px]">No hay resultados que coincidan.</div>
                )}
              </div>
            </div>

            {/* --- BOTONES FIJOS EN LA PARTE INFERIOR --- */}
            <div className="bg-[#f3f2f1] border-t border-gray-300 flex flex-col flex-none shrink-0">
              {/* Acciones del producto */}
              <div className="flex justify-center gap-3 py-2 border-b border-gray-300 bg-[#fbfbfb]">
                <button 
                  type="button" 
                  onClick={() => {
                    const prod = resultadosBusqueda[filaSelecBusqueda];
                    if (!prod) return;
                    if (usuarioActual?.permisos?.p_modificar) { irAModificarDesdeBusqueda(prod); cerrarBusqueda(); } 
                    else { setActiveModal('auth_productos_modificar'); }
                  }} 
                  disabled={resultadosBusqueda.length === 0}
                  className="px-4 py-1 bg-white border border-gray-300 hover:bg-gray-50 text-gray-800 rounded-sm text-[12px] outline-none focus:ring-2 focus:ring-[#0f6cbd] transition-none flex items-center gap-1.5 disabled:opacity-50"
                >
                  <span>📝</span> Modificar Producto
                </button>
                <button 
                  type="button" 
                  onClick={() => {
                    const prod = resultadosBusqueda[filaSelecBusqueda];
                    if (!prod) return;
                    if (usuarioActual?.permisos?.p_eliminar) { irAEliminarDesdeBusqueda(prod); cerrarBusqueda(); } 
                    else { setActiveModal('auth_productos_eliminar'); }
                  }} 
                  disabled={resultadosBusqueda.length === 0}
                  className="px-4 py-1 bg-white border border-gray-300 hover:bg-gray-50 text-gray-800 rounded-sm text-[12px] outline-none focus:ring-2 focus:ring-[#0f6cbd] transition-none flex items-center gap-1.5 disabled:opacity-50"
                >
                  <span>🗑️</span> Eliminar Producto
                </button>
              </div>
              
              {/* Botones principales Aceptar/Cancelar */}
              <div className="flex justify-between items-center py-2.5 px-4 bg-[#f3f2f1]">
                <button 
                  type="button" 
                  onClick={() => {
                      const prod = resultadosBusqueda[filaSelecBusqueda];
                      if (prod) { agregarProductoVarios(prod._id, 1); cerrarBusqueda(); }
                  }}
                  disabled={resultadosBusqueda.length === 0}
                  className="px-6 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-900 rounded-sm text-[13px] outline-none focus:ring-2 focus:ring-[#107c10] transition-none flex items-center gap-2 disabled:opacity-50"
                >
                  <span className="text-[#107c10] font-bold text-[14px]">✔️</span> ENTER - Aceptar
                </button>

                <button 
                  type="button" 
                  onClick={cerrarBusqueda} 
                  className="px-6 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-900 rounded-sm text-[13px] outline-none focus:ring-2 focus:ring-[#0f6cbd] transition-none flex items-center gap-2"
                >
                  <span className="border border-gray-400 rounded-sm px-1 text-[10px] text-gray-600 font-bold bg-white shadow-sm">Esc</span> ESC - Cancelar
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL VERIFICADOR F9 */}
      {activeModal === 'verificador' && (
        <div className="absolute inset-0 bg-black/20 z-[100] flex items-center justify-center font-sans transition-opacity duration-150">
          <div className="bg-white border border-gray-200 shadow-lg rounded-md w-[500px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-[#0f6cbd] px-5 py-4 flex justify-between items-center text-[15px] font-semibold text-white">
              <div className="flex items-center gap-2"><span>📦</span> <span>Verificador de Precios</span></div>
              <button type="button" onClick={() => setActiveModal(null)} className="text-white hover:bg-[#115ea3] p-1.5 rounded-sm transition-colors focus:outline-none">
                 <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div className="p-8 flex flex-col bg-[#faf9f8] border-b border-gray-200 min-h-[320px]">
              
              <div className="flex items-center border border-gray-300 border-b-gray-500 rounded-sm px-3 h-[40px] bg-white focus-within:border-[#0f6cbd] focus-within:border-b-2 hover:border-gray-400 transition-none mb-6">
                <span className="text-gray-400 mr-3 text-[14px]">|||||</span>
                <input
                  ref={verificadorInputRef}
                  type="text"
                  value={codigoVerificador}
                  onChange={async (e) => {
                    const val = e.target.value.toUpperCase();
                    setCodigoVerificador(val);
                    if (val.trim() === '') { setProductoVerificado(null); return; }
                    try { const doc = await db.get(val); setProductoVerificado(doc); } 
                    catch (err) { setProductoVerificado(null); }
                  }}
                  className="w-full outline-none text-[16px] text-gray-900 font-semibold uppercase tracking-widest bg-transparent placeholder-gray-400"
                  placeholder="ESCANEA UN PRODUCTO"
                  autoFocus
                />
              </div>

              <div className="flex-1 flex flex-col items-center justify-center text-center">
                {productoVerificado ? (
                  <>
                    <span className="text-[20px] text-gray-900 font-semibold mb-4 uppercase leading-tight px-4">{productoVerificado.descripcion}</span>
                    <span className="text-[70px] text-[#0f6cbd] font-bold leading-none mb-2 tracking-tight">${productoVerificado.precio.toFixed(2)}</span>
                    <span className="text-[14px] text-gray-500 font-medium">Stock disponible: {productoVerificado.existencia || 0}</span>
                  </>
                ) : (
                  <>
                    <span className="text-[20px] text-gray-400 font-semibold mb-4 uppercase">-</span>
                    <span className="text-[70px] text-gray-300 font-bold leading-none mb-2 tracking-tight">$0.00</span>
                    <span className="text-[14px] text-gray-400 font-medium">-</span>
                  </>
                )}
              </div>
            </div>

            <div className="bg-white px-5 py-4 flex justify-between items-center">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold rounded-md shadow-sm outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none">
                ESC - Cancelar
              </button>
              
              <button
                type="button"
                onClick={() => { if (productoVerificado) { agregarProductoVarios(productoVerificado._id, 1); setActiveModal(null); } }}
                className={`px-5 py-1.5 text-[13px] font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd] ${productoVerificado ? 'bg-[#0f6cbd] hover:bg-[#115ea3] text-white' : 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200'}`}
                disabled={!productoVerificado}
              >
                F1 - Agregar a venta
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MODAL ENTRADAS */}
      {activeModal === 'entradas' && (
        <div className="absolute inset-0 bg-black/20 z-50 flex items-center justify-center transition-opacity duration-150">
          <form onSubmit={(e) => { e.preventDefault(); registrarEntrada(cantEntrada, motivoEntrada); setActiveModal(null); setCantEntrada('0.00'); setMotivoEntrada(''); setVerHistorialE(false); }} className="bg-white border border-gray-200 shadow-lg rounded-md w-[500px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-white px-5 py-3 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100">
              <div className="flex items-center gap-2"><span className="text-[#107c10]">📥</span> <span>Entrada de Efectivo</span></div>
              <button type="button" onClick={() => { setActiveModal(null); setVerHistorialE(false); }} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f6cbd]">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="flex bg-[#faf9f8]">
              <div className="flex-1 flex flex-col p-6 text-gray-900 bg-white border-r border-gray-200">
                <div className="mb-4">
                  <label className="text-[13px] font-semibold text-gray-700 block mb-1.5">Cantidad</label>
                  <div className="flex items-center border border-gray-300 border-b-gray-500 rounded-sm bg-white h-[36px] px-3 focus-within:border-[#0f6cbd] focus-within:border-b-2 hover:border-gray-400 transition-none">
                    <span className="text-[#107c10] text-[18px] font-semibold mr-1.5">$</span>
                    <input
                      ref={entInputRef}
                      type="number" step="0.50" min="0" value={cantEntrada}
                      onChange={(e) => setCantEntrada(e.target.value)}
                      onFocus={handleFocus}
                      className="w-full outline-none text-right text-gray-900 text-[18px] font-semibold bg-transparent"
                      autoFocus required
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[13px] font-semibold text-gray-700 block mb-1.5">Motivo, Razón, Proveedor</label>
                  <input type="text" value={motivoEntrada} onChange={(e) => setMotivoEntrada(e.target.value)} className="border border-gray-300 border-b-gray-500 rounded-sm outline-none h-[32px] w-full px-3 text-[13px] text-gray-900 bg-white focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none" required />
                </div>

                {verHistorialE && (
                  <div className="border-t border-gray-200 mt-5 pt-4 flex flex-col h-[200px]">
                    <p className="text-[13px] text-gray-900 font-semibold mb-2">Entradas del día</p>
                    <div className="flex-1 border border-gray-200 bg-white flex flex-col overflow-y-auto rounded-sm outline-none" tabIndex={0} onKeyDown={handleKeyDownF7}>
                      {entradasF7DelTurno.map((ent) => (
                        <div key={ent._id} onClick={() => setSelE(ent._id)} className={`flex px-3 py-2 text-[12px] cursor-pointer border-b border-gray-100 transition-none ${selE === ent._id ? 'bg-[#116dbd] text-white' : 'hover:bg-gray-50 bg-white text-gray-800'}`}>
                          <div className={`flex-1 truncate pr-2 ${selE === ent._id ? 'text-white' : 'text-gray-800'}`}>{ent.motivo || 'Sin especificar'}</div>
                          <div className={`w-20 text-right font-semibold ${selE === ent._id ? 'text-white' : 'text-[#107c10]'}`}>${ent.cantidad.toFixed(2)}</div>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-end mt-3">
                      <button type="button" onClick={() => { if (selE) { setConfirmMovData({ id: selE, tipo: 'entrada' }); } }} className="bg-white border border-gray-300 text-[12px] text-[#a4262c] font-semibold px-3 py-1 flex items-center gap-1 hover:bg-[#fde7e9] rounded-sm transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
                        🗑️ Eliminar
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="w-[140px] bg-[#f3f2f1] p-4 flex flex-col items-center justify-start shrink-0">
                <button type="submit" className="w-full bg-[#0f6cbd] hover:bg-[#115ea3] text-white font-semibold rounded-md py-2 mb-3 flex items-center justify-center gap-2 shadow-sm outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd] transition-none text-[13px]">
                  Aceptar
                </button>
                <button type="button" onClick={() => { setActiveModal(null); setVerHistorialE(false); }} className="w-full bg-white border border-gray-300 hover:bg-gray-50 text-gray-800 font-semibold rounded-md py-2 mb-4 flex items-center justify-center gap-2 shadow-sm outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none text-[13px]">
                  Cancelar
                </button>
                <button type="button" onClick={() => setVerHistorialE(!verHistorialE)} className="w-full bg-white border border-gray-300 hover:bg-gray-50 rounded-md py-2 flex items-center justify-center flex-col text-[12px] font-semibold text-[#0f6cbd] outline-none shadow-sm transition-none focus:outline-2 focus:outline-[#0f6cbd]">
                  Historial <span className="text-[10px] mt-0.5">▼</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL SALIDAS */}
      {activeModal === 'salidas' && (
        <div className="absolute inset-0 bg-black/20 z-50 flex items-center justify-center transition-opacity duration-150">
          <form onSubmit={(e) => { e.preventDefault(); registrarSalida(cantSalida, motivoSalida); setActiveModal(null); setCantSalida('0.00'); setMotivoSalida(''); setVerHistorialS(false); }} className="bg-white border border-gray-200 shadow-lg rounded-md w-[500px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-white px-5 py-3 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100">
              <div className="flex items-center gap-2"><span className="text-[#a4262c]">📤</span> <span>Salida de Efectivo</span></div>
              <button type="button" onClick={() => { setActiveModal(null); setVerHistorialS(false); }} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f6cbd]">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="flex bg-[#faf9f8]">
              <div className="flex-1 flex flex-col p-6 text-gray-900 bg-white border-r border-gray-200">
                <div className="mb-4">
                  <label className="text-[13px] font-semibold text-gray-700 block mb-1.5">Cantidad</label>
                  <div className="flex items-center border border-gray-300 border-b-gray-500 rounded-sm bg-white h-[36px] px-3 focus-within:border-[#0f6cbd] focus-within:border-b-2 hover:border-gray-400 transition-none">
                    <span className="text-[#a4262c] text-[18px] font-semibold mr-1.5">$</span>
                    <input
                      ref={salInputRef}
                      type="number" step="0.50" min="0" value={cantSalida}
                      onChange={(e) => setCantSalida(e.target.value)}
                      onFocus={handleFocus}
                      className="w-full outline-none text-right text-gray-900 text-[18px] font-semibold bg-transparent"
                      autoFocus required
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[13px] font-semibold text-gray-700 block mb-1.5">Motivo, Razón, Proveedor</label>
                  <input type="text" value={motivoSalida} onChange={(e) => setMotivoSalida(e.target.value)} className="border border-gray-300 border-b-gray-500 rounded-sm outline-none h-[32px] w-full px-3 text-[13px] text-gray-900 bg-white focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none" required />
                </div>

                {verHistorialS && (
                  <div className="border-t border-gray-200 mt-5 pt-4 flex flex-col h-[200px]">
                    <p className="text-[13px] text-gray-900 font-semibold mb-2">Salidas del día</p>
                    <div className="flex-1 border border-gray-200 bg-white flex flex-col overflow-y-auto rounded-sm outline-none" tabIndex={0} onKeyDown={handleKeyDownF8}>
                      {salidasF8DelTurno.map((sal) => (
                        <div key={sal._id} onClick={() => setSelS(sal._id)} className={`flex px-3 py-2 text-[12px] cursor-pointer border-b border-gray-100 transition-none ${selS === sal._id ? 'bg-[#116dbd] text-white' : 'hover:bg-gray-50 bg-white text-gray-800'}`}>
                          <div className={`flex-1 truncate pr-2 ${selS === sal._id ? 'text-white' : 'text-gray-800'}`}>{sal.motivo}</div>
                          <div className={`w-20 text-right font-semibold ${selS === sal._id ? 'text-white' : 'text-[#a4262c]'}`}>${sal.cantidad.toFixed(2)}</div>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-end mt-3">
                      <button type="button" onClick={() => { if (selS) { setConfirmMovData({ id: selS, tipo: 'salida' }); } }} className="bg-white border border-gray-300 text-[12px] text-[#a4262c] font-semibold px-3 py-1 flex items-center gap-1 hover:bg-[#fde7e9] rounded-sm transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
                        🗑️ Eliminar
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="w-[140px] bg-[#f3f2f1] p-4 flex flex-col items-center justify-start shrink-0">
                <button type="submit" className="w-full bg-[#0f6cbd] hover:bg-[#115ea3] text-white font-semibold rounded-md py-2 mb-3 flex items-center justify-center gap-2 shadow-sm outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd] transition-none text-[13px]">
                  Aceptar
                </button>
                <button type="button" onClick={() => { setActiveModal(null); setVerHistorialS(false); }} className="w-full bg-white border border-gray-300 hover:bg-gray-50 text-gray-800 font-semibold rounded-md py-2 mb-4 flex items-center justify-center gap-2 shadow-sm outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none text-[13px]">
                  Cancelar
                </button>
                <button type="button" onClick={() => setVerHistorialS(!verHistorialS)} className="w-full bg-white border border-gray-300 hover:bg-gray-50 rounded-md py-2 flex items-center justify-center flex-col text-[12px] font-semibold text-[#0f6cbd] outline-none shadow-sm transition-none focus:outline-2 focus:outline-[#0f6cbd]">
                  Historial <span className="text-[10px] mt-0.5">▼</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* --- MODAL HISTORIAL VENTAS DEL DÍA --- */}
      {activeModal === 'ventas_dia' && (
        <div className="absolute inset-0 bg-black/20 z-50 flex items-center justify-center transition-opacity duration-150">
          <div className="bg-white border border-gray-200 shadow-xl rounded-md w-[850px] h-[600px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-white px-5 py-4 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100 flex-none shrink-0">
              <div className="flex items-center gap-2"><span className="text-[#0f6cbd]">📄</span> <span>Ventas del Día y Devoluciones</span></div>
              <button onClick={() => setActiveModal(null)} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f6cbd]">
                 <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div className="flex flex-1 min-h-0 bg-[#faf9f8]">
              {/* LADO IZQUIERDO: LISTA DE TICKETS */}
              <div className="w-[380px] bg-white border-r border-gray-200 flex flex-col">
                <div className="p-4 border-b border-gray-200 bg-white flex-none">
                  <label className="text-[12px] font-semibold text-gray-700 mb-1.5 block">Buscar ticket (Folio o descripción):</label>
                  <div className="flex items-center border border-gray-300 border-b-gray-500 rounded-sm px-3 h-[32px] bg-white focus-within:border-[#0f6cbd] focus-within:border-b-2 hover:border-gray-400 transition-none">
                    <span className="text-[14px] text-gray-500 mr-2">🔍</span>
                    <input
                      type="text"
                      value={busquedaVenta}
                      onChange={(e) => setBusquedaVenta(e.target.value)}
                      className="outline-none w-full text-[13px] text-gray-900 bg-transparent placeholder-gray-400"
                      placeholder="Buscar..."
                      autoFocus
                    />
                  </div>
                </div>

                <div className="flex-1 flex flex-col min-h-0">
                  <div className="flex bg-[#f3f2f1] border-b border-gray-200 text-[12px] font-semibold text-gray-700 p-2 flex-none">
                    <div className="w-16 text-center">Folio</div>
                    <div className="w-12 text-center">Arts</div>
                    <div className="w-20 text-center">Hora</div>
                    <div className="flex-1 text-center">Total</div>
                  </div>
                  <div className="flex-1 overflow-y-auto">
                    {ventasDelDia.length > 0 ? (
                      ventasDelDia
                        .map((ticket, i) => ({ ...ticket, originalIndex: i, folioReal: ticket.folio || (ventasDelDia.length - i) }))
                        .filter(ticket => {
                          if (filtroCajeroVD && (ticket.cajero || 'Sin Cajero') !== filtroCajeroVD) return false;
                          if (!busquedaVenta.trim()) return true;
                          const termino = busquedaVenta.toLowerCase();
                          const matchFolio = ticket.folioReal.toString().includes(termino);
                          const matchNombre = `ticket ${ticket.folioReal}`.includes(termino);
                          const matchProd = ticket.articulos.some(a => (a.descripcion || a.codigo).toLowerCase().includes(termino));
                          return matchFolio || matchNombre || matchProd;
                        })
                        .map((ticket) => {
                          const i = ticket.originalIndex;
                          let artsRestantes = 0;
                          let totalRestante = 0;
                          ticket.articulos.forEach((a, idx) => {
                            const dev = (devoluciones[ticket._id] && devoluciones[ticket._id][idx]) || 0;
                            const cantReal = a.cantidad - dev;
                            if (cantReal > 0) {
                              artsRestantes += cantReal;
                              totalRestante += (cantReal * a.precio);
                            }
                          });

                          return (
                            <div
                              key={i}
                              onClick={() => {
                                setVentaSeleccionadaIdx(i);
                                setArticuloSelHistorial(0);
                                setFocoPanelVentasDia('tickets'); 
                              }}
                              className={`flex text-[13px] items-center border-b border-gray-100 py-1 cursor-pointer transition-none ${ventaSeleccionadaIdx === i ? 'bg-[#116dbd] text-white' : 'hover:bg-gray-50 text-gray-800'}`}
                            >
                              <div className={`w-16 text-center font-mono ${ventaSeleccionadaIdx === i ? 'text-white' : 'text-gray-600'}`}>{ticket.folioReal}</div>
                              <div className={`w-12 text-center ${ventaSeleccionadaIdx === i ? 'text-white' : 'text-gray-700'}`}>{artsRestantes}</div>
                              <div className={`w-20 text-center ${ventaSeleccionadaIdx === i ? 'text-white' : 'text-gray-700'}`}>{new Date(ticket.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                              <div className={`flex-1 text-center font-semibold ${ventaSeleccionadaIdx === i ? 'text-white' : 'text-gray-900'}`}>${totalRestante.toFixed(2)}</div>
                            </div>
                          );
                        })
                    ) : (
                      <div className="text-center mt-8 text-gray-500 text-[13px] font-medium">No hay ventas registradas este día.</div>
                    )}
                  </div>
                </div>

                <div className="border-t border-gray-200 p-4 bg-white flex flex-col gap-3 flex-none">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-3">
                      <label className="text-[12px] font-semibold text-gray-700 w-[45px]">Fecha:</label>
                      <input
                        type="date"
                        value={fechaConsulta}
                        onChange={(e) => setFechaConsulta(e.target.value)}
                        className="border border-gray-300 border-b-gray-500 rounded-sm outline-none flex-1 text-[12px] px-2 h-[28px] text-gray-900 bg-white focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <label className="text-[12px] font-semibold text-gray-700 w-[45px]">Cajero:</label>
                      <select
                        value={filtroCajeroVD}
                        onChange={(e) => setFiltroCajeroVD(e.target.value)}
                        className="border border-gray-300 border-b-gray-500 rounded-sm outline-none flex-1 text-[12px] px-2 h-[28px] text-gray-900 bg-white focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none cursor-pointer"
                      >
                        <option value="">Todos los cajeros</option>
                        {[...new Set(ventasDelDia.map(t => t.cajero || 'Sin Cajero'))].map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* LADO DERECHO: Tarjeta de Detalles */}
              <div className="flex-1 bg-[#f3f2f1] p-5 flex flex-col relative">
                <h3 className="text-gray-900 font-semibold text-[16px] mb-3">
                  {ticketSeleccionado ? `Ticket ${ventasDelDia.length - ventaSeleccionadaIdx}` : 'Ticket'}
                </h3>

                <div className="bg-white border border-gray-200 shadow-sm rounded-md flex-1 flex flex-col overflow-hidden relative">

                  {ticketSeleccionado && ticketSeleccionado.cancelado && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none bg-white/20">
                    <div className="text-[#a4262c] border-4 border-[#a4262c] rounded-md px-6 py-2 font-bold text-4xl transform -rotate-12 opacity-90 tracking-widest">
                      CANCELADO
                    </div>
                  </div>
                )}

                  <div className="p-5 text-[13px] text-gray-800 flex-1 overflow-y-auto">
                    {ticketSeleccionado ? (
                      <>
                        <div className="flex justify-between items-start mb-4 bg-[#faf9f8] p-3 rounded-sm border border-gray-100">
                          <div>
                            <p className="font-semibold text-gray-900 mb-1">Folio: <span className="font-normal text-gray-700">{ticketSeleccionado.folio || ticketSeleccionado.folioReal || 'S/F'}</span></p>
                            <p className="font-semibold text-gray-900 mb-1">Cajero: <span className="font-normal text-gray-700">{ticketSeleccionado.cajero || 'Sin Cajero'}</span></p>
                            <p className="font-semibold text-gray-900">Pago: <span className="font-normal text-gray-700">{ticketSeleccionado.metodo_pago === 'Transferencia' ? 'Transferencia/Depósito' : 'Efectivo'}</span></p>
                          </div>
                          <div className="text-right text-gray-500 text-[12px]">
                            {new Date(ticketSeleccionado.fecha).toLocaleString('es-MX', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>

                        <div className="flex border-b border-gray-200 pb-2 text-[12px] font-semibold text-gray-500 uppercase tracking-wider mt-4">
                          <div className="w-12 text-center">Cant</div>
                          <div className="flex-1 pl-2">Artículo</div>
                          <div className="w-20 text-right pr-2">Importe</div>
                        </div>

                        {ticketSeleccionado.articulos.map((art, i) => {
                          const dev = (devoluciones[ticketSeleccionado._id] && devoluciones[ticketSeleccionado._id][i]) || 0;
                          const cantReal = art.cantidad - dev;
                          if (cantReal <= 0) return null;

                          return (
                            <div
                              key={i}
                              onClick={() => {
                                setArticuloSelHistorial(i);
                                setFocoPanelVentasDia('articulos');
                              }}
                              className={`flex px-2 py-1 text-[13px] border-b border-gray-100 cursor-pointer transition-none ${articuloSelHistorial === i ? 'bg-[#116dbd] text-white' : 'hover:bg-gray-50 text-gray-800'}`}
                            >
                              <div className="w-12 text-center font-medium">{cantReal}</div>
                              <div className="flex-1 pl-2 truncate">{art.descripcion || art.codigo}</div>
                              <div className="w-20 text-right pr-2 font-semibold">${(cantReal * art.precio).toFixed(2)}</div>
                            </div>
                          );
                        })}
                      </>
                    ) : (
                      <div className="h-full flex items-center justify-center text-gray-500 font-medium text-[13px]">Seleccione un ticket para ver sus detalles.</div>
                    )}
                  </div>

                  <div className="px-5 py-2 flex-none bg-[#faf9f8] relative z-20 border-t border-gray-200">
                    <button onClick={() => {
                      if (usuarioActual?.permisos?.v_cancelar) handleDevolverArticulo();
                      else setActiveModal('auth_ventas_cancelar');
                    }} className="w-full bg-white border border-gray-300 rounded-md py-1.5 mb-2 flex items-center justify-center gap-2 shadow-sm hover:bg-gray-50 text-gray-800 text-[13px] font-semibold transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd] disabled:opacity-50 disabled:cursor-not-allowed" disabled={!ticketSeleccionado || ticketSeleccionado.cancelado}>
                      <span className="text-[#a4262c]">↩️</span> Devolver Artículo Seleccionado
                    </button>
                    
                    <div className="flex justify-between items-center border-t border-gray-200 pt-2 mt-0">
                      <button onClick={() => setShowNotas(true)} className={`text-[#0f6cbd] font-semibold text-[13px] hover:underline outline-none ${(!ticketSeleccionado || !ticketSeleccionado.notas || ticketSeleccionado.notas.trim() === '') ? 'opacity-50 cursor-not-allowed no-underline' : ''}`} disabled={!ticketSeleccionado || !ticketSeleccionado.notas || ticketSeleccionado.notas.trim() === ''}>
                        Ver Notas de Venta
                      </button>
                      <div className="flex flex-col items-end">
                        <p className="text-gray-900 font-bold text-[18px] leading-none">Total: ${ticketSeleccionado ? ticketSeleccionado.total.toFixed(2) : '0.00'}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-between mt-4 flex-none relative z-20">
                  <button onClick={() => {
                    if (!ticketSeleccionado) return;
                    if (usuarioActual?.permisos?.v_cancelar) setActiveModal('confirmar_cancelar_venta');
                    else setActiveModal('auth_ventas_cancelar');
                  }} className="bg-white border border-gray-300 px-4 py-1.5 text-[13px] font-semibold text-[#a4262c] rounded-md shadow-sm flex items-center gap-2 hover:bg-[#fde7e9] transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd] disabled:opacity-50 disabled:cursor-not-allowed" disabled={!ticketSeleccionado || ticketSeleccionado.cancelado}>
                    <span>🚫</span> Cancelar Ticket Completo
                  </button>
                  <button
                      onClick={() => {
                        if (ticketSeleccionado) {
                          const metodoSeguro = ticketSeleccionado.metodo_pago || 'Efectivo';
                          imprimirTicketVenta(ticketSeleccionado.articulos, ticketSeleccionado.total, ticketSeleccionado.total, 0, true, metodoSeguro);
                          showToast("Generando copia de ticket...", "success");
                        } else showToast("Selecciona un ticket primero", "error");
                      }}
                      className="bg-white border border-gray-300 px-4 py-1.5 text-[13px] font-semibold text-gray-800 rounded-md shadow-sm flex items-center gap-2 hover:bg-gray-50 transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]"
                    >
                      <span className="text-[#0f6cbd]">🖨️</span> Imprimir Copia
                  </button>
                </div>
              </div>
            </div>

            {/* VENTANA EMERGENTE DE NOTAS MÁS PEQUEÑA */}
            {showNotas && (
              <div className="absolute inset-0 bg-black/10 z-[60] flex items-center justify-center">
                <div className="bg-white border border-gray-200 shadow-lg rounded-md flex flex-col overflow-hidden w-[380px] h-[220px]">
                  <div className="bg-white px-4 py-3 flex justify-between items-center text-[14px] font-semibold text-gray-900 border-b border-gray-100">
                    <span>Notas del Ticket</span>
                    <button type="button" onClick={() => { setShowNotas(false); setNotaLocal(''); }} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f6cbd]">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                  </div>
                  <div className="flex-1 p-5 text-gray-900 flex flex-col bg-[#faf9f8]">
                    <textarea
                      value={ticketSeleccionado?.notas || ''}
                      readOnly
                      className="flex-1 border border-gray-300 rounded-sm outline-none p-3 resize-none text-[13px] bg-white cursor-default text-gray-700"
                    ></textarea>
                  </div>
                  <div className="bg-white p-3 border-t border-gray-200 flex justify-end">
                    <button type="button" onClick={() => { setShowNotas(false); setNotaLocal(''); }} className="bg-white border border-gray-300 rounded-md py-1.5 px-6 font-semibold shadow-sm hover:bg-gray-50 text-gray-800 text-[13px] outline-none focus:outline-2 focus:outline-[#0f6cbd]">
                      Cerrar
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Confirmar Cancelar Venta Completa */}
      {activeModal === 'confirmar_cancelar_venta' && (
        <div className="absolute inset-0 bg-black/20 z-[1002] flex items-center justify-center font-sans transition-opacity duration-150">
          <div className="bg-white border border-gray-200 shadow-lg rounded-md w-[380px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-white px-5 py-3 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100">
              <span>Cancelar Ticket</span>
              <button onClick={() => setActiveModal('ventas_dia')} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f6cbd]">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-6 flex items-start gap-4 bg-white">
              <span className="text-3xl text-[#a4262c]">⚠️</span>
              <p className="text-[13px] text-gray-800 leading-relaxed mt-1">¿Estás seguro de que deseas cancelar toda esta venta permanentemente?</p>
            </div>
            <div className="bg-[#f3f2f1] px-5 py-4 flex justify-end gap-2 border-t border-gray-200">
              <button onClick={() => setActiveModal('ventas_dia')} className="px-4 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold rounded-md transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]" autoFocus>
                No, mantener
              </button>
              <button onClick={() => { cancelarVentaHistorial(ticketSeleccionado); setActiveModal('ventas_dia'); }} className="px-5 py-1.5 bg-[#a4262c] hover:bg-[#8e1f26] text-[13px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#a4262c]">
                Sí, Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Cancelar Unico Articulo */}
      {activeModal === 'cancelar_unico_articulo' && (
        <div className="absolute inset-0 bg-black/20 z-[1002] flex items-center justify-center font-sans transition-opacity duration-150">
          <div className="bg-white border border-gray-200 shadow-lg rounded-md w-[420px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-white px-5 py-3 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100">
              <span>Atención</span>
              <button onClick={() => setActiveModal('ventas_dia')} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f6cbd]">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-6 flex items-start gap-4 bg-white">
              <div className="text-3xl text-[#0f6cbd]">ℹ️</div>
              <p className="text-[13px] text-gray-800 leading-relaxed mt-1">Al devolver el único artículo de este ticket, se cancelará toda la venta. ¿Deseas continuar y cancelar el ticket completo?</p>
            </div>
            <div className="bg-[#f3f2f1] px-5 py-4 flex justify-end gap-2 border-t border-gray-200">
              <button onClick={() => setActiveModal('ventas_dia')} className="px-4 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold rounded-md transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
                No
              </button>
              <button onClick={() => { cancelarVentaHistorial(ticketSeleccionado); setActiveModal('ventas_dia'); }} className="px-5 py-1.5 bg-[#0f6cbd] hover:bg-[#115ea3] text-[13px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd]">
                Sí, Continuar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Devolver Cantidad Específica */}
      {activeModal === 'devolver_cantidad' && (
        <div className="absolute inset-0 bg-black/20 z-[1002] flex items-center justify-center font-sans transition-opacity duration-150">
          <form onSubmit={confirmarDevolucion} className="bg-white border border-gray-200 shadow-lg rounded-md w-[350px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-white px-5 py-3 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100">
              <span>Devolución de Artículo</span>
              <button type="button" onClick={() => setActiveModal('ventas_dia')} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f6cbd]">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-6 flex flex-col items-center bg-[#faf9f8]">
              <p className="text-[13px] text-gray-800 mb-3 font-medium">Cantidad a devolver (Max: {getCantDisponible().toFixed(2)})</p>
              <input type="number" step="1" max={getCantDisponible()} value={cantADevolver} onChange={(e) => setCantADevolver(e.target.value)} onFocus={handleFocus} className="border border-gray-300 border-b-gray-500 rounded-sm w-[120px] h-[36px] outline-none px-3 text-center text-gray-900 font-semibold bg-white focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none" autoFocus required />
            </div>
            <div className="bg-white p-4 flex justify-center gap-3 border-t border-gray-200">
              <button type="button" onClick={() => setActiveModal('ventas_dia')} className="w-24 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold rounded-md transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">Cancelar</button>
              <button type="submit" className="w-24 py-1.5 bg-[#0f6cbd] hover:bg-[#115ea3] text-[13px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd]">Aceptar</button>
            </div>
          </form>
        </div>
      )}

      {/* MODALES TICKET F5, F6 Y BORRAR */}
      {activeModal === 'cambio_ticket' && (
        <div className="absolute inset-0 bg-black/20 z-[1000] flex items-center justify-center transition-opacity duration-150">
          <div className="bg-white border border-gray-200 shadow-lg rounded-md w-[320px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-white px-5 py-3 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100">
              <div className="flex items-center gap-2"><span className="text-[#0f6cbd]">🔄</span> <span>Cambiar Ticket (F5)</span></div>
              <button onClick={() => setActiveModal(null)} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-3 bg-[#faf9f8] text-gray-900 flex-1 overflow-y-auto max-h-56 min-h-24">
              {ticketsPendientes?.map((ticket, idx) => (
                <div key={ticket.id} className={`p-2.5 mb-1 rounded-sm cursor-pointer flex justify-between items-center transition-none border ${ticketHoverIndex === idx ? 'bg-[#f0f6ff] border-[#0f6cbd] text-[#0f6cbd] shadow-sm' : 'border-transparent hover:bg-gray-100'}`}>
                  <span onClick={() => { setTicketActivoId(ticket.id); setActiveModal(null); }} className="flex-1 font-semibold text-[13px]">
                    🧾 {ticket.name}
                  </span>
                  {ticketActivoId !== ticket.id && (
                    <button onClick={() => deleteTicket(ticket.id)} className={`text-[14px] ml-2 outline-none p-1 rounded-sm ${ticketHoverIndex === idx ? 'hover:bg-red-100 text-[#a4262c]' : 'text-gray-400 hover:text-[#a4262c] hover:bg-gray-200'}`}>🗑️</button>
                  )}
                </div>
              ))}
            </div>
            <div className="px-5 py-4 bg-white border-t border-gray-200">
              <button onClick={() => {
                const selectedTicket = ticketsPendientes[ticketHoverIndex];
                if (selectedTicket) { setTicketActivoId(selectedTicket.id); setActiveModal(null); }
              }} className="w-full bg-[#0f6cbd] hover:bg-[#115ea3] text-white font-semibold rounded-md py-2 flex justify-center items-center gap-2 shadow-sm outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd] text-[13px] transition-none">
                ENTER - Seleccionar
              </button>
            </div>
          </div>
        </div>
      )}

      {activeModal === 'nombre_nuevo_ticket' && (
        <div className="absolute inset-0 bg-black/20 z-[1001] flex items-center justify-center transition-opacity duration-150">
          <form onSubmit={handleCrearTicket} className="bg-white border border-gray-200 shadow-lg rounded-md w-[320px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-white px-5 py-3 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100">
              <div className="flex items-center gap-2"><span className="text-[#975a16]">⭐</span> <span>Poner en Espera (F6)</span></div>
              <button type="button" onClick={() => setActiveModal(null)} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-6 bg-[#faf9f8] text-gray-900 text-[13px]">
              <label className="block mb-2 font-semibold text-gray-700">Nombre o identificador del ticket:</label>
              <input type="text" value={nombreNuevoTicket} onChange={(e) => setNombreNuevoTicket(e.target.value)} onFocus={handleFocus} className="border border-gray-300 border-b-gray-500 rounded-sm outline-none h-[36px] w-full px-3 text-gray-900 font-semibold focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none bg-white" autoFocus required />
            </div>
            <div className="bg-white px-5 py-4 flex justify-end gap-2 border-t border-gray-200">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold rounded-md transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">Cancelar</button>
              <button type="submit" className="px-5 py-1.5 bg-[#0f6cbd] hover:bg-[#115ea3] text-[13px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd]">Aceptar</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL BORRAR ARTÍCULO */}
      {activeModal === 'borrar' && (
        <div className="absolute inset-0 bg-black/20 z-50 flex items-center justify-center transition-opacity duration-150">
          <form
            onSubmit={handleAceptar}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault();
                if (document.activeElement.id === 'btn-si') document.getElementById('btn-no')?.focus();
                else document.getElementById('btn-si')?.focus();
              }
            }}
            className="bg-white border border-gray-200 shadow-lg rounded-md w-[320px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="bg-white px-5 py-3 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100">
              <span>Confirmación</span>
              <button type="button" onClick={() => setActiveModal(null)} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-6 flex items-start gap-4 bg-[#faf9f8]">
              <span className="text-3xl text-[#a4262c]">⚠️</span>
              <p className="text-[13px] text-gray-800 leading-relaxed mt-1">¿Estás seguro de que deseas quitar este artículo de la lista?</p>
            </div>
            <div className="bg-white px-5 py-4 flex justify-end gap-2 border-t border-gray-200">
              <button id="btn-no" type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold rounded-md transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
                No
              </button>
              <button id="btn-si" type="submit" className="px-5 py-1.5 bg-[#a4262c] hover:bg-[#8e1f26] text-[13px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#a4262c]" autoFocus>
                Sí, quitar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL COBRAR (F12) FLUENT */}
      {activeModal === 'cobrar' && (
        <div className="absolute inset-0 bg-black/20 z-50 flex items-center justify-center transition-opacity duration-150">
          <form onSubmit={(e) => { e.preventDefault(); intentarCobrar(true); }} className="bg-white border border-gray-200 shadow-2xl rounded-md w-[700px] flex flex-col overflow-hidden relative animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-white px-6 py-4 flex justify-between items-center text-[18px] font-semibold text-gray-900 border-b border-gray-100 flex-none shrink-0">
              <div className="flex items-center gap-2"><span className="text-[#107c10]">💵</span> <span>Cobrar (F12)</span></div>
              <button type="button" onClick={() => { setActiveModal(null); setShowNotas(false); setNotasActuales(''); setNotaLocal(''); }} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f6cbd]">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            
            <div className="flex bg-[#faf9f8]">
              <div className="flex-1 flex flex-col p-8 border-r border-gray-200">
                <div className="flex flex-col items-center mb-8">
                  <span className="text-[14px] font-semibold text-gray-600 uppercase tracking-wider mb-2">Total a Cobrar</span>
                  <span className="text-[75px] text-[#0f6cbd] font-bold leading-none tracking-tight">${totalVenta.toFixed(2)}</span>
                </div>
                
                {/* BOTONES DE MÉTODO DE PAGO FLUENT */}
                <div className="flex justify-center gap-6 mb-8 w-full">
                  <div onClick={() => setMetodoPago('Efectivo')} className={`flex flex-col items-center cursor-pointer p-4 rounded-md border-2 transition-none w-40 ${metodoPago === 'Efectivo' ? 'border-[#0f6cbd] bg-[#f0f6ff] shadow-sm' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
                    <span className="text-4xl mb-2">💵</span>
                    <span className="text-[14px] text-gray-900 font-semibold">Efectivo</span>
                    <span className="text-[11px] text-gray-500 mt-1">F5</span>
                  </div>

                  <div onClick={() => setMetodoPago('Transferencia')} className={`flex flex-col items-center cursor-pointer p-4 rounded-md border-2 transition-none w-40 ${metodoPago === 'Transferencia' ? 'border-[#5c2d91] bg-[#f3e8ff] shadow-sm' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
                    <span className="text-4xl mb-2">📱</span>
                    <span className="text-[14px] text-gray-900 font-semibold">Transf/Depósito</span>
                    <span className="text-[11px] text-gray-500 mt-1">F6</span>
                  </div>
                </div>

                {/* FORMULARIO DINÁMICO */}
                <div className="flex flex-col items-center w-full">
                  {metodoPago === 'Efectivo' ? (
                    <div className="flex flex-col gap-5 w-full items-center">
                      <div className="flex items-center justify-between w-full max-w-[340px] bg-white p-3 border border-gray-200 rounded-md shadow-sm">
                        <label className="text-[15px] text-gray-800 font-semibold">Pagó Con:</label>
                        <div className="flex items-center border border-gray-300 border-b-gray-500 rounded-sm focus-within:border-[#0f6cbd] focus-within:border-b-2 hover:border-gray-400 transition-none bg-white h-[40px] px-2">
                          <span className="text-[#107c10] text-[20px] font-bold mr-1">$</span>
                          <input
                            ref={pagoInputRef}
                            type="number" step="0.50" min="0" value={pagoCliente}
                            onChange={(e) => setPagoCliente(e.target.value)}
                            onFocus={handleFocus}
                            className="w-28 text-gray-900 text-[20px] font-bold outline-none text-right bg-transparent placeholder-gray-300"
                            placeholder={totalVenta.toFixed(2)}
                            autoFocus
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between w-full max-w-[340px] bg-[#dff6dd] p-3 border border-[#c3f0c0] rounded-md shadow-sm">
                        <label className="text-[15px] text-[#107c10] font-semibold">Su Cambio:</label>
                        <span className="text-[#107c10] text-[26px] font-bold">${cambio}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center w-full max-w-[340px] bg-white p-5 rounded-md border border-gray-200 shadow-sm">
                      <label className="text-[14px] text-gray-900 font-semibold mb-3">Referencia o Folio de Pago:</label>
                      <div className="flex items-center border border-gray-300 border-b-gray-500 bg-[#f3f2f1] rounded-sm w-full h-[40px] focus-within:border-[#5c2d91] focus-within:border-b-2 transition-none hover:border-gray-400">
                        <span className="text-gray-500 text-[16px] px-3 font-semibold">#</span>
                        <input
                          type="text"
                          value={referenciaTransfer}
                          onChange={(e) => setReferenciaTransfer(e.target.value)}
                          onFocus={handleFocus}
                          className="w-full text-gray-900 text-[15px] outline-none pr-3 bg-transparent uppercase font-semibold tracking-wider placeholder-gray-400"
                          placeholder="REFERENCIA"
                          autoFocus
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
              
              {/* LADO DERECHO: ACCIONES FLUENT */}
              <div className="w-[240px] bg-white p-5 flex flex-col justify-between shrink-0">
                <div className="flex flex-col gap-3">
                  <button type="submit" onClick={(e) => { e.preventDefault(); intentarCobrar(true); }} className="w-full bg-[#0f6cbd] hover:bg-[#115ea3] text-white rounded-md py-3 flex flex-col items-center justify-center shadow-sm outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd] transition-none text-[13px] font-semibold">
                    <span>🖨️ Cobrar e Imprimir (F1)</span>
                  </button>
                  <button type="button" onClick={() => intentarCobrar(false)} className="w-full bg-white border border-gray-300 hover:bg-gray-50 text-gray-800 rounded-md py-3 flex flex-col items-center justify-center shadow-sm outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none text-[13px] font-semibold">
                    <span>📝 Solo Registrar (F2)</span>
                  </button>
                  
                  <div className="w-full h-px bg-gray-200 my-2"></div>
                  
                  <button type="button" onClick={() => setShowNotas(true)} className="w-full bg-white border border-gray-300 hover:bg-gray-50 text-gray-800 rounded-md py-2 flex flex-col items-center justify-center shadow-sm outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none text-[13px] font-semibold">
                    <span>💬 Notas de Venta (F4)</span>
                  </button>
                </div>
                
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col items-center bg-[#f3f2f1] p-3 rounded-md border border-gray-200">
                    <span className="text-gray-500 font-semibold text-[11px] uppercase tracking-wider">Artículos Totales</span>
                    <span className="text-gray-900 text-2xl font-bold mt-1">{carrito.reduce((sum, item) => sum + item.cantidad, 0)}</span>
                  </div>
                  
                  <button type="button" onClick={() => { setActiveModal(null); setShowNotas(false); setNotasActuales(''); setNotaLocal(''); }} className="w-full bg-white border border-gray-300 hover:bg-gray-50 text-gray-600 rounded-md py-2 flex justify-center items-center shadow-sm outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none text-[13px] font-semibold">
                    <span>ESC - Cancelar</span>
                  </button>
                </div>
              </div>
            </div>

            {/* VENTANA EMERGENTE DE NOTAS PARA F12 FLUENT */}
            {showNotas && (
              <div className="absolute inset-0 bg-black/10 z-[60] flex items-center justify-center">
                <div className="bg-white border border-gray-200 shadow-xl rounded-md flex flex-col overflow-hidden w-[450px] h-[300px] animate-in fade-in zoom-in-95 duration-150">
                  <div className="bg-white px-5 py-3 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100">
                    <div className="flex items-center gap-2"><span className="text-[#0f6cbd]">💬</span> <span>Notas Adicionales</span></div>
                    <button type="button" onClick={() => setShowNotas(false)} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                  </div>
                  
                  <div className="flex-1 p-5 text-gray-900 flex flex-col bg-[#faf9f8]">
                    <label className="text-[13px] mb-2 block font-semibold text-gray-700">Comentarios sobre esta venta:</label>
                    <textarea
                      value={notaLocal}
                      onChange={(e) => setNotaLocal(e.target.value)}
                      className="flex-1 border border-gray-300 border-b-gray-500 rounded-sm outline-none p-3 resize-none text-[13px] bg-white focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none"
                      placeholder="Escriba aquí sus notas..."
                      autoFocus
                    ></textarea>
                    <label className="flex items-center gap-2 text-[13px] mt-4 cursor-pointer text-gray-800 font-medium">
                      <input type="checkbox" defaultChecked className="accent-[#0f6cbd] w-4 h-4" /> Imprimir estas notas al final del ticket
                    </label>
                  </div>
                  <div className="bg-white px-5 py-4 border-t border-gray-200 flex justify-end gap-2">
                    <button type="button" onClick={() => setShowNotas(false)} className="px-4 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-[13px] text-gray-800 font-semibold rounded-md shadow-sm outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none">
                      Cancelar
                    </button>
                    <button type="button" onClick={() => { setNotasActuales(notaLocal); setShowNotas(false); }} className="px-5 py-1.5 bg-[#0f6cbd] hover:bg-[#115ea3] text-[13px] text-white font-semibold rounded-md shadow-sm outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd] transition-none">
                      Aceptar (F1)
                    </button>
                  </div>
                </div>
              </div>
            )}
          </form>
        </div>
      )}
      {/* --- ZONA PRINCIPAL DE VENTAS --- */}
      
      {/* 👇 NUEVO TÍTULO DE PESTAÑA (ESTILO FLUENT) 👇 */}
      <div className="bg-[#0f6cbd] text-white font-semibold px-3 py-0 text-lg shadow-sm flex-none shrink-0 flex items-center gap-2">
        <span></span> VENTA - {activeTicketName}
      </div>

      <div className="bg-white border-b border-gray-200 shadow-sm flex-none shrink-0">
        
        {/* Barra de Búsqueda Principal */}
        <form onSubmit={agregarProducto} className="px-4 py-2 flex items-center gap-4">
          <label className="text-gray-900 font-semibold text-[14px]">Código del Producto:</label>
          
          {/* Añadimos px-3 al contenedor general y el span con las rayitas */}
          <div className="flex items-center border border-gray-300 border-b-gray-500 rounded-sm focus-within:border-[#0f6cbd] focus-within:border-b-2 hover:border-gray-400 transition-none bg-white h-[40px] w-[682px] px-3">
            <span className="text-gray-400 mr-2 text-[14px] font-bold tracking-[1px]">|||||</span>
            <input
              ref={inputRef}
              type="text"
              value={codigoBusqueda}
              onChange={(e) => setCodigoBusqueda(e.target.value.toUpperCase())}
              onFocus={handleFocus}
              className="w-full outline-none bg-transparent uppercase text-[14px] font-semibold text-gray-900 placeholder-gray-400"
              placeholder="ESCANEA O ESCRIBE EL CÓDIGO AQUÍ"
              autoFocus
            />
          </div>
          
          {/* 👇 Aquí quitamos py-1.5 y pusimos h-[40px] y justify-center para igualar la altura */}
          <button type="submit" className="h-[40px] bg-[#0f6cbd] hover:bg-[#115ea3] text-white px-5 text-[13px] font-semibold rounded-md shadow-sm flex items-center justify-center gap-2 outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd] transition-none">
            <span>✓</span> Agregar Producto (ENTER)
          </button>
        </form>

        {/* Barra de botones F1-DEL FLUENT */}
        <div className="flex bg-[#f3f2f1] border-t border-gray-200 p-2 gap-2 flex-none shrink-0 overflow-x-auto">
          <button onClick={() => setActiveModal('varios')} className="bg-white border border-gray-300 px-3 py-1 text-[12px] font-medium text-gray-800 rounded-sm shadow-sm hover:bg-gray-50 outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none flex items-center gap-1.5">
            <span className="text-[#0f6cbd]">📄</span> Insertar Varios
          </button>
          <button onClick={() => {
            if (usuarioActual?.permisos?.v_comun) setActiveModal('comun');
            else setActiveModal('auth_ventas_comun');
          }} className="bg-white border border-gray-300 px-3 py-1 text-[12px] font-medium text-gray-800 rounded-sm shadow-sm hover:bg-gray-50 outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none flex items-center gap-1.5">
            <span className="text-[#0f6cbd]">⌨</span> CTRL+P Prod. Común
          </button>
          <button onClick={() => setActiveModal('buscar')} className="bg-white border border-gray-300 px-3 py-1 text-[12px] font-medium text-gray-800 rounded-sm shadow-sm hover:bg-gray-50 outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none flex items-center gap-1.5">
            <span className="text-[#0f6cbd]">🔍</span> F10 Buscar
          </button>

          <button 
            onClick={() => {
              if (!usuarioActual?.permisos?.v_descuentos) {
                 setActiveModal('auth_ventas_descuentos');
                 return;
              }
              if (selectedItemIndex !== null) {
                const item = carrito[selectedItemIndex];
                if (item.codigo === 'COMUN') {
                   if (showToast) showToast("El producto común no tiene mayoreo.", "error");
                   return;
                }
                // Vamos a la base de datos a traer el precio más fresco
                db.get(item.codigo).then(prod => {
                   const pm = parseFloat(prod.precio_mayoreo) || 0;
                   if (pm > 0) {
                      aplicarDescuento(selectedItemIndex, pm);
                   } else {
                      if (showToast) showToast("Este producto no tiene precio de mayoreo guardado en la base de datos.", "error");
                   }
                }).catch(() => {
                   if (showToast) showToast("Error al verificar el producto.", "error");
                });
              } else {
                if (showToast) showToast("Seleccione un producto del carrito primero.", "error");
              }
            }} 
            className="bg-white border border-gray-300 px-3 py-1 text-[12px] font-medium text-gray-800 rounded-sm shadow-sm flex items-center gap-1.5 hover:bg-gray-50 outline-none focus:outline-2 focus:outline-[#5c2d91] transition-none"
          >
            <span className="text-[#5c2d91]">🏷️</span> F11 Mayoreo
          </button>

          <button onClick={() => {
            if (usuarioActual?.permisos?.v_entradas) setActiveModal('entradas');
            else setActiveModal('auth_ventas_entradas');
          }} className="bg-white border border-gray-300 px-3 py-1 text-[12px] font-medium text-gray-800 rounded-sm shadow-sm hover:bg-gray-50 outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none flex items-center gap-1.5">
            <span className="text-[#107c10]">📥</span> F7 Entradas
          </button>
          <button onClick={() => {
            if (usuarioActual?.permisos?.v_salidas) setActiveModal('salidas');
            else setActiveModal('auth_ventas_salidas');
          }} className="bg-white border border-gray-300 px-3 py-1 text-[12px] font-medium text-gray-800 rounded-sm shadow-sm hover:bg-gray-50 outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none flex items-center gap-1.5">
            <span className="text-[#a4262c]">📤</span> F8 Salidas
          </button>
          <button onClick={() => {
            if (selectedItemIndex !== null) {
              if (usuarioActual?.permisos?.v_borrar_item) setActiveModal('borrar');
              else setActiveModal('auth_ventas_borrar_item');
            } else {
              showToast("Seleccione un producto para borrarlo.", "error");
            }
          }}
            className="bg-white border border-gray-300 px-3 py-1 text-[12px] font-medium text-gray-800 rounded-sm shadow-sm flex items-center gap-1.5 hover:bg-[#fde7e9] outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none"
          >
            <span>🗑️</span> SUPR Borrar Artículo
          </button>

          <button 
            onClick={() => setActiveModal('verificador')} 
            className="bg-white border border-gray-300 px-3 py-1 text-[12px] font-medium text-gray-800 rounded-sm shadow-sm flex items-center gap-1.5 hover:bg-gray-50 outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none"
          >
            <span className="text-[#975a16] font-bold text-[14px]">📦</span> F9 Verificador
          </button>
        </div>
      </div>

      {/* PESTAÑAS TICKETS FLUENT */}
      <div className="bg-[#f3f2f1] pt-2 px-3 flex-none border-b border-gray-200 shrink-0">
        <div className="flex gap-1 items-end">
          {ticketsPendientes?.map((ticket) => (
            <div
              key={ticket.id}
              onClick={() => setTicketActivoId(ticket.id)}
              className={`${ticketActivoId === ticket.id
                ? 'bg-white border border-gray-200 border-b-white font-semibold text-[#0f6cbd] rounded-t-md relative top-[1px] shadow-sm z-10'
                : 'border border-transparent hover:bg-gray-200 text-gray-600 rounded-t-md'} 
                     px-4 py-1.5 text-[13px] flex items-center gap-2 cursor-pointer transition-none`}
            >
              🧾 {ticket.name}
            </div>
          ))}
        </div>
      </div>

      {/* TABLA DEL CARRITO FLUENT */}
      <div className="flex-1 bg-white flex flex-col border-b border-gray-200 min-h-0">
        <div className="flex bg-[#faf9f8] border-b border-gray-200 text-[12px] text-gray-700 font-semibold flex-none shrink-0">
          <div className="w-36 p-2 pl-4 text-left border-r border-gray-200">Código de Barras</div>
          <div className="w-[450px] p-2 pl-4 text-left border-r border-gray-200">Descripción del Producto</div>
          <div className="w-28 p-2 text-center border-r border-gray-200">Precio Venta</div>
          <div className="w-20 p-2 text-center border-r border-gray-200">Cantidad</div>
          <div className="w-32 p-2 text-center border-r border-gray-200 text-gray-900 bg-[#f3f2f1]">Importe</div>
          <div className="w-28 p-2 text-center border-r border-gray-200">Existencia</div>
          <div className="flex-1"></div>
        </div>

        <div className="flex-1 overflow-y-auto flex flex-col min-h-0 bg-white">
          {carrito.map((item, idx) => (
            <div 
              key={idx} 
              onClick={() => setSelectedItemIndex(idx)} 
              // 👇 Cambiamos el fondo principal de la fila a azul cuando se selecciona
              className={`flex border-b border-gray-100 text-[13px] items-center cursor-pointer transition-none ${selectedItemIndex === idx ? 'bg-[#116dbd]' : 'bg-white hover:bg-gray-50'}`}
            >
              {/* 👇 Cada celda revisa si está seleccionada para pintarse de blanco o de su color gris original */}
              <div className={`w-36 py-2.5 px-4 text-left border-r border-gray-100 font-mono truncate ${selectedItemIndex === idx ? 'text-white' : 'text-gray-600'}`}>{item.codigo}</div>
              <div className={`w-[450px] py-2.5 px-4 border-r border-gray-100 truncate font-medium ${selectedItemIndex === idx ? 'text-white' : 'text-gray-900'}`}>{item.descripcion || item.codigo}</div>

              {/* CELDA DE PRECIO */}
              <div className={`w-28 py-1 px-2 border-r border-gray-100 text-center font-semibold transition-none ${selectedItemIndex === idx ? 'text-white' : 'text-gray-700'}`}>
                ${item.precio.toFixed(2)}
              </div>

              <div className={`w-20 py-2.5 px-2 border-r border-gray-100 text-center font-bold ${selectedItemIndex === idx ? 'text-white' : 'text-gray-900'}`}>{item.cantidad}</div>

              {/* CELDA DE IMPORTE */}
              <div className={`w-32 py-2.5 px-2 border-r border-gray-100 text-center font-bold ${selectedItemIndex === idx ? 'text-white' : 'text-gray-900 bg-[#faf9f8]'}`}>
                ${item.importe.toFixed(2)}
              </div>

              <div className={`w-28 py-2.5 px-2 border-r border-gray-100 text-center font-medium ${selectedItemIndex === idx ? 'text-white' : 'text-gray-500'}`}>{item.existencia !== undefined ? item.existencia : 'N/A'}</div>
              <div className="flex-1"></div>
            </div>
          ))}
          {/* RELLENO BLANCO HASTA ABAJO */}
          <div className="flex-1 flex min-h-[50px]" onClick={() => setSelectedItemIndex(null)}></div>
        </div>
      </div>

      {/* BARRA INFERIOR DE ACCIONES FLUENT */}
      <div className="bg-[#faf9f8] border-t border-gray-200 flex-none shrink-0 relative z-0 px-4 pt-2 pb-2">
        
        {/* Usamos items-start para que ambos lados se peguen arriba */}
        {/* 1. Cambiamos items-start por items-stretch para igualar la altura con el lado derecho */}
        <div className="flex justify-between items-stretch gap-6">
          
          {/* 2. Cambiamos gap-2.5 por justify-between para que el espacio se reparta solo */}
          <div className="flex flex-col flex-0 justify-between py-0">
            
            {/* 1. Texto movido aquí adentro para que se alinee con F12 */}
            <div className="text-gray-700 text-[13px] flex items-center gap-2">
              <span className="font-bold text-gray-900">{carrito.length}</span>
              <span className="font-semibold">Productos en la venta actual ({activeTicketName}).</span>
            </div>

            {/* 2. Botones F5, F6, Eliminar */}
            <div className="flex gap-3">
              <button onClick={() => setActiveModal('cambio_ticket')} className="w-[120px] bg-white border border-gray-300 py-1.5 text-[12px] font-semibold rounded-md shadow-sm flex items-center justify-center gap-2 hover:bg-gray-50 text-gray-800 outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none">
                <span className="text-[#0f6cbd]">🔄</span> F5 - Cambiar
              </button>
              
              <button onClick={() => setActiveModal('nombre_nuevo_ticket')} className="w-[120px] bg-white border border-gray-300 py-1.5 text-[12px] font-semibold rounded-md shadow-sm flex items-center justify-center gap-2 hover:bg-gray-50 text-gray-800 outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none">
                <span className="text-[#975a16]">⭐</span> F6 - Pendiente
              </button>
              
              <button onClick={() => deleteTicket(ticketActivoId)} className="w-[120px] bg-white border border-gray-300 py-1.5 text-[12px] font-semibold rounded-md shadow-sm flex items-center justify-center gap-2 hover:bg-gray-50 text-[#a4262c] outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none disabled:opacity-50 disabled:cursor-not-allowed" disabled={ticketsPendientes?.length <= 1}>
                <span>🗑️</span> Eliminar
              </button>
            </div>

            {/* Cajitas TOTAL, PAGÓ CON, CAMBIO (Más compactas con persistencia) */}
            <div className="flex items-center gap-2">
               <div className="flex gap-2">
                 <div className="flex flex-col justify-center items-center bg-white border border-gray-200 py-0.5 px-2 rounded-md shadow-sm w-[110px] h-[45px]">
                   <span className="text-gray-500 text-[10px] uppercase font-bold leading-none mt-0.5">Total</span>
                   <span className="text-[#0f6cbd] text-[17px] font-bold leading-none mt-0.5">${(carrito.length === 0 && datosUltimaVenta ? datosUltimaVenta.total : totalVenta).toFixed(2)}</span>
                 </div>
                 <div className="flex flex-col justify-center items-center bg-white border border-gray-200 py-0.5 px-2 rounded-md shadow-sm w-[110px] h-[45px]">
                   <span className="text-gray-500 text-[10px] uppercase font-bold leading-none mt-0.5">Pagó Con</span>
                   <span className="text-gray-900 text-[17px] font-bold leading-none mt-0.5">${(carrito.length === 0 && datosUltimaVenta ? datosUltimaVenta.pago : pagoNum).toFixed(2)}</span>
                 </div>
                 <div className="flex flex-col justify-center items-center bg-white border border-gray-200 py-0.5 px-2 rounded-md shadow-sm w-[110px] h-[45px]">
                   <span className="text-gray-500 text-[10px] uppercase font-bold leading-none mt-0.5">Cambio</span>
                   <span className="text-[#107c10] text-[17px] font-bold leading-none mt-0.5">${carrito.length === 0 && datosUltimaVenta ? datosUltimaVenta.cambio : cambio}</span>
                 </div>
               </div>
               
               {/* Botón borrar memoria */}
               {carrito.length === 0 && datosUltimaVenta && (
                 <button 
                    onClick={() => setDatosUltimaVenta(null)}
                    className="w-[24px] h-[45px] bg-white border border-gray-300 rounded-md flex items-center justify-center text-gray-400 hover:bg-[#fde7e9] hover:text-[#a4262c] hover:border-[#fad2d5] transition-none outline-none"
                    title="Limpiar datos de venta"
                 >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
                 </button>
               )}
            </div>
          </div>

          {/* LADO DERECHO: Alineación por Columnas (Cobrar/Reimprimir y Total/Ventas) */}
          <div className="flex gap-3 w-[420px] shrink-0">
            
            {/* Columna Izquierda: F12 Cobrar y Reimprimir */}
            <div className="flex flex-col gap-2 w-[180px]">
              {/* Botón Cobrar */}
              <button onClick={() => {
                  if (usuarioActual?.permisos?.v_cobrar) setActiveModal('cobrar');
                  else setActiveModal('auth_ventas_cobrar');
              }} className="h-[65px] w-full bg-[#116dbd] hover:bg-[#0f5a9c] text-white font-semibold rounded-md shadow-sm flex items-center justify-center gap-3 transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#116dbd]">
                <span className="text-white text-2xl">🛒</span> 
                <span className="text-white text-[18px]">F12 - Cobrar</span>
              </button>

              {/* Botón Reimprimir (Más delgado: h-[32px]) */}
              <button
                onClick={() => {
                  const ultimo = historialVentas.find(t => !t.cancelado);
                  if (ultimo) {
                    const metodoSeguro = ultimo.metodo_pago || 'Efectivo';
                    imprimirTicketVenta(ultimo.articulos, ultimo.total, ultimo.total, 0, true, metodoSeguro);
                    showToast("Reimprimiendo último ticket...", "success");
                  } else {
                    showToast("No hay ventas para reimprimir", "error");
                  }
                }}
                className="h-[32px] w-full bg-white border border-gray-300 text-gray-800 font-semibold text-[11px] rounded-md shadow-sm flex items-center justify-center gap-2 hover:bg-gray-50 outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none"
              >
                <span className="text-gray-500 text-[14px]">🖨️</span> Reimprimir Último
              </button>
            </div>

            {/* Columna Derecha: Total y Ventas del Día */}
            <div className="flex flex-col gap-2 flex-1">
              {/* Cuadro de Total */}
              <div className="h-[65px] w-full bg-white border border-gray-200 rounded-md shadow-sm flex items-center justify-center">
                <span className="text-[60px] font-normal text-[#116dbd] leading-none tracking-tight">
                  ${totalVenta.toFixed(2)}
                </span>
              </div>

              {/* Botón Ventas del día (Más delgado: h-[32px]) */}
              <button 
                onClick={() => setActiveModal('ventas_dia')} 
                className="h-[32px] w-full bg-white border border-gray-300 text-gray-800 font-semibold text-[11px] rounded-md shadow-sm flex items-center justify-center gap-2 hover:bg-gray-50 outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none"
              >
                <span className="text-gray-500 text-[14px]">📄</span> Ventas del día y Devoluciones
              </button>
            </div>

          </div>

        </div>
      </div>
    </div>
  );
};