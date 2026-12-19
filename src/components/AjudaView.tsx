import React from 'react';
import { Mail } from 'lucide-react';

export default function AjudaView() {
  return (
    <div className="max-w-4xl mx-auto px-6 py-12 text-[#E2E8F0] font-sans">
      <div className="flex items-center gap-4 mb-8">
        <h1 className="text-[20px] font-serif font-bold text-white">Central de Ajuda</h1>
      </div>

      <div className="bg-[#13151C] border border-[#2D3139] p-8 rounded-xl space-y-6">
        <p className="text-gray-300 leading-relaxed">
          Precisa de suporte ou tem sugestões de parcerias? Estamos aqui para te ajudar.
        </p>

        <div className="flex items-center gap-4 p-4 bg-[#0F1115] rounded-lg border border-[#2D3139]">
          <Mail className="w-6 h-6 text-[#CBB26A]" />
          <div>
            <p className="text-xs text-gray-400 uppercase font-bold tracking-wider">E-mail de Contato</p>
            <a href="mailto:alexandrepersidev@gmail.com" className="text-[#CBB26A] font-bold text-lg hover:underline">
              alexandrepersidev@gmail.com
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
