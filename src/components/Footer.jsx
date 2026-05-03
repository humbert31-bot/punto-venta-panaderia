import React, { useState, useEffect } from 'react';

export const Footer = () => {
  // 1. Estado para guardar la fecha y hora en tiempo real
  const [fechaHora, setFechaHora] = useState(new Date());

  // 2. Efecto para que el reloj "haga tic-tac" cada segundo
  useEffect(() => {
    const timer = setInterval(() => {
      setFechaHora(new Date());
    }, 1000); // 1000 milisegundos = 1 segundo

    // Limpiamos el timer si el componente se desmonta
    return () => clearInterval(timer);
  }, []);

  // 3. Darle el formato exacto de tu imagen: "21-abr.  10:13 p. m."
  const day = fechaHora.getDate().toString().padStart(2, '0');
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const month = meses[fechaHora.getMonth()];
  
  let hours = fechaHora.getHours();
  const ampm = hours >= 12 ? 'p. m.' : 'a. m.';
  hours = hours % 12;
  hours = hours ? hours : 12; // La hora 0 debe ser 12
  const strHours = hours.toString().padStart(2, '0');
  const minutes = fechaHora.getMinutes().toString().padStart(2, '0');

  const fechaFormateada = `${day}-${month}.  ${strHours}:${minutes} ${ampm}`;

  return (
    // Estilo Fluent: Fondo gris claro neutral, borde sutil, texto gris oscuro
    <div className="bg-[#f3f2f1] border-t border-gray-200 px-5 py-1.5 flex justify-end text-[13px] font-semibold text-gray-600 z-50">
      {fechaFormateada}
    </div>
  );
};