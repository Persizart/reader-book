import { FEATURES_CONFIG } from '../types';
import React, { useState } from "react";
import { X, Check, FileText, Sparkles, Award } from "lucide-react";
import { SubscriptionPlanType, UserProfile } from "../types";
import { PremiumBadge } from "./PremiumBadge";

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: any;
  userProfile: UserProfile | null;
  onUpgrade: (plan: SubscriptionPlanType, months: number, price: number) => Promise<void>;
}

const GeometricIcon = ({ className = "w-10 h-10" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="20" cy="20" r="18" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 3"/>
    <circle cx="20" cy="8" r="2.5" fill="currentColor"/>
    <circle cx="10" cy="18" r="2.5" fill="currentColor"/>
    <circle cx="30" cy="18" r="2.5" fill="currentColor"/>
    <circle cx="20" cy="28" r="2.5" fill="currentColor"/>
    <path d="M20 11V17M13 18H17M20 25V20M27 18H23M15 13L18 16M25 13L22 16M15 23L18 20M25 23L22 20" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
    <circle cx="20" cy="18" r="1" fill="currentColor"/>
  </svg>
);

export default function SubscriptionModal({
  isOpen,
  onClose,
  currentUser,
  userProfile,
  onUpgrade,
}: SubscriptionModalProps) {
  const [loading, setLoading] = useState(false);
  const [loadingPlanId, setLoadingPlanId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;
  if (!FEATURES_CONFIG.enablePlanSales) {
    return (
      <div className="fixed inset-0 z-[100] grid place-items-center bg-black/80 p-4">
        <section role="dialog" aria-modal="true" aria-label="Premium Club" className="max-w-sm rounded-2xl border border-white/10 bg-[#0B0C10] p-7 text-center text-white">
          <h2 className="font-serif text-2xl">Premium Club</h2>
          <p className="my-5">A venda de novos planos está temporariamente suspensa.</p>
          <button autoFocus onClick={onClose} className="rounded-xl bg-[#CBB26A] px-6 py-2 text-black">Fechar</button>
        </section>
      </div>
    );
  }

  const plans = [
    {
      id: "bronze" as const,
      name: "Plano Mensal",
      duration: "1 Mês de Acesso",
      price: 19.90,
      badgeColor: "from-amber-600 via-[#E4A054] to-amber-800",
      glowColor: "shadow-[0_0_15px_rgba(228,160,84,0.4)]",
      textColor: "text-amber-400",
      savings: "Garante Insígnia Bronze",
      months: 1,
    },
    {
      id: "silver" as const,
      name: "Plano Trimestral",
      duration: "3 Meses de Acesso",
      price: 49.90,
      badgeColor: "from-slate-400 via-gray-200 to-slate-500",
      glowColor: "shadow-[0_0_15px_rgba(200,200,200,0.5)]",
      textColor: "text-slate-300",
      savings: "Garante Insígnia Prata",
      months: 3,
    },
    {
      id: "ruby" as const,
      name: "Plano Anual",
      duration: "12 Meses (1 Ano)",
      price: 149.90,
      badgeColor: "from-rose-600 via-red-400 to-[#E11D48]",
      glowColor: "shadow-[0_0_25px_rgba(244,63,94,0.7)]",
      textColor: "text-rose-400",
      savings: "Desbloqueia Insígnia Rubi!",
      months: 12,
      isBest: true,
    },
  ];

  const handleSubscribe = async (planId: string) => {
    if (!currentUser) {
      setErrorMsg("Faça login para assinar um plano.");
      return;
    }

    const targetConfig = plans.find(p => p.id === planId)!;
    setLoadingPlanId(planId);
    setLoading(true);
    setErrorMsg("");
    try {
      const response = await fetch("/api/create-checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.uid,
          email: currentUser.email,
          type: "subscription",
          months: targetConfig.months,
          price: targetConfig.price,
          origin: window.location.origin,
        }),
      });

      const data = await response.json();
      console.log("Resposta do servidor:", data);
      
      if (!response.ok) {
        throw new Error(data.error + (data.details ? ": " + data.details : "") || "Erro ao conectar com o gateway de checkout.");
      }

      if (data.url) {
        console.log("Redirecionando para URL:", data.url);
        try {
          const inIframe = window.self !== window.top;
          if (inIframe) {
            window.open(data.url, "_blank");
          } else {
            window.location.href = data.url;
          }
        } catch (e) {
          window.open(data.url, "_blank");
        }
      } else {
        console.error("URL do checkout não recebida na resposta:", data);
        throw new Error("Opção de checkout indisponível no momento (URL ausente).");
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Erro de conexão com o processador de pagamentos.");
    } finally {
      setLoading(false);
      setLoadingPlanId(null);
    }
  };

  return (
    <div className="fixed inset-0 bg-[#0B0C10]/95 z-[100] flex items-center justify-center overflow-y-auto p-4 md:p-6">
      <div 
        className="w-full max-w-6xl bg-[#0B0C10] border border-[#232731] rounded-2xl p-6 md:p-12 flex flex-col relative my-auto shadow-2xl"
        id="subscription-modal-card"
        style={{ paddingBottom: '29px' }}
      >
        {/* Ambient top decoration */}
        <div className="absolute top-0 inset-x-0 h-40 bg-gradient-to-b from-amber-500/5 to-transparent rounded-t-[24px] pointer-events-none" />

        {/* Close button */}
        <button 
          onClick={onClose}
          className="absolute top-5 right-5 p-2 text-gray-500 hover:text-white hover:bg-[#2D3139]/40 rounded-xl transition-colors cursor-pointer z-50"
          id="close-subscription-modal-btn"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Title and Badge Header Section */}
        <div className="text-center mb-8 mt-4 relative z-10 max-w-3xl mx-auto">
          <div className="mb-4">
            <div className="inline-flex items-center justify-center px-4 py-1.5 rounded-full bg-[#1A1610] border border-[#CBB26A]/20 shadow-[0_2px_8px_rgba(0,0,0,0.5)]">
              <span className="text-[#CBB26A] font-bold text-[11px] uppercase tracking-[0.15em] font-sans">
                PREMIUM CLUB
              </span>
            </div>
          </div>
          <h2 
            className="font-serif font-bold text-white tracking-tight"
            style={{ fontSize: '43px', lineHeight: '1.2' }}
          >
            Desbloqueie o Universo Premium
          </h2>
          <p className="text-sm text-gray-400 font-sans mt-4 leading-relaxed font-normal">
            Apoie a comunidade literária independente e exiba sua evolução! Adquirindo os planos, seu distintivo sobe de nível automaticamente conforme o tempo acumulado contratado:
          </p>
        </div>

        {/* Error message */}
        {errorMsg && (
          <div className="mb-8 p-4 bg-rose-950/40 border border-rose-900/50 rounded-xl text-xs text-rose-300 leading-relaxed max-w-xl mx-auto text-center font-sans">
            {errorMsg}
          </div>
        )}

        {/* Success screen */}
        {success ? (
          <div className="my-12 text-center p-8 bg-teal-950/20 border border-teal-800/40 rounded-2xl max-w-xl mx-auto space-y-4 shadow-lg animate-fade-in" id="sub-success-banner">
            <div className="w-16 h-16 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full flex items-center justify-center mx-auto shadow-[0_0_20px_rgba(16,185,129,0.35)]">
              <Check className="w-8 h-8 text-[#0B0C10] stroke-[3px]" />
            </div>
            <h3 className="font-serif text-2xl font-bold text-white">Assinatura Ativa!</h3>
            <p className="text-sm text-gray-300 leading-relaxed">
              Parabéns! Sua conta premium está ativa e todas as funcionalidades foram liberadas. Muito obrigado por apoiar nossa biblioteca e autores!
            </p>
          </div>
        ) : (
          <div className="relative z-10">
            {/* Main content plans grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* PLAN 1: BRONZE */}
                <div className="bg-[#15161D] border border-[#23262F] rounded-2xl p-6 flex flex-col justify-between transition-all duration-300 hover:border-gray-600/40 hover:-translate-y-1">
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <div className="text-amber-500 bg-amber-500/5 p-2.5 rounded-lg inline-block">
                        <GeometricIcon className="w-8 h-8" />
                      </div>
                      <div className="flex flex-col">
                        <span className="font-serif text-lg font-bold text-amber-500 leading-none">R</span>
                        <span className="text-[8px] uppercase tracking-widest text-amber-500/60 font-semibold font-sans leading-none mt-1">Reader Book</span>
                      </div>
                    </div>
                    <h3 className="font-sans font-bold text-xl text-white">Bronze</h3>
                    <p className="text-xs text-gray-400 font-sans mt-1">Ideal para apoiadores inicia.</p>

                    <div className="my-6">
                      <div className="flex items-baseline gap-1">
                        <span className="text-4xl font-black text-white font-sans">R$ 19</span>
                        <span className="text-xl font-bold text-gray-300">,90</span>
                        <span className="text-xs text-gray-400 ml-1 font-medium font-sans">/ mês</span>
                      </div>
                      <p className="text-[11px] text-gray-500 font-sans mt-1">Renovação mensal padrão</p>
                    </div>

                    <button
                      onClick={() => handleSubscribe("bronze")}
                      disabled={loading}
                      className="w-full py-2.5 px-4 rounded-xl font-sans font-bold text-xs tracking-wider uppercase transition-all duration-200 cursor-pointer bg-gradient-to-r from-[#D97706] to-[#92400E] text-[#1D0C00] hover:opacity-95 shadow-[0_4px_15px_rgba(217,119,6,0.35)] active:scale-[0.98] flex items-center justify-center gap-1.5"
                    >
                      {loadingPlanId === "bronze" ? (
                        <div className="w-4 h-4 border-2 border-[#1D0C00] border-t-transparent rounded-full animate-spin"></div>
                      ) : (
                        <span>Assinar Bronze</span>
                      )}
                    </button>
                  </div>

                  <div className="mt-8 pt-6 border-t border-[#232731]">
                    <span className="text-xs font-bold text-gray-400 block mb-3 font-sans">Vantagens incluídas:</span>
                    <ul className="space-y-3.5 text-xs text-gray-300 font-sans">
                      <li className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Download ilimitado de PDF e EPUB</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Acesso ao Leitor por Voz (TTS) com IA</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Insígnia Bronze exclusiva no perfil</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>+2 Impulsos (Boosts) mensais de destaque</span>
                      </li>
                    </ul>
                  </div>
                </div>

                {/* PLAN 2: SILVER */}
                <div className="bg-[#15161D] border border-[#23262F] rounded-2xl p-6 flex flex-col justify-between transition-all duration-300 hover:border-gray-600/40 hover:-translate-y-1">
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <div className="text-slate-300 bg-slate-300/5 p-2.5 rounded-lg inline-block">
                        <GeometricIcon className="w-8 h-8" />
                      </div>
                      <div className="flex flex-col">
                        <span className="font-serif text-lg font-bold text-slate-300 leading-none">R</span>
                        <span className="text-[8px] uppercase tracking-widest text-[#E2E8F0]/40 font-semibold font-sans leading-none mt-1">Reader Book</span>
                      </div>
                    </div>
                    <h3 className="font-sans font-bold text-xl text-white">Prata</h3>
                    <p className="text-xs text-gray-400 font-sans mt-1">Economia garantida trimestral.</p>

                    <div className="my-6">
                      <div className="flex items-baseline gap-1">
                        <span className="text-4xl font-black text-white font-sans">R$ 16</span>
                        <span className="text-xl font-bold text-gray-300">,63</span>
                        <span className="text-xs text-gray-400 ml-1 font-medium font-sans">/ mês</span>
                      </div>
                      <p className="text-[11px] text-gray-500 font-sans mt-1">R$ 49,90 cobrados a cada 3 meses</p>
                    </div>

                    <button
                      onClick={() => handleSubscribe("silver")}
                      disabled={loading}
                      className="w-full py-2.5 px-4 rounded-xl font-sans font-bold text-xs tracking-wider uppercase transition-all duration-200 cursor-pointer bg-gradient-to-r from-[#E2E8F0] via-[#CBD5E1] to-[#94A3B8] text-[#0F172A] hover:opacity-95 shadow-[0_4px_15px_rgba(203,213,225,0.3)] active:scale-[0.98] flex items-center justify-center gap-1.5"
                    >
                      {loadingPlanId === "silver" ? (
                        <div className="w-4 h-4 border-2 border-[#0F172A] border-t-transparent rounded-full animate-spin"></div>
                      ) : (
                        <span>Assinar Prata</span>
                      )}
                    </button>
                  </div>

                  <div className="mt-8 pt-6 border-t border-[#232731]">
                    <span className="text-xs font-bold text-gray-400 block mb-3 font-sans">Vantagens incluídas:</span>
                    <ul className="space-y-3.5 text-xs text-gray-300 font-sans">
                      <li className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Download ilimitado de PDF e EPUB</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Acesso ao Leitor por Voz (TTS) com IA</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Insígnia Prata de maior prestígio</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Selo de Super Leitor em suas resenhas</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Prioridade nas filas de reprodução por voz</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>+5 Impulsos (Boosts) mensais de destaque</span>
                      </li>
                    </ul>
                  </div>
                </div>

                {/* PLAN 3: RUBY (FEATURED - NEW PLAN GOLD THEME WITH RUBY UPGRADES) */}
                <div className="bg-[#190000] border-2 border-[#E11D48] rounded-2xl p-6 flex flex-col justify-between transition-all duration-300 hover:scale-[1.01] shadow-[0_4px_30px_rgba(225,29,72,0.08)] relative overflow-hidden">
                  {/* Glowing light badge for premium feel */}
                  <div className="absolute top-0 right-0 bg-[#E11D48]/10 text-[#E11D48] border-b border-l border-[#E11D48]/30 text-[8px] font-black uppercase tracking-wider px-3.5 py-1.5 rounded-bl-xl font-sans">
                    Patrono de Elite
                  </div>
 
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <div className="text-[#E11D48] bg-[#E11D48]/5 p-2.5 rounded-lg inline-block">
                        <GeometricIcon className="w-8 h-8" />
                      </div>
                      <div className="flex flex-col">
                        <span className="font-serif text-lg font-bold text-[#E11D48] leading-none">R</span>
                        <span className="text-[8px] uppercase tracking-widest text-[#E11D48]/60 font-semibold font-sans leading-none mt-1">Reader Book</span>
                      </div>
                    </div>
                    <h3 className="font-sans font-bold text-xl text-white">Rubi</h3>
                    <p className="text-xs text-gray-400 font-sans mt-1">Melhor economia & prestígio máximo.</p>
 
                    <div className="my-6">
                      <div className="flex items-baseline gap-1">
                        <span className="text-4xl font-black text-[#E11D48] font-sans">R$ 12</span>
                        <span className="text-xl font-bold text-[#E11D48]">,49</span>
                        <span className="text-xs text-rose-500 ml-1 font-medium font-sans">/ mês</span>
                      </div>
                      <p className="text-[11px] text-rose-300/70 font-sans mt-1">R$ 149,90/ano (Economia de 37%)</p>
                    </div>
 
                    <button
                      onClick={() => handleSubscribe("ruby")}
                      disabled={loading}
                      className="w-full py-2.5 px-4 rounded-xl font-sans font-bold text-xs tracking-wider uppercase transition-all duration-200 cursor-pointer bg-gradient-to-r from-[#E11D48] to-[#FF4E74] text-white hover:opacity-95 shadow-[0_0_15px_rgba(225,29,72,0.4)] active:scale-[0.98] flex items-center justify-center gap-1.5"
                    >
                      {loadingPlanId === "ruby" ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      ) : (
                        <span>Aderir ao Plano Rubi</span>
                      )}
                    </button>
                  </div>
 
                  <div className="mt-8 pt-6 border-t border-rose-950/40">
                    <span className="text-xs font-bold text-rose-400 block mb-3 font-sans">Vantagens incluídas:</span>
                    <ul className="space-y-3.5 text-xs text-gray-200 font-sans">
                      <li className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-[#E11D48] shrink-0 mt-0.5" />
                        <span>Download ilimitado de PDF e EPUB</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-[#E11D48] shrink-0 mt-0.5" />
                        <span>Acesso ao Leitor por Voz (TTS) com IA</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-[#E11D48] shrink-0 mt-0.5" />
                        <span>Insígnia Rubi lendária ao lado do nome</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-[#E11D48] shrink-0 mt-0.5" />
                        <span>Selo de Super Leitor em suas resenhas</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-[#E11D48] shrink-0 mt-0.5" />
                        <span className="font-semibold text-white">Cor de nome e perfil customizada</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-[#E11D48] shrink-0 mt-0.5" />
                        <span>Prioridade máxima ultra síncrona na IA de voz</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-3.5 h-3.5 text-[#E11D48] shrink-0 mt-0.5" />
                        <span>+10 Impulsos (Boosts) mensais de destaque</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

            {/* Footer / fine-print */}
            <p className="text-[10px] text-center text-gray-500 font-sans mt-12 leading-relaxed">
              * A cobrança é processada de forma segura. Certifique-se de estar conectado com sua conta para que os privilégios sejam vinculados corretamente. Cancelamento flexível a qualquer momento nas configurações.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
