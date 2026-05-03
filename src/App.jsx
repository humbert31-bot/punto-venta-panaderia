import { useState, useRef, useEffect } from 'react';
import { db, cambiarSucursalDB } from './db.js'; // 👈 Agregamos cambiarSucursalDB
import { getCurrentWindow } from '@tauri-apps/api/window';

import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { TabBar } from './components/TabBar';
import { ModalSalir } from './components/ModalSalir';

import { Login } from './views/Login';
import { Caja } from './views/Caja';
import { VentasF1 } from './views/VentasF1';
import { ProductosF3 } from './views/ProductosF3';
import { InventarioF4 } from './views/InventarioF4';
import { Configuracion } from './views/Configuracion';
import { Corte } from './views/Corte';

export default function App() {
   // ==========================================
   // 1. ESTADOS GLOBALES (Memoria)
   // ==========================================
   const sucursalGuardada = localStorage.getItem('sucursal_activa');
   const [vista, setVista] = useState(sucursalGuardada ? 'login' : 'seleccionar_sucursal'); // 👈 Estado inteligente
   const [usuarioActual, setUsuarioActual] = useState(null);
   const [fondoInicial, setFondoInicial] = useState(0);
   const [historialVentas, setHistorialVentas] = useState([]);
   const [codigoBusqueda, setCodigoBusqueda] = useState('');
   const [selectedItemIndex, setSelectedItemIndex] = useState(null);

   // --- NOTIFICACIONES (Sustituto de alerts) ---
   const [toast, setToast] = useState(null);

   const showToast = (message, type = 'success') => {
      setToast({ message, type });
      setTimeout(() => { setToast(null); }, 3000);
   };

   // --- Memoria para múltiples tickets 100% INDEPENDIENTES ---
   const [ticketsPendientes, setTicketsPendientes] = useState([{ id: 1, name: 'Ticket 1', carrito: [], notas: '' }]);
   const [ticketActivoId, setTicketActivoId] = useState(1);

   // Estados derivados del ticket activo
   const activeTicket = ticketsPendientes.find(t => t.id === ticketActivoId) || ticketsPendientes[0];
   const carrito = activeTicket.carrito || [];
   const setCarrito = (newCart) => {
      setTicketsPendientes(prev => prev.map(t =>
         t.id === ticketActivoId ? { ...t, carrito: newCart } : t
      ));
   };

   const notasActuales = activeTicket.notas || '';
   const setNotasActuales = (newNotas) => {
      setTicketsPendientes(prev => prev.map(t =>
         t.id === ticketActivoId ? { ...t, notas: newNotas } : t
      ));
   };

   // Modales y Buscadores
   const [activeModal, setActiveModal] = useState(null);
   const [showNotas, setShowNotas] = useState(false);
   const [resultadosBusqueda, setResultadosBusqueda] = useState([]);
   const [prodPesaje, setProdPesaje] = useState(null); // 👇 Guarda el producto a granel temporalmente
   const [historialEntradas, setHistorialEntradas] = useState([]);
   const [historialSalidas, setHistorialSalidas] = useState([]);

   // Sub-vistas de cada sección
   const [subVistaProductos, setSubVistaProductos] = useState('nuevo');
   const [subVistaInventario, setSubVistaInventario] = useState('agregar');
   const [subVistaConfiguracion, setSubVistaConfiguracion] = useState('menu');

   // Formularios
   const [nuevoCodigo, setNuevoCodigo] = useState('');
   const [nuevaDesc, setNuevaDesc] = useState('');
   const [nuevoPrecio, setNuevoPrecio] = useState('');
   const [nuevoCosto, setNuevoCosto] = useState('');
   const [nuevaExistencia, setNuevaExistencia] = useState('');
   // 👇 NUEVAS VARIABLES PARA F3 👇
   const [aGranel, setAGranel] = useState(false);
   const [nuevoPrecioMayoreo, setNuevoPrecioMayoreo] = useState('');
   const [busquedaInv, setBusquedaInv] = useState('');
   const [prodEncontrado, setProdEncontrado] = useState(null);
   const [cantidadASurtir, setCantidadASurtir] = useState('');
   const [busquedaMod, setBusquedaMod] = useState('');
   const [prodAModificar, setProdAModificar] = useState(null);
   const [busquedaEliminar, setBusquedaEliminar] = useState('');
   const [prodAEliminar, setProdAEliminar] = useState(null);

   // --- LÍMITE GLOBAL DE INVENTARIO ---
   const [limiteBajoInv, setLimiteBajoInv] = useState(5);

   // Corte
   const [mostrarCorte, setMostrarCorte] = useState(false);
   const [fechaConsulta, setFechaConsulta] = useState(new Date(new Date().getTime() - (new Date().getTimezoneOffset() * 60000)).toISOString().split('T')[0]);

   const [datosCierreForzado, setDatosCierreForzado] = useState(null); 
   const [fondoAdmin, setFondoAdmin] = useState('');
   const [efectivoAdmin, setEfectivoAdmin] = useState('');
   
   const inputRef = useRef(null);
   const vistaAutorizadaRef = useRef(null);
   const cajeroOriginalRef = useRef(null);

   // 👇 REGLA DE ORO: EL ADMIN SIEMPRE TIENE ACCESO TOTAL 👇
   const inyectarPoderesAbsolutos = (cajero) => {
      if (cajero && cajero.usuario === 'admin') {
         return {
            ...cajero,
            permisos: {
               v_cobrar: true, v_comun: true, v_entradas: true, v_salidas: true, v_descuentos: true, v_borrar_item: true, v_cancelar: true,
               p_crear: true, p_modificar: true, p_eliminar: true,
               i_agregar: true, i_ajustar: true, i_bajos: true, i_reporte_inv: true, i_reporte_mov: true,
               o_configuracion: true, o_corte: true, o_relevo: true
            }
         };
      }
      return cajero;
   };

   // 👇 NUEVO: ESCUDO ANTI ALT+F4 (Obliga a cerrar turno) 👇
   useEffect(() => {
      let unlisten;
      const bloquearCierre = async () => {
         unlisten = await getCurrentWindow().onCloseRequested((event) => {
            // Si no presionaron nuestro botón oficial, bloqueamos el cierre de Windows
            if (!window.forzarApagado) {
               event.preventDefault(); 
               showToast("⚠️ ACCESO DENEGADO: Realiza tu cierre de turno para poder salir.", "error");
            }
         });
      };
      bloquearCierre();
      
      return () => {
         if (unlisten) unlisten();
      };
   }, []);

   // 👇 NUEVAS FUNCIONES DE MEMORIA DE SESIÓN 👇
   useEffect(() => {
      // 👇 BLOQUEO DE SEGURIDAD EXTREMA 👇
      // Si no hay sucursal, ignoramos todo y forzamos la pantalla de selección
      if (!localStorage.getItem('sucursal_activa')) {
         setVista('seleccionar_sucursal');
         return; 
      }

      const sesionGuardada = localStorage.getItem('sesion_pdv');
      if (sesionGuardada) {
         try {
            const data = JSON.parse(sesionGuardada);
            if (data.usuario && data.fondo !== undefined) {
               setUsuarioActual(inyectarPoderesAbsolutos(data.usuario));
               setFondoInicial(data.fondo);

               if (data.bloqueado) {
                  setVista('login');
               } else {
                  setVista('principal');
               }
            }
         } catch (e) { }
      }
   }, []);

   const handleLoginSuccess = (cajeroBD) => {
      const cajero = inyectarPoderesAbsolutos(cajeroBD);
      const sesionGuardada = localStorage.getItem('sesion_pdv');

      if (sesionGuardada) {
         try {
            const data = JSON.parse(sesionGuardada);

            if (data.usuario && data.usuario.usuario !== cajero.usuario) {
               if (cajero.usuario === 'admin') {
                  setDatosCierreForzado({
                     admin: cajero,
                     cajeroAnterior: data.usuario
                  });
                  setVista('cierre_forzado');
                  return;
               }
               return `⚠️ Turno abierto: ${data.usuario.nombre}. Solo un Admin puede forzar el cierre.`;
            }

            data.bloqueado = false;
            localStorage.setItem('sesion_pdv', JSON.stringify(data));

            setUsuarioActual(cajero);
            setFondoInicial(data.fondo || 0);
            setVista('principal');
         } catch (e) {
            setUsuarioActual(cajero);
            setVista('caja');
         }
      } else {
         setUsuarioActual(cajero);
         setVista('caja');
      }
   };

   const abrirTurno = async (monto) => {
      setFondoInicial(monto);
      localStorage.setItem('sesion_pdv', JSON.stringify({ usuario: usuarioActual, fondo: monto, bloqueado: false }));

      try {
         const valorLimpio = parseFloat(monto) || 0;
         if (valorLimpio >= 0) { 
            await db.put({
               _id: `entrada_${new Date().getTime()}_${Math.random().toString(36).substr(2, 5)}`,
               tipo_documento: 'entrada_efectivo',
               fecha: new Date(new Date().getTime() - (new Date().getTimezoneOffset() * 60000)).toISOString().slice(0, -1),
               cantidad: valorLimpio,
               motivo: 'APERTURA DE CAJA',
               cajero: usuarioActual ? usuarioActual.nombre : 'Administrador de la Tienda'
            });
         }
      } catch (error) {
         console.error("Error al guardar el fondo inicial:", error);
      }

      setVista('principal');
   };

   const cerrarTurno = async (datosCierre = {}) => {
      let montoFinal = 0, fondo = 0, entregado = 0, notas = '';

      if (typeof datosCierre === 'object' && datosCierre !== null) {
          montoFinal = parseFloat(datosCierre.totalDeclarado) || 0;
          fondo = parseFloat(datosCierre.fondoDejado) || 0;
          entregado = parseFloat(datosCierre.efectivoEntregado) || 0;
          notas = datosCierre.notas || '';
      } else {
          montoFinal = parseFloat(datosCierre) || 0; 
      }

      try {
         await db.put({
            _id: `cierre_${new Date().getTime()}_${Math.random().toString(36).substr(2, 5)}`,
            tipo_documento: 'cierre_turno',
            fecha: new Date(new Date().getTime() - (new Date().getTimezoneOffset() * 60000)).toISOString().slice(0, -1),
            cantidad_declarada: montoFinal,
            fondo_dejado: fondo,
            efectivo_entregado: entregado,
            notas_cierre: notas,
            cajero: usuarioActual ? usuarioActual.nombre : 'Desconocido'
         });
      } catch (e) {
         console.error("Error guardando cierre", e);
      }

      localStorage.removeItem('sesion_pdv');
      setUsuarioActual(null);
      setFondoInicial(0);
      setVista('login');
      setActiveModal(null);

      const nuevoIdTicket = Date.now();
      setTicketsPendientes([{ id: nuevoIdTicket, name: 'Ticket 1', carrito: [], notas: '' }]);
      setTicketActivoId(nuevoIdTicket);
      setSelectedItemIndex(null);

      showToast(`Turno cerrado. Total Físico reportado: $${montoFinal.toFixed(2)}`, "success");
   };

   const bloquearTerminal = () => {
      const sesionGuardada = localStorage.getItem('sesion_pdv');
      if (sesionGuardada) {
         try {
            const data = JSON.parse(sesionGuardada);
            data.bloqueado = true;
            localStorage.setItem('sesion_pdv', JSON.stringify(data));
         } catch (e) { }
      }
      setVista('login');
      setActiveModal(null);

      const nuevoIdTicket = Date.now();
      setTicketsPendientes([{ id: nuevoIdTicket, name: 'Ticket 1', carrito: [], notas: '' }]);
      setTicketActivoId(nuevoIdTicket);
      setSelectedItemIndex(null);
   };

   // 👇 MODIFICADO: FUNCIÓN PARA APAGAR LA VENTANA DE TAURI 👇
   const cerrarSistema = async () => {
      const confirmar = window.confirm("¿Estás seguro de que deseas apagar la terminal por completo?");
      if (confirmar) {
         window.forzarApagado = true; // 👈 Desactivamos el escudo internamente
         await getCurrentWindow().close();
      }
   };

   // ==========================================
   // 2. LÓGICA DE NEGOCIO Y BASE DE DATOS
   // ==========================================

   const registrarMovimientoInventario = async (producto, tipoMovimiento, cantidadMovida, cajero = 'Administrador de la Tienda') => {
      try {
         const mov = {
            _id: `movInv_${new Date().getTime()}_${Math.random().toString(36).substr(2, 5)}`,
            tipo_documento: 'movimiento_inventario',
            fecha: new Date(new Date().getTime() - (new Date().getTimezoneOffset() * 60000)).toISOString().slice(0, -1),
            codigo: producto._id,
            descripcion: producto.descripcion,
            habia: producto.existencia || 0,
            tipo: tipoMovimiento,
            cantidad: cantidadMovida,
            cajero: cajero
         };
         await db.put(mov);
      } catch (err) {
         console.error("Error al registrar movimiento:", err);
      }
   };

   const addTicket = (nombre) => {
      const nombreDuplicado = ticketsPendientes.some(t => t.name.toLowerCase() === nombre.toLowerCase());
      if (nombreDuplicado) {
         showToast(`¡Error! Ya existe un ticket con el nombre "${nombre}".`, 'error');
         return;
      }
      const nuevoId = Date.now();
      setTicketsPendientes([...ticketsPendientes, { id: nuevoId, name: nombre, carrito: [], notas: '' }]);
      setTicketActivoId(nuevoId);
   };

   const deleteTicket = (id) => {
      if (ticketsPendientes.length <= 1) return;
      const filtrados = ticketsPendientes.filter(t => t.id !== id);
      setTicketsPendientes(filtrados);
      if (ticketActivoId === id) {
         setTicketActivoId(filtrados[0].id);
      }
   };

   const agregarProducto = async (e) => {
      if (e) e.preventDefault();
      if (!codigoBusqueda.trim()) return;
      try {
         let prod;
         try {
            prod = await db.get(codigoBusqueda);
         } catch (error) {
            const result = await db.allDocs({ include_docs: true });
            const found = result.rows.find(r => r.id.toLowerCase() === codigoBusqueda.toLowerCase());
            if (found) prod = found.doc;
            else throw error;
         }

         const codigoReal = prod._id;

         // 👇 INTERCEPTAMOS SI ES A GRANEL 👇
         if (prod.a_granel) {
            setProdPesaje(prod);
            setActiveModal('pedir_peso');
            setCodigoBusqueda('');
            return; // Detenemos la función aquí hasta que pongan el peso
         }

         const index = carrito.findIndex(item => item.codigo === codigoReal);

         const cantidadActualEnCarrito = index !== -1 ? carrito[index].cantidad : 0;
         if (prod.existencia !== undefined && prod.existencia !== 'N/A') {
            if ((cantidadActualEnCarrito + 1) > prod.existencia) {
               showToast(`Inventario insuficiente, hay: ${prod.existencia} disponibles.`, 'error');
               setCodigoBusqueda('');
               return;
            }
         }

         if (index !== -1) {
            const nuevo = [...carrito];
            nuevo[index].cantidad += 1;
            nuevo[index].importe = nuevo[index].cantidad * prod.precio;
            // Asegurar que actualiza el precio mayoreo en el carrito si se editó después
            nuevo[index].precio_mayoreo = prod.precio_mayoreo || 0; 
            setCarrito(nuevo);
            setSelectedItemIndex(index);
         } else {
            const nuevoCarrito = [...carrito, { 
               codigo: codigoReal, 
               ...prod, 
               cantidad: 1, 
               importe: prod.precio,
               precio_mayoreo: prod.precio_mayoreo || 0 // 👈 Copiamos el mayoreo
            }];
            setCarrito(nuevoCarrito);
            setSelectedItemIndex(nuevoCarrito.length - 1);
         }
         setCodigoBusqueda('');
      } catch (error) {
         showToast(`El producto con código '${codigoBusqueda}' no existe.`, 'error');
         setCodigoBusqueda('');
      }
   };

   const agregarProductoVarios = async (codigo, cantidad) => {
      if (!codigo.trim() || cantidad <= 0) return;
      try {
         const prod = await db.get(codigo);
         const index = carrito.findIndex(item => item.codigo === codigo);
         const qty = parseFloat(cantidad);

         const cantidadActual = index !== -1 ? carrito[index].cantidad : 0;
         if (prod.existencia !== undefined && prod.existencia !== 'N/A') {
            if ((cantidadActual + qty) > prod.existencia) {
               showToast(`Inventario insuficiente, hay: ${prod.existencia} disponibles.`, 'error');
               return;
            }
         }

         if (index !== -1) {
            const nuevo = [...carrito];
            nuevo[index].cantidad += qty;
            nuevo[index].importe = nuevo[index].cantidad * prod.precio;
            // Asegurar que actualiza el precio mayoreo en el carrito si se editó después
            nuevo[index].precio_mayoreo = prod.precio_mayoreo || 0; 
            setCarrito(nuevo);
            setSelectedItemIndex(index);
         } else {
            const nuevoCarrito = [...carrito, { 
               codigo: codigo, 
               ...prod, 
               cantidad: qty, 
               importe: prod.precio * qty,
               precio_mayoreo: prod.precio_mayoreo || 0 // 👈 Copiamos el mayoreo
            }];
            setCarrito(nuevoCarrito);
            setSelectedItemIndex(nuevoCarrito.length - 1);
         }
      } catch (error) { showToast(`El producto '${codigo}' no existe.`, 'error'); }
   };

   const agregarProductoComun = (descripcion, cantidad, precio) => {
      const qty = parseFloat(cantidad) || 1;
      const prc = parseFloat(precio) || 0;
      if (prc <= 0) {
         showToast("El precio debe ser mayor a $0.00", 'error');
         return;
      }
      const nuevoCarrito = [...carrito, { codigo: 'COMUN', descripcion: descripcion || 'Producto común', precio: prc, cantidad: qty, importe: prc * qty, existencia: 'N/A' }];
      setCarrito(nuevoCarrito);
      setSelectedItemIndex(nuevoCarrito.length - 1);
   };

   const aplicarDescuento = (index, nuevoPrecio) => {
      const precioNum = parseFloat(nuevoPrecio);
      if (isNaN(precioNum) || precioNum < 0) {
         showToast("El precio no es válido.", "error"); return;
      }
      const newCart = [...carrito];
      newCart[index].precio = precioNum;
      newCart[index].importe = newCart[index].cantidad * precioNum;
      setCarrito(newCart);
      showToast("¡Precio actualizado!", "success");
   };

   const totalVenta = carrito.reduce((acc, item) => acc + item.importe, 0);

   const procesarVenta = async (metodoPago = 'Efectivo', referenciaTransfer = '') => {
      if (carrito.length === 0) return;
      try {
         let folioActual = 1;
         try {
            const contadorDoc = await db.get('contador_folios');
            folioActual = contadorDoc.ultimo_folio + 1;
            await db.put({ ...contadorDoc, ultimo_folio: folioActual });
         } catch (err) {
            if (err.status === 404) {
               await db.put({ _id: 'contador_folios', ultimo_folio: 1 });
            }
         }

         const ticket = {
            _id: `ticket_${new Date().getTime()}`,
            tipo_documento: 'ticket_venta',
            folio: folioActual,
            fecha: new Date(new Date().getTime() - (new Date().getTimezoneOffset() * 60000)).toISOString().slice(0, -1),
            total: totalVenta,
            articulos: carrito,
            cajero: usuarioActual ? usuarioActual.nombre : 'Administrador',
            notas: notasActuales,
            cancelado: false,
            metodo_pago: metodoPago,
            referencia: referenciaTransfer
         };
         await db.put(ticket);

         for (let item of carrito) {
            if (item.codigo !== 'COMUN') {
               try {
                  const productoBD = await db.get(item.codigo);
                  const habiaAntes = productoBD.existencia || 0;
                  productoBD.existencia = habiaAntes - item.cantidad;
                  await db.put(productoBD);

                  await registrarMovimientoInventario(
                     { ...productoBD, existencia: habiaAntes },
                     'SALIDA',
                     item.cantidad,
                     usuarioActual ? usuarioActual.nombre : 'Admin'
                  );
               } catch (err) { }
            }
         }

         cargarHistorialVentas();

         if (ticketsPendientes.length > 1) {
            const restantes = ticketsPendientes.filter(t => t.id !== ticketActivoId);
            setTicketsPendientes(restantes);
            setTicketActivoId(restantes[0].id);
         } else {
            setCarrito([]);
            setNotasActuales('');
         }

         setSelectedItemIndex(null);
         setActiveModal(null);
         setShowNotas(false);
         showToast(`¡Venta cobrada con éxito! Folio: ${folioActual} - Total: $${totalVenta.toFixed(2)}`, 'success');

         setTimeout(() => { if (inputRef.current) inputRef.current.focus(); }, 100);
      } catch (error) { showToast("Error de conexión al cobrar.", 'error'); }
   };
   const cancelarVentaHistorial = async (ticket) => {
      if (!ticket) return;
      try {
         const updatedTicket = { ...ticket, cancelado: true };
         await db.put(updatedTicket);

         for (let item of ticket.articulos) {
            if (item.codigo !== 'COMUN') {
               try {
                  const productoBD = await db.get(item.codigo);
                  const habiaAntes = productoBD.existencia || 0;
                  productoBD.existencia = habiaAntes + item.cantidad;
                  await db.put(productoBD);

                  await registrarMovimientoInventario({ ...productoBD, existencia: habiaAntes }, 'CANCELACIONES', item.cantidad);
               } catch (err) { }
            }
         }

         showToast("Venta cancelada. Inventario restaurado con éxito.", 'success');
         cargarHistorialVentas();
      } catch (e) {
         showToast("Hubo un error al cancelar el ticket.", 'error');
      }
   };

   const devolverArticuloVenta = async (ticket, indexArticulo, cantADevolver) => {
      try {
         const art = ticket.articulos[indexArticulo];

         const nuevoImporteArticulo = (art.cantidad - cantADevolver) * art.precio;
         const diferenciaImporte = cantADevolver * art.precio;

         const nuevosArticulos = [...ticket.articulos];
         nuevosArticulos[indexArticulo].cantidad -= cantADevolver;
         nuevosArticulos[indexArticulo].importe = nuevoImporteArticulo;

         const nuevoTotal = ticket.total - diferenciaImporte;

         const updatedTicket = {
            ...ticket,
            articulos: nuevosArticulos,
            total: nuevoTotal
         };
         await db.put(updatedTicket);

         if (art.codigo !== 'COMUN') {
            try {
               const productoBD = await db.get(art.codigo);
               const habiaAntes = productoBD.existencia || 0;
               productoBD.existencia = habiaAntes + cantADevolver;
               await db.put(productoBD);

               await registrarMovimientoInventario({ ...productoBD, existencia: habiaAntes }, 'DEVOLUCIONES', cantADevolver);
            } catch (err) { }
         }

         showToast(`Se devolvieron ${cantADevolver} piezas. Total del ticket actualizado.`, 'success');
         cargarHistorialVentas();
      } catch (e) {
         showToast("Error al guardar la devolución en la base de datos.", 'error');
      }
   };

   const realizarBusqueda = async (filtro) => {
      if (!filtro.trim()) { setResultadosBusqueda([]); return; }
      try {
         const result = await db.allDocs({ include_docs: true });
         const productos = result.rows.map(r => r.doc).filter(d => d.tipo === 'producto' &&
            (d._id.toLowerCase().includes(filtro.toLowerCase()) || (d.descripcion && d.descripcion.toLowerCase().includes(filtro.toLowerCase())))
         );
         setResultadosBusqueda(productos);
      } catch (error) { }
   };

   const irAModificarDesdeBusqueda = (prod) => {
      setVista('productos'); setSubVistaProductos('modificar'); setBusquedaMod(prod._id);
      setProdAModificar({ ...prod, costo: prod.costo || 0, precio: prod.precio || 0, existencia: prod.existencia || 0 });
      setActiveModal(null);
   };

   const irAEliminarDesdeBusqueda = (prod) => {
      setVista('productos'); setSubVistaProductos('eliminar'); setBusquedaEliminar(prod._id);
      setProdAEliminar(prod); setActiveModal(null);
   };

   const cargarMovimientosCaja = async () => {
      try {
         const result = await db.allDocs({ include_docs: true });
         const docs = result.rows.map(r => r.doc);
         setHistorialEntradas(docs.filter(d => d.tipo_documento === 'entrada_efectivo' && d.fecha.startsWith(fechaConsulta)).sort((a, b) => new Date(b.fecha) - new Date(a.fecha)));
         setHistorialSalidas(docs.filter(d => d.tipo_documento === 'salida_efectivo' && d.fecha.startsWith(fechaConsulta)).sort((a, b) => new Date(b.fecha) - new Date(a.fecha)));
      } catch (e) { }
   };

   const registrarEntrada = async (cantidad, motivo) => {
      const qty = parseFloat(cantidad);
      if (!qty || qty <= 0) return;
      try {
         await db.put({ 
            _id: `entrada_${new Date().getTime()}`, 
            tipo_documento: 'entrada_efectivo', 
            fecha: new Date(new Date().getTime() - (new Date().getTimezoneOffset() * 60000)).toISOString().slice(0, -1), 
            cantidad: qty, 
            motivo: motivo || 'Fondo de caja / Sin especificar', 
            cajero: usuarioActual ? usuarioActual.nombre : 'Admin' 
         });
         showToast(`Entrada de $${qty.toFixed(2)} registrada.`, 'success');
         cargarMovimientosCaja();
      } catch (err) { }
   };

   const registrarSalida = async (cantidad, motivo) => {
      const qty = parseFloat(cantidad);
      if (!qty || qty <= 0) return;
      try {
         await db.put({ 
            _id: `salida_${new Date().getTime()}`, 
            tipo_documento: 'salida_efectivo', 
            fecha: new Date(new Date().getTime() - (new Date().getTimezoneOffset() * 60000)).toISOString().slice(0, -1), 
            cantidad: qty, 
            motivo: motivo || 'Sin especificar', 
            cajero: usuarioActual ? usuarioActual.nombre : 'Admin' 
         });
         showToast(`Salida de $${qty.toFixed(2)} registrada.`, 'success');
         cargarMovimientosCaja();
      } catch (err) { }
   };

   const eliminarMovimientoCaja = async (id) => {
      try {
         const doc = await db.get(id);
         await db.remove(doc);
         cargarMovimientosCaja();
         showToast("Movimiento eliminado con éxito", 'success');
      } catch (err) { }
   };

   const guardarProducto = async () => {
      const codigoFinal = nuevoCodigo.trim().toUpperCase();

      if (!codigoFinal || !nuevaDesc || !nuevoPrecio) {
         showToast("Llena Código, Descripción y Precio.", 'error');
         return;
      }
      try {
         await db.put({
            _id: codigoFinal,
            descripcion: nuevaDesc,
            precio: parseFloat(nuevoPrecio),
            costo: parseFloat(nuevoCosto) || 0,
            existencia: parseInt(nuevaExistencia) || 0,
            tipo: 'producto',
            // 👇 SE AGREGAN A LA BASE DE DATOS 👇
            a_granel: aGranel,
            precio_mayoreo: parseFloat(nuevoPrecioMayoreo) || 0
         });
         showToast("¡Producto guardado con éxito!", 'success');
         setNuevoCodigo(''); setNuevaDesc(''); setNuevoPrecio(''); setNuevaExistencia(''); setNuevoCosto('');
         setAGranel(false); setNuevoPrecioMayoreo('');
      } catch (error) {
         if (error.status === 409) {
            showToast(`¡Cuidado! El código "${codigoFinal}" YA EXISTE en el catálogo.`, 'error');
         } else {
            showToast("Error inesperado al guardar el producto.", 'error');
         }
      }
   };

   const buscarParaSurtir = async (e) => {
      if (e) e.preventDefault(); if (!busquedaInv.trim()) return;
      try { setProdEncontrado(await db.get(busquedaInv)); } catch (err) { showToast("El código no existe.", 'error'); setProdEncontrado(null); }
   };

   const aplicarSurtido = async (e) => {
      if (e) e.preventDefault(); if (!prodEncontrado || !cantidadASurtir) return;
      try {
         const cantAgregada = parseInt(cantidadASurtir);
         const habiaAntes = prodEncontrado.existencia || 0;
         const nuevaCantidadTotal = habiaAntes + cantAgregada;

         await db.put({ ...prodEncontrado, existencia: nuevaCantidadTotal });
         await registrarMovimientoInventario({ ...prodEncontrado, existencia: habiaAntes }, 'ENTRADAS', cantAgregada);

         showToast(`✅ Se agregaron ${cantAgregada} piezas. Total en inventario: ${nuevaCantidadTotal}`, 'success');
         setProdEncontrado(null); setBusquedaInv(''); setCantidadASurtir('');
      } catch (err) { showToast("Error al actualizar inventario", "error"); }
   };

   const buscarParaModificar = async (e) => {
      if (e) e.preventDefault(); if (!busquedaMod.trim()) return;
      try {
         const doc = await db.get(busquedaMod);
         setProdAModificar({ ...doc, costo: doc.costo || 0, precio: doc.precio || 0, existencia: doc.existencia || 0 });
      } catch (err) { showToast("El código no existe.", 'error'); setProdAModificar(null); }
   };

   const guardarModificacion = async (e) => {
      if (e) e.preventDefault();
      try { await db.put({ ...prodAModificar, descripcion: prodAModificar.descripcion || '' }); showToast("¡Producto actualizado!", 'success'); setProdAModificar(null); setBusquedaMod(''); }
      catch (err) { }
   };

   const buscarParaEliminar = async (e) => {
      if (e) e.preventDefault(); if (!busquedaEliminar.trim()) return;
      try { setProdAEliminar(await db.get(busquedaEliminar)); } catch (err) { showToast("Código no existe.", 'error'); setProdAEliminar(null); }
   };

   const eliminarProductoF3 = async (confirmado = false) => {
      if (!prodAEliminar) return;
      if (confirmado !== true) {
         setActiveModal('confirmar_eliminar_prod');
         return;
      }
      try {
         await db.remove(prodAEliminar);
         showToast("¡Eliminado!", 'success');
         setProdAEliminar(null);
         setBusquedaEliminar('');
         setActiveModal(null);
      } catch (err) { }
   };

   const cargarHistorialVentas = async () => {
      try {
         const result = await db.allDocs({ include_docs: true });
         setHistorialVentas(result.rows.map(r => r.doc).filter(d => d.tipo_documento === 'ticket_venta').sort((a, b) => new Date(b.fecha) - new Date(a.fecha)));
      } catch (error) { }
   };

   const confirmarBorrar = () => {
      if (selectedItemIndex !== null) {
         const newCart = [...carrito]; newCart.splice(selectedItemIndex, 1); setCarrito(newCart); setSelectedItemIndex(null);
      }
      setActiveModal(null); if (inputRef.current) inputRef.current.focus();
   };

   const handleAceptar = (e) => {
      if (e) e.preventDefault();
      if (vista === 'login') setVista('caja');
      else if (vista === 'caja') setVista('principal');
      else if (activeModal === 'borrar') confirmarBorrar();
      else if (activeModal === 'cobrar') procesarVenta();
      else { setActiveModal(null); if (inputRef.current) inputRef.current.focus(); }
   };

   // ==========================================
   // 3. EFECTOS SECUNDARIOS
   // ==========================================
   useEffect(() => {
      const handleKeyDown = (e) => {
         if (e.key.startsWith('F') && e.key.length <= 3) {
            e.preventDefault();
         }

         if (activeModal) {
            if (e.key === 'Escape') {
               if (showNotas) setShowNotas(false);
               else { setActiveModal(null); if (inputRef.current) inputRef.current.focus(); }
            }

            const teclasNavegacion = ['F1', 'F3', 'F4'];
            const permitidosCobrar = activeModal === 'cobrar' && (e.key === 'F1' || e.key === 'F4');

            if (teclasNavegacion.includes(e.key) && !permitidosCobrar) {
               showToast("⚠️ Cierra la ventana actual antes de salir.", "error");
            }
            return;
         }

         if (e.key.startsWith('F') && e.key.length <= 3) {
            const p = usuarioActual?.permisos || {};
            // 👇 AGREGA "seleccionar_sucursal" A LA LISTA DE BLOQUEADOS 👇
            if (vista !== 'login' && vista !== 'caja' && vista !== 'seleccionar_sucursal') {
               if (e.key === 'F1') setVista('principal');
               if (e.key === 'F3') {
                  if (p.p_crear || p.p_modificar || p.p_eliminar) {
                     setVista('productos');
                     if (p.p_crear) setSubVistaProductos('nuevo');
                     else if (p.p_modificar) setSubVistaProductos('modificar');
                     else if (p.p_eliminar) setSubVistaProductos('eliminar');
                  } else setActiveModal('auth_productos');
               }
               if (e.key === 'F4') {
                  if (p.i_agregar || p.i_ajustar || p.i_bajos || p.i_reporte_inv || p.i_reporte_mov) {
                     setVista('inventario');
                     if (p.i_agregar) setSubVistaInventario('agregar');
                     else if (p.i_ajustar) setSubVistaInventario('ajustes');
                     else if (p.i_bajos) setSubVistaInventario('bajos');
                     else if (p.i_reporte_inv) setSubVistaInventario('reporte');
                     else if (p.i_reporte_mov) setSubVistaInventario('movimientos');
                  } else setActiveModal('auth_inventario');
               }
            }
            if (vista === 'principal') {
               if (e.key === 'F5') setActiveModal('cambio_ticket');
               if (e.key === 'F6') setActiveModal('nombre_nuevo_ticket');
               if (e.key === 'F7') { if (p.v_entradas) setActiveModal('entradas'); else setActiveModal('auth_ventas_entradas'); }
               if (e.key === 'F8') { if (p.v_salidas) setActiveModal('salidas'); else setActiveModal('auth_ventas_salidas'); }
               if (e.key === 'F9') setActiveModal('verificador'); 
               if (e.key === 'F10') setActiveModal('buscar');
               if (e.key === 'F11') {
                  // F11 ahora se maneja internamente en VentasF1.jsx (Precio Mayoreo)
                  e.preventDefault();
               }
               if (e.key === 'F12') { if (p.v_cobrar) setActiveModal('cobrar'); else setActiveModal('auth_ventas_cobrar'); }
            }
         }

         if (vista === 'principal') {
            const p = usuarioActual?.permisos || {};
            if (e.key === 'Delete') {
               if (selectedItemIndex !== null) {
                  if (p.v_borrar_item) setActiveModal('borrar'); else setActiveModal('auth_ventas_borrar_item');
               } else showToast("Seleccione un producto del listado.", "error");
            }

            if (e.key === '+' || e.key === 'Add') {
               if (selectedItemIndex !== null) {
                  e.preventDefault();
                  const prodEnCart = carrito[selectedItemIndex];
                  if (prodEnCart.existencia !== undefined && prodEnCart.existencia !== 'N/A' && (prodEnCart.cantidad + 1) > prodEnCart.existencia) {
                     showToast(`Inventario insuficiente, hay: ${prodEnCart.existencia} disponibles.`, 'error');
                     return;
                  }
                  const newCart = [...carrito]; newCart[selectedItemIndex].cantidad += 1; newCart[selectedItemIndex].importe = newCart[selectedItemIndex].cantidad * newCart[selectedItemIndex].precio; setCarrito(newCart);
               }
            }
            if (e.key === '-' || e.key === 'Subtract') {
               if (selectedItemIndex !== null) {
                  e.preventDefault();
                  const newCart = [...carrito];
                  if (newCart[selectedItemIndex].cantidad > 1) {
                     newCart[selectedItemIndex].cantidad -= 1;
                     newCart[selectedItemIndex].importe = newCart[selectedItemIndex].cantidad * newCart[selectedItemIndex].precio;
                     setCarrito(newCart);
                  } else {
                     if (p.v_borrar_item) {
                        newCart.splice(selectedItemIndex, 1); setCarrito(newCart); setSelectedItemIndex(null);
                     } else {
                        setActiveModal('auth_ventas_borrar_item');
                     }
                  }
               }
            }
         }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
   }, [vista, activeModal, showNotas, carrito, selectedItemIndex, usuarioActual]);

   useEffect(() => {
      if (vista === 'principal' && !activeModal) {
         const timer = setTimeout(() => {
            if (inputRef.current) inputRef.current.focus();
         }, 50);
         return () => clearTimeout(timer);
      }
   }, [vista, activeModal]);

   useEffect(() => {
      if (activeModal === 'confirmar_eliminar_prod') {
         setTimeout(() => {
            document.getElementById('btn-no-eliminar')?.focus();
         }, 50);
      }
   }, [activeModal]);

   useEffect(() => {
      if (activeModal === 'ventas_dia' || vista === 'corte') {
         setFechaConsulta(new Date(new Date().getTime() - (new Date().getTimezoneOffset() * 60000)).toISOString().split('T')[0]);
      }
   }, [activeModal, vista]);

   useEffect(() => {
      if (vista === 'corte' || activeModal === 'ventas_dia' || activeModal === 'entradas' || activeModal === 'salidas') {
         cargarHistorialVentas();
         cargarMovimientosCaja(); 
      }
   }, [fechaConsulta, vista, activeModal]);

   useEffect(() => { if (vista !== 'corte') setMostrarCorte(false); }, [vista]);

   useEffect(() => {
      if (vista !== 'productos' || subVistaProductos !== 'modificar') { setProdAModificar(null); setBusquedaMod(''); }
      if (vista !== 'productos' || subVistaProductos !== 'eliminar') { setProdAEliminar(null); setBusquedaEliminar(''); }

      if (vista !== 'productos' || subVistaProductos !== 'nuevo') {
         setNuevoCodigo(''); setNuevaDesc(''); setNuevoPrecio(''); setNuevoCosto(''); setNuevaExistencia('');
         setAGranel(false); setNuevoPrecioMayoreo('');
      }

      if (vista !== 'inventario' || (subVistaInventario !== 'agregar' && subVistaInventario !== 'ajustes')) {
         setBusquedaInv('');
         setProdEncontrado(null);
         setCantidadASurtir('');
      }
   }, [vista, subVistaProductos, subVistaInventario]);

   useEffect(() => {
      if (vistaAutorizadaRef.current === null) return;
      const esModalVentasCerrandose = vistaAutorizadaRef.current === 'ventas' && !activeModal && vista === 'principal';
      const esVistaCorrecta = vistaAutorizadaRef.current === vista || (vistaAutorizadaRef.current === 'ventas' && vista === 'principal');

      if (esVistaCorrecta && (!activeModal || !activeModal.startsWith('auth_')) && !esModalVentasCerrandose) {
         return;
      }

      vistaAutorizadaRef.current = null;
      if (cajeroOriginalRef.current) {
         setUsuarioActual(cajeroOriginalRef.current);
         cajeroOriginalRef.current = null;

         if (vista !== 'principal' && vista !== 'caja' && vista !== 'login') {
            setVista('principal');
            showToast("Autorización finalizada. Volviendo a Ventas por seguridad.", "error");
         }
      }
   }, [vista, activeModal]);

   // ==========================================
   // 4. CÁLCULOS SECUNDARIOS 
   // ==========================================
   const ventasFiltradas = historialVentas.filter(ticket => ticket.fecha.startsWith(fechaConsulta));
   const ventasValidas = ventasFiltradas.filter(ticket => !ticket.cancelado);

   const totalVentasTotalesDia = ventasValidas.reduce((acc, t) => acc + t.total, 0);
   const totalGananciaDia = ventasValidas.reduce((acc, ticket) => {
      const gananciaTicket = ticket.articulos.reduce((suma, art) => {
         const costoArt = art.costo || 0;
         return suma + ((art.precio - costoArt) * art.cantidad);
      }, 0);
      return acc + gananciaTicket;
   }, 0);

   const totalDineroCorte = mostrarCorte ? totalVentasTotalesDia : 0;
   const totalGanancia = mostrarCorte ? totalGananciaDia : 0;

   const aperturasUser = historialEntradas
      .filter(e => e.fecha?.startsWith(fechaConsulta) && e.cajero === usuarioActual?.nombre && (e.motivo === 'APERTURA DE CAJA' || e.motivo === 'FONDO INICIAL'))
      .sort((a, b) => new Date(a.fecha) - new Date(b.fecha));

   const fechaUltimaApertura = aperturasUser.length > 0
      ? aperturasUser[aperturasUser.length - 1].fecha
      : (fechaConsulta + "T00:00:00");

   const ventasEfTurno = historialVentas
      .filter(v => !v.cancelado && v.fecha >= fechaUltimaApertura && v.cajero === usuarioActual?.nombre && v.metodo_pago !== 'Transferencia')
      .reduce((acc, v) => acc + (parseFloat(v.total) || 0), 0);

   const entradasTurno = historialEntradas
      .filter(e => e.fecha >= fechaUltimaApertura && e.cajero === usuarioActual?.nombre && e.motivo !== 'APERTURA DE CAJA' && e.motivo !== 'FONDO INICIAL')
      .reduce((acc, e) => acc + (parseFloat(e.cantidad) || 0), 0);

   const salidasTurno = historialSalidas
      .filter(s => s.fecha >= fechaUltimaApertura && s.cajero === usuarioActual?.nombre)
      .reduce((acc, s) => acc + (parseFloat(s.cantidad) || 0), 0);

   const efectivoEsperado = (parseFloat(fondoInicial) || 0) + ventasEfTurno + entradasTurno - salidasTurno;

   const ejecutarCierreForzadoAdmin = async (e) => {
      if (e) e.preventDefault();
      const fondo = parseFloat(fondoAdmin) || 0;
      const entregado = parseFloat(efectivoAdmin) || 0;
      const total = fondo + entregado;

      try {
         await db.put({
            _id: `cierre_${new Date().getTime()}_${Math.random().toString(36).substr(2, 5)}`,
            tipo_documento: 'cierre_turno',
            fecha: new Date(new Date().getTime() - (new Date().getTimezoneOffset() * 60000)).toISOString().slice(0, -1),
            cantidad_declarada: total,
             fondo_dejado: fondo,
             efectivo_entregado: entregado,
             notas_cierre: `[Cierre Forzado por ${datosCierreForzado.admin.nombre}]`,
             cajero: datosCierreForzado.cajeroAnterior.nombre,
         });
      } catch (e) {
         console.error("Error guardando cierre forzado", e);
      }

      localStorage.removeItem('sesion_pdv');
      setUsuarioActual(null);
      setFondoInicial(0);
      setDatosCierreForzado(null);
      setFondoAdmin('');
      setEfectivoAdmin('');
      setVista('login');
      setActiveModal(null);

      const nuevoIdTicket = Date.now();
      setTicketsPendientes([{ id: nuevoIdTicket, name: 'Ticket 1', carrito: [], notas: '' }]);
      setTicketActivoId(nuevoIdTicket);
      setSelectedItemIndex(null);

      showToast(`✅ Turno forzado cerrado exitosamente.`, "success");
   };

   // ==========================================
   // 5. RENDERIZADO
   // ==========================================

   // 👇 VISTA INICIAL: SELECCIÓN DE SUCURSAL 👇
   if (vista === 'seleccionar_sucursal') {
      return (
         <div className="h-screen w-full flex items-center justify-center font-sans text-sm select-none bg-[#faf9f8]" style={{ backgroundImage: "url('https://images.unsplash.com/photo-1506744626753-aba71415b428?ixlib=rb-1.2.1&auto=format&fit=crop&w=1920&q=80')", backgroundSize: 'cover', backgroundPosition: 'center' }}>
            <div className="absolute inset-0 bg-black/40 backdrop-blur-[3px] z-0"></div>
            
            <div className="bg-white p-8 rounded-md shadow-2xl border border-gray-200 w-[500px] text-center relative z-10 animate-in fade-in zoom-in-95 duration-150">
               <div className="text-6xl mb-4 text-[#0f6cbd] drop-shadow-sm">🏪</div>
               <h1 className="text-2xl font-bold text-gray-900 mb-2">Configuración del Equipo</h1>
               <p className="text-gray-600 mb-8 text-[13px] leading-relaxed">
                  Este equipo no tiene una sucursal asignada. Por favor, selecciona a qué sucursal pertenece para sincronizar la base de datos correcta.
               </p>
               
               <div className="flex flex-col gap-4">
                  <button 
                     onClick={() => cambiarSucursalDB('ajacuba')}
                     className="w-full py-4 bg-white border border-gray-300 rounded-md hover:border-[#0f6cbd] hover:bg-[#f0f6ff] hover:shadow-md transition-all text-left px-6 flex items-center gap-4 group outline-none focus:ring-2 focus:ring-[#0f6cbd]"
                  >
                     <span className="text-4xl grayscale group-hover:grayscale-0 transition-all opacity-80 group-hover:opacity-100">📍</span>
                     <div>
                        <div className="font-bold text-[16px] text-gray-900 group-hover:text-[#0f6cbd]">Sucursal Ajacuba</div>
                        <div className="text-[12px] text-gray-500 font-medium">Sincroniza con inventario_ajacuba</div>
                     </div>
                  </button>
                  
                  <button 
                     onClick={() => cambiarSucursalDB('tetepango')}
                     className="w-full py-4 bg-white border border-gray-300 rounded-md hover:border-[#0f6cbd] hover:bg-[#f0f6ff] hover:shadow-md transition-all text-left px-6 flex items-center gap-4 group outline-none focus:ring-2 focus:ring-[#0f6cbd]"
                  >
                     <span className="text-4xl grayscale group-hover:grayscale-0 transition-all opacity-80 group-hover:opacity-100">📍</span>
                     <div>
                        <div className="font-bold text-[16px] text-gray-900 group-hover:text-[#0f6cbd]">Sucursal Tetepango</div>
                        <div className="text-[12px] text-gray-500 font-medium">Sincroniza con inventario_tetepango</div>
                     </div>
                  </button>
               </div>
            </div>
         </div>
      );
   }

   if (vista === 'login') return <Login onLoginSuccess={handleLoginSuccess} showToast={showToast} />;
   if (vista === 'caja') return <Caja onAbrirTurno={abrirTurno} setVista={setVista} />;

 // 👇 VISTA CARCELARIA (Cierre Forzado Detallado) FLUENT 👇
   if (vista === 'cierre_forzado' && datosCierreForzado) {
      const prevName = datosCierreForzado.cajeroAnterior.nombre;
      const aps = historialEntradas.filter(e => e.cajero === prevName && (e.motivo === 'APERTURA DE CAJA' || e.motivo === 'FONDO INICIAL')).sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
      const lastAp = aps.length > 0 ? aps[aps.length - 1] : null;
      const fApertura = lastAp ? lastAp.fecha : (fechaConsulta + "T00:00:00");
      const fdoPrev = lastAp ? parseFloat(lastAp.cantidad) || 0 : 0;
      const vtsPrev = historialVentas.filter(v => !v.cancelado && v.fecha >= fApertura && v.cajero === prevName && v.metodo_pago !== 'Transferencia').reduce((acc, v) => acc + (parseFloat(v.total) || 0), 0);
      const entPrev = historialEntradas.filter(e => e.fecha >= fApertura && e.cajero === prevName && e.motivo !== 'APERTURA DE CAJA' && e.motivo !== 'FONDO INICIAL').reduce((acc, e) => acc + (parseFloat(e.cantidad) || 0), 0);
      const salPrev = historialSalidas.filter(s => s.fecha >= fApertura && s.cajero === prevName).reduce((acc, s) => acc + (parseFloat(s.cantidad) || 0), 0);
      const espForzado = fdoPrev + vtsPrev + entPrev - salPrev;

      const fondoNum = parseFloat(fondoAdmin) || 0;
      const entregadoNum = parseFloat(efectivoAdmin) || 0;
      const totalAdmin = fondoNum + entregadoNum;
      const difForzada = totalAdmin - espForzado;

      return (
         <div className="h-screen w-full flex items-center justify-center font-sans text-sm select-none overflow-hidden bg-black/20 backdrop-blur-[2px] transition-all duration-300">
            <form onSubmit={ejecutarCierreForzadoAdmin} className="bg-white rounded-md shadow-xl border border-gray-200 w-[460px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
               
               {/* Header (Clon de ModalSalir) */}
               <div className="px-6 py-4 flex justify-between items-center border-b border-gray-100 bg-white">
                 <h2 className="text-[17px] font-semibold text-slate-800 flex items-center gap-2">
                   <span className="text-[#a4262c] text-xl">⚠️</span> Cierre Forzado de Turno
                 </h2>
                 <button type="button" onClick={() => { setVista('login'); setDatosCierreForzado(null); }} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none">
                   <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                 </button>
               </div>

               {/* Banner Alerta */}
               <div className="px-6 py-3 bg-[#fde7e9] text-[#a4262c] text-[13px] border-b border-[#fad2d5] leading-relaxed font-medium">
                  El usuario <span className="font-bold">{datosCierreForzado.cajeroAnterior.nombre}</span> dejó un turno abierto. Realiza el arqueo contabilizando su cajón.
               </div>

               <div className="flex flex-col bg-white">
                  
                  {/* Efectivo Esperado */}
                  <div className="flex justify-between items-center px-6 py-3 bg-[#f8f9fa] border-b border-gray-200">
                    <span className="text-[13px] text-gray-700 font-semibold">Efectivo esperado en sistema</span>
                    <span className="font-semibold text-base text-slate-800">${espForzado.toFixed(2)}</span>
                  </div>

                  {/* Inputs */}
                  <div className="px-6 py-5 space-y-5">
                     <div className="flex justify-between items-center">
                        <div className="flex flex-col">
                           <span className="text-[14px] font-semibold text-slate-800">Fondo inicial siguiente turno</span>
                           <span className="text-[12px] text-gray-500">Dinero que se queda en el cajón</span>
                        </div>
                        <div className="relative">
                           <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500 font-semibold text-[13px]">$</span>
                           <input 
                              type="number" step="0.50" min="0" placeholder="0.00"
                              value={fondoAdmin} 
                              onChange={e => setFondoAdmin(e.target.value)} 
                              className="w-32 pl-6 pr-2 py-1.5 border border-gray-300 border-b-gray-500 rounded-sm outline-none text-right font-semibold text-slate-800 focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none bg-white shadow-sm"
                              autoFocus required 
                           />
                        </div>
                     </div>

                     <div className="flex justify-between items-center">
                        <div className="flex flex-col">
                           <span className="text-[14px] font-semibold text-slate-800">Efectivo a entregar (Retiro)</span>
                           <span className="text-[12px] text-gray-500">Ventas a resguardar fuera de caja</span>
                        </div>
                        <div className="relative">
                           <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500 font-semibold text-[13px]">$</span>
                           <input 
                              type="number" step="0.50" min="0" placeholder="0.00"
                              value={efectivoAdmin} 
                              onChange={e => setEfectivoAdmin(e.target.value)} 
                              className="w-32 pl-6 pr-2 py-1.5 border border-gray-300 border-b-gray-500 rounded-sm outline-none text-right font-semibold text-slate-800 focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 transition-none bg-white shadow-sm"
                              required 
                           />
                        </div>
                     </div>
                  </div>

                  {/* Total Físico */}
                  <div className="mx-6 p-4 bg-white border border-gray-200 rounded-md shadow-sm flex justify-between items-center mb-4">
                    <span className="text-[13px] font-semibold text-gray-700">Total Físico Contado</span>
                    <span className="font-bold text-xl text-slate-800">${totalAdmin.toFixed(2)}</span>
                  </div>

                  {/* Diferencia */}
                  <div className={`mx-6 mb-5 px-4 py-3 rounded-sm flex justify-between items-center ${
                        difForzada === 0 ? 'bg-[#dff6dd] border-l-4 border-[#107c10] text-[#107c10]' : 
                        difForzada < 0 ? 'bg-[#fde7e9] border-l-4 border-[#a4262c] text-[#a4262c]' : 
                        'bg-[#fff4ce] border-l-4 border-[#975a16] text-[#975a16]'
                    }`}>
                    <div className="flex flex-col leading-tight">
                      <span className="text-[11px] font-semibold uppercase opacity-80">Diferencia de Arqueo</span>
                      <span className="font-semibold text-[13px] mt-1">
                         {difForzada === 0 ? '✓ Todo en orden' : difForzada < 0 ? '⚠️ Faltante detectado' : '⚠️ Sobrante detectado'}
                      </span>
                    </div>
                    <span className="font-bold text-lg">
                       {difForzada < 0 ? '-' : difForzada > 0 ? '+' : ''}${Math.abs(difForzada).toFixed(2)}
                    </span>
                  </div>

               </div>

               {/* Footer */}
               <div className="bg-[#f8f9fa] px-6 py-4 flex justify-end gap-3 border-t border-gray-200">
                  <button type="button" onClick={() => { setVista('login'); setDatosCierreForzado(null); }} className="px-6 py-2 bg-white border border-gray-300 text-[14px] text-gray-700 font-semibold rounded-md shadow-sm hover:bg-gray-50 transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
                     Regresar
                  </button>
                  <button type="submit" className="px-6 py-2 bg-[#0f6cbd] hover:bg-[#115ea3] text-[14px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd] flex items-center justify-center">
                     Forzar Cierre
                  </button>
               </div>
            </form>
         </div>
      );
   }

   return (
      <div className="h-screen w-full bg-[#faf9f8] flex flex-col font-sans text-sm select-none overflow-hidden relative">
         <Header usuarioActual={usuarioActual} setActiveModal={setActiveModal} />
         <TabBar
            activeTab={vista === 'principal' ? 'F1' : vista === 'productos' ? 'F3' : vista === 'inventario' ? 'F4' : vista === 'configuracion' ? 'Configuracion' : 'Corte'}
            usuarioActual={usuarioActual}
            setVista={(v, subVista = null) => {
               if (activeModal) {
                  showToast("⚠️ Cierra la ventana actual antes de salir.", "error");
                  return;
               }
               setVista(v);

               const p = usuarioActual?.permisos || {};

               if (v === 'productos') {
                  if (subVista) setSubVistaProductos(subVista);
                  else if (p.p_crear) setSubVistaProductos('nuevo');
                  else if (p.p_modificar) setSubVistaProductos('modificar');
                  else if (p.p_eliminar) setSubVistaProductos('eliminar');
               }
               if (v === 'inventario') {
                  if (subVista) setSubVistaInventario(subVista);
                  else if (p.i_agregar) setSubVistaInventario('agregar');
                  else if (p.i_ajustar) setSubVistaInventario('ajustes');
                  else if (p.i_bajos) setSubVistaInventario('bajos');
                  else if (p.i_reporte_inv) setSubVistaInventario('reporte');
                  else if (p.i_reporte_mov) setSubVistaInventario('movimientos');
               }
               if (v === 'configuracion') setSubVistaConfiguracion('menu');
            }}
            setActiveModal={setActiveModal}
         />

         <ModalSalir activeModal={activeModal} setActiveModal={setActiveModal} onBloquear={bloquearTerminal} onCerrarTurno={cerrarTurno} efectivoEsperado={efectivoEsperado} />

         {/* MODAL DE AUTORIZACIÓN FLUENT STYLE */}
         {activeModal && activeModal.startsWith('auth_') && (
            <div className="absolute inset-0 bg-black/20 z-[9999] flex items-center justify-center font-sans text-sm select-none transition-opacity duration-150">
               <form
                  onSubmit={async (e) => {
                     e.preventDefault();
                     const parts = activeModal.split('_');
                     const target = parts[1];
                     const subTarget = parts.slice(2).join('_');

                     const userStr = document.getElementById('auth_user').value.toLowerCase().trim();
                     const passStr = document.getElementById('auth_pass').value;

                     try {
                        const result = await db.allDocs({ include_docs: true });
                        const cajeros = result.rows.map(r => r.doc).filter(d => d.tipo === 'cajero');
                        const supervisor = cajeros.find(c => c.usuario === userStr);

                        if (supervisor && supervisor.clave === passStr) {
                           const p = supervisor.permisos || {};
                           let tienePermiso = false;

                           if (target === 'productos') {
                              if (subTarget === 'nuevo') tienePermiso = p.p_crear;
                              else if (subTarget === 'modificar') tienePermiso = p.p_modificar;
                              else if (subTarget === 'eliminar') tienePermiso = p.p_eliminar;
                              else tienePermiso = p.p_crear || p.p_modificar || p.p_eliminar;
                           } else if (target === 'inventario') {
                              if (subTarget === 'agregar') tienePermiso = p.i_agregar;
                              else if (subTarget === 'ajustes') tienePermiso = p.i_ajustar;
                              else if (subTarget === 'bajos') tienePermiso = p.i_bajos;
                              else if (subTarget === 'reporte_inv') tienePermiso = p.i_reporte_inv;
                              else if (subTarget === 'reporte_mov') tienePermiso = p.i_reporte_mov;
                              else tienePermiso = p.i_agregar || p.i_ajustar || p.i_bajos || p.i_reporte_inv || p.i_reporte_mov;
                           } else if (target === 'configuracion') tienePermiso = p.o_configuracion;
                           else if (target === 'corte') tienePermiso = p.o_corte;
                           else if (target === 'ventas') tienePermiso = !!p[`v_${subTarget}`];

                           if (tienePermiso || supervisor.usuario === 'admin') {

                              vistaAutorizadaRef.current = target;

                              if (usuarioActual) {
                                 if (!cajeroOriginalRef.current) {
                                    cajeroOriginalRef.current = { ...usuarioActual, permisos: { ...usuarioActual.permisos } };
                                 }

                                 const cajeroElevado = { ...usuarioActual };
                                 cajeroElevado.permisos = { ...cajeroElevado.permisos };

                                 const isAdmin = supervisor.usuario === 'admin';
                                 const supPerms = supervisor.permisos || {};

                                 if (target === 'productos') {
                                    cajeroElevado.permisos.p_crear = isAdmin ? true : !!supPerms.p_crear;
                                    cajeroElevado.permisos.p_modificar = isAdmin ? true : !!supPerms.p_modificar;
                                    cajeroElevado.permisos.p_eliminar = isAdmin ? true : !!supPerms.p_eliminar;
                                    if (subTarget) setSubVistaProductos(subTarget);
                                 } else if (target === 'inventario') {
                                    cajeroElevado.permisos.i_agregar = isAdmin ? true : !!supPerms.i_agregar;
                                    cajeroElevado.permisos.i_ajustar = isAdmin ? true : !!supPerms.i_ajustar;
                                    cajeroElevado.permisos.i_bajos = isAdmin ? true : !!supPerms.i_bajos;
                                    cajeroElevado.permisos.i_reporte_inv = isAdmin ? true : !!supPerms.i_reporte_inv;
                                    cajeroElevado.permisos.i_reporte_mov = isAdmin ? true : !!supPerms.i_reporte_mov;
                                    if (subTarget) setSubVistaInventario(subTarget);
                                 } else if (target === 'configuracion') {
                                    cajeroElevado.permisos.o_configuracion = isAdmin ? true : !!supPerms.o_configuracion;
                                 } else if (target === 'corte') {
                                    cajeroElevado.permisos.o_corte = isAdmin ? true : !!supPerms.o_corte;
                                 } else if (target === 'ventas') {
                                    cajeroElevado.permisos[`v_${subTarget}`] = isAdmin ? true : !!supPerms[`v_${subTarget}`];

                                    if (!cajeroElevado.permisos[`v_${subTarget}`]) {
                                       showToast("El supervisor no tiene este permiso habilitado.", "error");
                                       return;
                                    }
                                 }

                                 setUsuarioActual(cajeroElevado);
                              }

                              if (target === 'ventas') {
                                 const modalDestino = subTarget === 'borrar_item' ? 'borrar' : subTarget === 'descuentos' ? 'descuento' : subTarget;
                                 setActiveModal(modalDestino);
                              } else {
                                 setVista(target);
                                 setActiveModal(null);
                              }
                              showToast(`✅ Acceso autorizado por ${supervisor.nombre}.`, "success");
                           } else {
                              showToast("Este usuario no tiene permisos para esta área.", "error");
                           }
                        } else {
                           showToast("Usuario o contraseña incorrectos.", "error");
                        }
                     } catch (err) {
                        showToast("Error al verificar credenciales.", "error");
                     }
                  }}
                  className="bg-white border border-gray-200 shadow-xl rounded-md w-[380px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
               >
                  <div className="bg-white px-5 py-4 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100">
                     <span>Autorización Requerida</span>
                     <button type="button" onClick={() => setActiveModal(null)} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f6cbd]">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                     </button>
                  </div>
                  
                  <div className="p-6 flex flex-col bg-[#faf9f8]">
                     <div className="flex items-center gap-4 mb-5">
                        <span className="text-3xl text-[#975a16]">🔐</span>
                        <p className="text-[13px] text-gray-700 leading-tight">Función bloqueada. Ingrese credenciales de un supervisor o administrador para continuar.</p>
                     </div>

                     <div className="w-full mb-4">
                        <label className="font-semibold text-[13px] block mb-1.5 text-gray-800">Usuario Autorizado</label>
                        <input id="auth_user" type="text" className="w-full border border-gray-300 border-b-gray-500 rounded-sm h-[36px] px-3 text-[14px] outline-none focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 bg-white shadow-sm transition-none" autoFocus required />
                     </div>
                     <div className="w-full mb-2">
                        <label className="font-semibold text-[13px] block mb-1.5 text-gray-800">Contraseña</label>
                        <input id="auth_pass" type="password" className="w-full border border-gray-300 border-b-gray-500 rounded-sm h-[36px] px-3 text-[14px] outline-none focus:border-[#0f6cbd] focus:border-b-2 hover:border-gray-400 bg-white shadow-sm transition-none" required />
                     </div>
                  </div>
                  
                  <div className="bg-white px-5 py-4 border-t border-gray-200 flex justify-end gap-2">
                     <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 bg-white border border-gray-300 text-[13px] text-gray-800 font-semibold rounded-md shadow-sm hover:bg-gray-50 transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]">
                        Cancelar
                     </button>
                     <button type="submit" className="px-5 py-1.5 bg-[#0f6cbd] hover:bg-[#115ea3] text-[13px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd]">
                        Autorizar
                     </button>
                  </div>
               </form>
            </div>
         )}

         {/* TOASTS ESTILO FLUENT */}
         {toast && (
            <div className={`fixed bottom-16 left-1/2 transform -translate-x-1/2 px-6 py-3 rounded-md shadow-lg z-[9999] text-[14px] font-sans font-semibold flex items-center gap-3 min-w-[320px] transition-all duration-300 animate-in fade-in slide-in-from-bottom-5 border-l-4 ${toast.type === 'error' ? 'bg-[#fde7e9] text-[#a4262c] border-[#a4262c]' : 'bg-[#dff6dd] text-[#107c10] border-[#107c10]'}`}>
               <span className="text-lg">{toast.type === 'error' ? '⚠️' : '✅'}</span>
               {toast.message}
            </div>
         )}

         {/* MODAL: ELIMINAR PRODUCTO DESDE F3 */}
         {activeModal === 'confirmar_eliminar_prod' && (
            <div className="absolute inset-0 bg-black/20 z-[1002] flex items-center justify-center font-sans transition-opacity duration-150">
               <div className="bg-white border border-gray-200 shadow-lg rounded-md w-[380px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                  <div className="bg-white px-5 py-4 flex justify-between items-center text-[15px] font-semibold text-gray-900 border-b border-gray-100">
                     <span>Confirmar Eliminación</span>
                     <button onClick={() => setActiveModal(null)} className="text-gray-500 hover:bg-gray-100 p-1.5 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f6cbd]">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                     </button>
                  </div>
                  <div className="p-6 flex items-start gap-4 bg-[#faf9f8]">
                     <span className="text-3xl text-[#a4262c]">⚠️</span>
                     <p className="text-[13px] text-gray-800 leading-relaxed mt-1">¿Estás seguro de que deseas eliminar permanentemente el producto <b>{prodAEliminar?.descripcion}</b> del catálogo?</p>
                  </div>

                  <div className="bg-white px-5 py-4 border-t border-gray-200 flex justify-end gap-2">
                     <button
                        id="btn-no-eliminar"
                        onClick={() => setActiveModal(null)}
                        onKeyDown={(e) => {
                           if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                              e.preventDefault();
                              document.getElementById('btn-si-eliminar')?.focus();
                           }
                        }}
                        className="px-4 py-1.5 bg-white border border-gray-300 text-[13px] text-gray-800 font-semibold rounded-md shadow-sm hover:bg-gray-50 transition-none outline-none focus:outline-2 focus:outline-[#0f6cbd]"
                        autoFocus
                     >
                        Cancelar
                     </button>
                     <button
                        id="btn-si-eliminar"
                        onClick={() => eliminarProductoF3(true)}
                        onKeyDown={(e) => {
                           if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                              e.preventDefault();
                              document.getElementById('btn-no-eliminar')?.focus();
                           }
                        }}
                        className="px-5 py-1.5 bg-[#a4262c] hover:bg-[#8e1f26] text-[13px] text-white font-semibold rounded-md shadow-sm transition-none outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#a4262c]"
                     >
                        Eliminar
                     </button>
                  </div>
               </div>
            </div>
         )}

         {vista === 'principal' && (
            <VentasF1
               usuarioActual={usuarioActual}
               activeModal={activeModal} setActiveModal={setActiveModal} handleAceptar={handleAceptar}
               showNotas={showNotas} setShowNotas={setShowNotas} codigoBusqueda={codigoBusqueda}
               setCodigoBusqueda={setCodigoBusqueda} agregarProducto={agregarProducto} inputRef={inputRef}
               carrito={carrito} selectedItemIndex={selectedItemIndex} setSelectedItemIndex={setSelectedItemIndex}
               totalVenta={totalVenta} procesarVenta={procesarVenta} fechaConsulta={fechaConsulta}
               setFechaConsulta={setFechaConsulta} historialVentas={historialVentas} aplicarDescuento={aplicarDescuento}
               agregarProductoVarios={agregarProductoVarios} agregarProductoComun={agregarProductoComun}
               registrarSalida={registrarSalida} resultadosBusqueda={resultadosBusqueda}
               prodPesaje={prodPesaje} setProdPesaje={setProdPesaje} // 👈 PASAMOS EL PRODUCTO A PESAR
               realizarBusqueda={realizarBusqueda} irAModificarDesdeBusqueda={irAModificarDesdeBusqueda}
               irAEliminarDesdeBusqueda={irAEliminarDesdeBusqueda}
               historialEntradas={historialEntradas} historialSalidas={historialSalidas}
               registrarEntrada={registrarEntrada} eliminarMovimientoCaja={eliminarMovimientoCaja}
               ticketsPendientes={ticketsPendientes}
               ticketActivoId={ticketActivoId}
               setTicketActivoId={setTicketActivoId}
               addTicket={addTicket}
               deleteTicket={deleteTicket}
               totalGananciaDia={totalGananciaDia}
               totalVentasTotalesDia={totalVentasTotalesDia}
               notasActuales={notasActuales}
               setNotasActuales={setNotasActuales}
               cancelarVentaHistorial={cancelarVentaHistorial}
               devolverArticuloVenta={devolverArticuloVenta}
               showToast={showToast}
            />
         )}

         {vista === 'productos' && (
            <ProductosF3
               usuarioActual={usuarioActual}
               showToast={showToast}
               setActiveModal={setActiveModal}
               setVista={setVista}
               subVistaProductos={subVistaProductos} setSubVistaProductos={setSubVistaProductos}
               nuevoCodigo={nuevoCodigo} setNuevoCodigo={setNuevoCodigo}
               nuevaDesc={nuevaDesc} setNuevaDesc={setNuevaDesc}
               nuevoPrecio={nuevoPrecio} setNuevoPrecio={setNuevoPrecio}
               nuevoCosto={nuevoCosto} setNuevoCosto={setNuevoCosto}
               nuevaExistencia={nuevaExistencia} setNuevaExistencia={setNuevaExistencia}
               aGranel={aGranel} setAGranel={setAGranel}
               nuevoPrecioMayoreo={nuevoPrecioMayoreo} setNuevoPrecioMayoreo={setNuevoPrecioMayoreo}
               guardarProducto={guardarProducto} busquedaMod={busquedaMod} setBusquedaMod={setBusquedaMod}
               prodAModificar={prodAModificar} setProdAModificar={setProdAModificar} buscarParaModificar={buscarParaModificar} guardarModificacion={guardarModificacion}
               busquedaEliminar={busquedaEliminar} setBusquedaEliminar={setBusquedaEliminar} prodAEliminar={prodAEliminar}
               setProdAEliminar={setProdAEliminar} buscarParaEliminar={buscarParaEliminar} eliminarProductoF3={eliminarProductoF3}
            />
         )}

         {vista === 'inventario' && (
            <InventarioF4
               usuarioActual={usuarioActual}
               setActiveModal={setActiveModal}
               setVista={setVista}
               subVistaInventario={subVistaInventario} setSubVistaInventario={setSubVistaInventario} busquedaInv={busquedaInv}
               setBusquedaInv={setBusquedaInv} prodEncontrado={prodEncontrado} cantidadASurtir={cantidadASurtir}
               setCantidadASurtir={setCantidadASurtir} buscarParaSurtir={buscarParaSurtir} aplicarSurtido={aplicarSurtido}
               showToast={showToast} limiteBajoInv={limiteBajoInv} setLimiteBajoInv={setLimiteBajoInv}
               registrarMovimientoInventario={registrarMovimientoInventario}
            />
         )}

         {vista === 'configuracion' && (
            <Configuracion
               subVistaConfiguracion={subVistaConfiguracion}
               setSubVistaConfiguracion={setSubVistaConfiguracion}
               showToast={showToast}
            />
         )}

         {vista === 'corte' && (
            <Corte
               fondoInicial={fondoInicial}
               fechaConsulta={fechaConsulta} 
               setFechaConsulta={setFechaConsulta}
               historialVentas={historialVentas}
               historialEntradas={historialEntradas}
               historialSalidas={historialSalidas}
            />
         )}

         {/* BOTÓN DE APAGADO DE EMERGENCIA */}
         {vista === 'login' && (
            <button
               onClick={cerrarSistema}
               className="absolute bottom-6 right-6 z-[9000] px-4 py-2 bg-red-600 text-white rounded-md font-bold shadow-lg hover:bg-red-700 flex items-center gap-2"
            >
               <span>🔌</span> Apagar Terminal
            </button>
         )}

         <Footer />
      </div>
   );
}