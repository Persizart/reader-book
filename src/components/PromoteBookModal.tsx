import { FEATURES_CONFIG } from '../types';
import React, { useState } from 'react';
import { X, Calendar, Megaphone, CheckCircle, Gift, Sparkles } from 'lucide-react';
import { Book, UserProfile } from '../types';

interface PromoteBookModalProps {
  book: Book;
  currentUser: any;
  userProfile: UserProfile | null;
  onClose: () => void;
  onBoostBook?: (bookId: string) => Promise<void>;
  onConfirm?: (bookId: string, durationWeeks: number) => void;
}

export default function PromoteBookModal({ 
  book, 
  currentUser, 
  userProfile, 
  onClose, 
  onBoostBook,
  onConfirm 
}: PromoteBookModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [boosting, setBoosting] = useState(false);
  const [boostSuccess, setBoostSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const plans = [
    {
      months: 1,
      title: 'Plano Mensal (Premium Club)',
      price: 'R$ 19,90',
      priceVal: 19.90,
      description: 'Garante Insígnia Bronze + bônus de 2 Impulsos (Boosts) de destaque.',
      badge: 'Mensal'
    },
    {
      months: 3,
      title: 'Plano Trimestral (Premium Club)',
      price: 'R$ 49,90',
      priceVal: 49.90,
      description: 'Garante Insígnia Prata + bônus de 5 Impulsos (Boosts) de destaque.',
      badge: 'Trimestral',
      popular: true
    },
    {
      months: 12,
      title: 'Plano Anual (Premium Club)',
      price: 'R$ 149,90',
      priceVal: 149.90,
      description: 'Acesso completo por 1 ano. Garante Insígnia Rubi + bônus de 15 Impulsos de destaque!',
      badge: 'Anual',
      supreme: true
    }
  ];

  const planObj = plans.find(p => p.months === selectedPlan) || plans[0];

  const handleCheckoutMercadoPago = async () => {
    if (!currentUser) {
      setErrorMsg("Você precisa fazer login para assinar um plano de destaque.");
      return;
    }

    setLoading(true);
    setErrorMsg("");

    try {
      const response = await fetch("/api/create-checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.uid,
          email: currentUser.email,
          type: "subscription", // Alinhado com a assinatura recorrente recomendada
          months: planObj.months,
          bookId: book.id,
          bookTitle: book.title,
          price: planObj.priceVal,
          origin: window.location.origin,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Erro ao conectar com o gateway de cobrança.");
      }

      if (data.url) {
        // Redirection with fallback for sandboxed contexts like sandboxed iframes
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
        throw new Error("Link seguro de checkout temporariamente indisponível.");
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Erro inesperado ao gerar sessão de pagamento.");
    } finally {
      setLoading(false);
    }
  };

  const handleUseBoost = async () => {
    if (!onBoostBook) return;
    setBoosting(true);
    setErrorMsg("");
    try {
      await onBoostBook(book.id);
      setBoostSuccess(true);
      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (err: any) {
      setErrorMsg(err.message || "Erro ao aplicar o impulso.");
    } finally {
      setBoosting(false);
    }
  };

  const hasBoosts = (userProfile?.availableBoostsCount || 0) > 0;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md animate-fade-in text-[#E2E8F0]">
      <div 
        id="promote-modal-container"
        className="relative w-full max-w-lg bg-[#11131A] border-2 border-[#CBB26A]/40 rounded-2xl p-6 sm:p-8 shadow-2xl overflow-y-auto max-h-[90vh]"
      >
        <button 
          onClick={onClose}
          disabled={loading || boosting}
          className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors cursor-pointer w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/5 disabled:opacity-30"
          title="Fechar"
        >
          <X className="w-4.5 h-4.5" />
        </button>

        <div>
          <div className="text-center mb-5">
            <span className="inline-flex items-center gap-1.5 bg-[#CBB26A]/10 text-[#CBB26A] border border-[#CBB26A]/30 px-3 py-1 rounded-full text-[10px] tracking-wide font-bold uppercase mb-2">
              <Megaphone className="w-3.5 h-3.5" /> Anúncios e Destaques
            </span>
            <h2 className="font-serif text-2xl font-bold tracking-tight text-white mt-1">
              Coloque <span className="text-[#CBB26A] italic">"{book.title}"</span> em Destaque!
            </h2>
            <p className="text-xs text-gray-400 mt-1.5 max-w-md mx-auto leading-relaxed">
              {FEATURES_CONFIG.enablePlanSales ? "Promova sua obra com o Premium Club." : "A venda de planos está suspensa. Você ainda pode usar os impulsos disponíveis."}
            </p>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 bg-red-950/40 border border-red-500/30 text-red-400 text-xs rounded-xl font-sans text-center">
              {errorMsg}
            </div>
          )}

          {/* BOOST AD AT THE TOP FOR PREMIUM PLAYERS */}
          {hasBoosts && (
            <div className="mb-5 p-4 bg-[#CBB26A]/10 border border-[#CBB26A]/35 rounded-xl flex flex-col gap-3">
              <div className="flex items-start gap-2.5">
                <Gift className="w-5 h-5 text-[#CBB26A] shrink-0 mt-0.5" />
                <div className="text-left">
                  <h4 className="text-xs sm:text-sm font-bold text-white font-sans">Aproveitar Benefício Ativo</h4>
                  <p className="text-[11px] text-gray-300 leading-relaxed font-sans mt-0.5">
                    Você possui <strong className="text-[#CBB26A]">{userProfile?.availableBoostsCount} Impulso(s) (Boosts)</strong> disponíveis em sua assinatura! Use 1 Impulso para destacar a obra gratuitamente por 24 horas.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleUseBoost}
                disabled={boosting || loading}
                className="w-full bg-gradient-to-r from-[#CBB26A] to-[#B69A56] hover:brightness-110 text-black font-bold text-xs py-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer select-none disabled:opacity-50 transition-all"
              >
                {boosting ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin"></span>
                    <span>Aplicando Impulso de Assinatura...</span>
                  </>
                ) : boostSuccess ? (
                  <>
                    <CheckCircle className="w-3.5 h-3.5 text-black" />
                    <span>Impulso Aplicado com Sucesso!</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-black animate-pulse" />
                    <span>Utilizar 1 Boost de Assinatura (Grátis)</span>
                  </>
                )}
              </button>
            </div>
          )}

          {FEATURES_CONFIG.enablePlanSales && (<>
          <div className="text-left mb-3">
            <span className="block text-[10px] uppercase tracking-wider text-gray-400 font-bold">
              Ou Assine o Premium Club e ganhe destaque:
            </span>
          </div>

          <div className="space-y-3 mb-6">
            {plans.map((p) => (
              <div
                key={p.months}
                onClick={() => !loading && !boosting && setSelectedPlan(p.months)}
                className={`relative p-4 rounded-xl border transition-all flex items-center justify-between gap-4 select-none ${
                  loading || boosting ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                } ${
                  selectedPlan === p.months
                    ? 'bg-[#CBB26A]/10 border-[#CBB26A] shadow-md shadow-[#CBB26A]/5'
                    : 'bg-[#181A22] border-[#2D3139] hover:bg-[#1E212B]'
                }`}
              >
                {p.popular && (
                  <span className="absolute -top-2 px-2 py-0.5 rounded-full text-[8px] font-bold uppercase tracking-wider bg-orange-600 text-white right-4">
                    Melhor Experiência
                  </span>
                )}
                {p.supreme && (
                  <span className="absolute -top-2 px-2 py-0.5 rounded-full text-[8px] font-bold uppercase tracking-wider bg-purple-600 text-white right-4">
                    Melhor Oferta
                  </span>
                )}
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs sm:text-sm font-bold text-white font-sans">{p.title}</h3>
                    <span className="text-[9px] bg-[#0F1115] text-[#CBB26A] px-2 py-0.5 rounded border border-[#CBB26A]/20 uppercase font-bold tracking-wide">
                      {p.badge}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-gray-400 mt-1 leading-relaxed font-sans">{p.description}</p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[#CBB26A] text-sm sm:text-base font-serif font-bold block">{p.price}</span>
                  <span className="text-[9px] text-gray-500 block font-semibold">{p.months === 1 ? 'Mensal' : `${p.months} Meses`}</span>
                </div>
              </div>
            ))}
          </div>

          <button
            onClick={handleCheckoutMercadoPago}
            disabled={loading || boosting}
            className="w-full bg-[#CBB26A] hover:bg-[#b89e5a] text-[#0A0B0D] font-bold text-xs sm:text-sm py-3 rounded-xl flex items-center justify-center gap-2 group cursor-pointer transition-all active:scale-[0.98] disabled:opacity-50"
          >
            {loading ? (
              <>
                <span className="w-4 h-4 border-2 border-[#0A0B0D] border-t-transparent rounded-full animate-spin"></span>
                <span>Processando Assinatura Segura...</span>
              </>
            ) : (
              <>
                <span>Assinar Plano e Garantir Destaques</span>
                <Calendar className="w-4 h-4 text-[#0A0B0D] transition-transform group-hover:translate-x-1" />
              </>
            )}
          </button>
          </>)}
        </div>
      </div>
    </div>
  );
}
