import { Globe, Shield, HelpCircle, Star } from 'lucide-react';

interface FooterProps {
  onNavigate?: (view: string) => void;
}

export default function Footer({ onNavigate }: FooterProps) {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="w-full bg-[#07080B] py-12 px-6 mt-auto">
      <div className="max-w-6xl mx-auto space-y-8 flex flex-col items-center justify-center text-center">
        {/* Subtle decorative gold line */}
        <div className="w-16 h-[1.5px] bg-gradient-to-r from-transparent via-[#CBB26A]/40 to-transparent"></div>

        {/* Brand details short info */}
        <div className="space-y-2">
          <div className="flex items-center justify-center gap-2">
            <span className="font-serif text-lg text-white font-bold tracking-tight">
              Reader <span className="text-[#CBB26A] italic font-normal">Book</span>
            </span>
            <span className="bg-[#1E212B] text-[#CBB26A] border border-[#CBB26A]/20 text-[8px] font-mono py-0.25 px-1.5 rounded uppercase font-bold tracking-wider">
              Nuvem Autoral
            </span>
          </div>
          <p className="text-[11px] text-gray-500 font-sans max-w-sm mx-auto leading-relaxed">
            Plataforma dedicada ao fomento da literatura nacional independente. Leia, escreva, descubra estrelas.
          </p>
        </div>

        {/* Row 1 matching the user's mockup */}
        <div className="flex flex-wrap justify-center items-center gap-x-4 gap-y-2.5 text-xs text-gray-400 font-sans font-medium px-4">
          <button 
            onClick={() => onNavigate?.('home')}
            className="hover:text-[#CBB26A] transition-colors cursor-pointer"
          >
            Reader Book Originals
          </button>
          <span className="text-[#2D3139] hidden sm:inline">•</span>
          <span className="flex items-center gap-1 hover:text-[#CBB26A] cursor-pointer transition-colors">
            <Globe className="w-3.5 h-3.5 text-[#CBB26A]/80" />
            <span>Idioma: Pt-BR</span>
          </span>
          <span className="text-[#2D3139] hidden sm:inline">•</span>
          <button 
            onClick={() => onNavigate?.('admin')}
            className="hover:text-[#CBB26A] transition-colors cursor-pointer"
          >
            <span>Escritores</span>
          </button>
          
          <span className="text-[#2D3139] hidden md:inline">|</span>
          
          <a 
            href="mailto:alexandrepersidev@gmail.com"
            className="hover:text-[#CBB26A] transition-colors cursor-pointer"
          >
            Parcerias
          </a>
        </div>

        {/* Row 2 matching the user's mockup with terms, policies, copyright */}
        <div className="flex flex-wrap justify-center items-center gap-x-4 gap-y-2 text-[11px] text-gray-500 font-sans px-4">
          <span className="hover:text-[#CBB26A] cursor-pointer transition-colors flex items-center gap-1">
            <Shield className="w-3 h-3" />
            <span>Condições de Uso</span>
          </span>
          <span className="text-[#2D3139]">•</span>
          <button 
            onClick={() => onNavigate?.('privacidade')}
            className="hover:text-[#CBB26A] cursor-pointer transition-colors"
          >
            Privacidade
          </button>
          <span className="text-[#2D3139]">•</span>
          <span className="hover:text-[#CBB26A] cursor-pointer transition-colors">Acessibilidade</span>
          <span className="text-[#2D3139]">•</span>
          <button 
            onClick={() => onNavigate?.('ajuda')}
            className="hover:text-[#CBB26A] cursor-pointer transition-colors flex items-center gap-0.5"
          >
            <HelpCircle className="w-3 h-3" />
            <span>Ajuda</span>
          </button>
          <span className="text-[#2D3139] hidden sm:inline">|</span>
          <span className="text-gray-400 font-medium whitespace-nowrap">
            &copy; {currentYear} Reader Book
          </span>
        </div>

        {/* Handmade signature credit */}
        <div className="text-[10px] text-gray-600 flex items-center justify-center gap-1 select-none border-t border-[#2D3139]/20 pt-4 w-full max-w-lg">
          <span>Feito com <span className="text-gray-400 font-semibold">Persi Labs</span> para amantes da literatura mundial</span>
        </div>
      </div>
    </footer>
  );
}
