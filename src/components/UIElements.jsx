// src/components/UIElements.jsx
import React, { useRef } from 'react';

// Nuevo SpinnerInput controlado para manejar el incremento de .50 adaptado a Fluent
export const SpinnerInput = ({ 
  width = "w-[100px]", 
  value, 
  onChange, 
  step = 0.50,
  min = 0.00,
  borderClass = "border-gray-300 border-b-gray-500 rounded-sm focus-within:border-[#0f6cbd] focus-within:border-b-2 hover:border-gray-400 transition-none", 
  textColor = "text-gray-900" 
}) => {
  const inputRef = useRef(null);

  // Función para seleccionar todo el texto al hacer clic
  const handleFocus = (event) => {
    event.target.select();
  };

  const handleIncrement = () => {
    const currentValue = parseFloat(value) || 0;
    const newValue = (currentValue + step).toFixed(2);
    onChange({ target: { value: newValue } }); // Simulamos un evento de cambio
  };

  const handleDecrement = () => {
    const currentValue = parseFloat(value) || 0;
    const newValue = Math.max(min, currentValue - step).toFixed(2);
    onChange({ target: { value: newValue } }); // Simulamos un evento de cambio
  };

  return (
    <div className={`flex border ${borderClass} h-[32px] bg-white ${width}`}>
      <input 
        ref={inputRef}
        type="text" 
        value={value}
        onChange={onChange} // Usamos el onChange pasado por props
        onFocus={handleFocus} // Selecciona todo al enfocar
        className={`w-full px-2 text-[13px] outline-none text-right font-semibold bg-transparent ${textColor}`} 
      />
      <div className="flex flex-col border-l border-gray-200 w-[24px] bg-[#f3f2f1] cursor-pointer h-full shrink-0">
        <div 
          onClick={handleIncrement}
          className="flex-1 border-b border-gray-200 flex items-center justify-center text-[8px] text-gray-600 hover:bg-gray-200 hover:text-gray-900 transition-colors"
        >▲</div>
        <div 
          onClick={handleDecrement}
          className="flex-1 flex items-center justify-center text-[8px] text-gray-600 hover:bg-gray-200 hover:text-gray-900 transition-colors"
        >▼</div>
      </div>
    </div>
  );
};

export const ModalActions = ({ onCancel, type = "default" }) => (
  <div className="w-[140px] bg-[#f3f2f1] border-l border-gray-200 p-4 flex flex-col items-center justify-center shrink-0">
     <button 
        type="submit" 
        className="w-full bg-[#0f6cbd] hover:bg-[#115ea3] text-white font-semibold rounded-md py-2 mb-3 flex items-center justify-center gap-2 shadow-sm outline-none focus:outline-2 focus:outline-offset-2 focus:outline-[#0f6cbd] transition-none text-[13px]"
     >
        Aceptar
     </button>
     <button 
        type="button" 
        onClick={onCancel} 
        className="w-full bg-white border border-gray-300 hover:bg-gray-50 text-gray-800 font-semibold rounded-md py-2 flex items-center justify-center gap-2 shadow-sm outline-none focus:outline-2 focus:outline-[#0f6cbd] transition-none text-[13px]"
     >
        Cancelar
     </button>
  </div>
);