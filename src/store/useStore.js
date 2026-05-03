// src/store/useStore.js
import { create } from 'zustand';

export const useStore = create((set, get) => ({
  carrito: [],
  productos: {
    "7501": { nombre: "Pan Blanco Grande", precio: 45.00, existencia: 15 },
    "123":  { nombre: "Producto de Prueba", precio: 100.00, existencia: 5 },
    "bolillo": { nombre: "Bolillo", precio: 5.00, existencia: 50 }
  },
  
  agregarAlCarrito: (codigo) => {
    const { productos, carrito } = get();
    const prod = productos[codigo];
    
    if (!prod) return false; // Producto no encontrado
    
    const index = carrito.findIndex(item => item.codigo === codigo);
    if (index !== -1) {
      // Si ya existe, sumamos cantidad
      const nuevoCarrito = [...carrito];
      nuevoCarrito[index].cantidad += 1;
      nuevoCarrito[index].importe = nuevoCarrito[index].cantidad * nuevoCarrito[index].precio;
      set({ carrito: nuevoCarrito });
    } else {
      // Si es nuevo en el ticket
      set({ carrito: [...carrito, { codigo, ...prod, cantidad: 1, importe: prod.precio }] });
    }
    return true; // Agregado con éxito
  },

  vaciarCarrito: () => set({ carrito: [] }),
  // Aquí irían más acciones: borrarItem, cobrarVenta, etc.
}));