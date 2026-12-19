import React, { useState } from 'react';
import { 
  User, Mail, Lock, Shield, CreditCard, ChevronLeft, AlertCircle, Check, X, Eye, EyeOff
} from 'lucide-react';
import { updateEmail, updatePassword, reauthenticateWithCredential, EmailAuthProvider } from 'firebase/auth';
import { auth, updateUserProfileFirestore } from '../utils/firebase';
import { UserProfile } from '../types';

interface SettingsViewProps {
  currentUser: any;
  userProfile: UserProfile | null;
  onNavigate: (view: string) => void;
  onUpdateProfile: (updated: UserProfile) => Promise<void>;
}

export default function SettingsView({
  currentUser,
  userProfile,
  onNavigate,
  onUpdateProfile,
}: SettingsViewProps) {
  const [email, setEmail] = useState(currentUser?.email || '');
  const [isChangingEmail, setIsChangingEmail] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showEmailPassword, setShowEmailPassword] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  // Check if they signed in via password
  const isEmailProvider = currentUser?.providerData?.some((p: any) => p.providerId === 'password');

  const handleCancelSubscription = async () => {
    if (!userProfile || !currentUser) return;
    setIsSaving(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      // 1. Try to cancel subscription on Mercado Pago if subscriptionId is registered
      if (userProfile.subscriptionId) {
        try {
          const apiRes = await fetch("/api/cancel-subscription", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ subscriptionId: userProfile.subscriptionId })
          });
          if (!apiRes.ok) {
            const apiErrData = await apiRes.json();
            console.warn("Mercado Pago API returning warning on cancel:", apiErrData);
          }
        } catch (mpApiErr: any) {
          console.error("Erro ao chamar API de cancelamento do Mercado Pago:", mpApiErr);
        }
      }

      // 2. Clear auto-renewal toggle in our Firestore database
      const updatedProfile: UserProfile = {
        ...userProfile,
        subscriptionCancelAtPeriodEnd: true
      };
      await onUpdateProfile(updatedProfile);
      setSuccessMsg("Sua assinatura recorrente foi cancelada com sucesso. Você não receberá novas cobranças e continuará com acesso Premium até o vencimento do ciclo atual.");
      setShowCancelConfirm(false);
    } catch (err: any) {
      console.error("Erro ao cancelar plano:", err);
      setErrorMsg("Erro ao cancelar plano: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    
    if (!newEmail.trim()) {
      setErrorMsg('O novo e-mail não pode ficar em branco.');
      return;
    }

    setIsSaving(true);
    try {
      // Reauthenticate first to make email change successful (firebase auth standard)
      if (isEmailProvider) {
        if (!emailPassword) {
          setErrorMsg('Insira sua senha atual para confirmar a mudança de e-mail.');
          setIsSaving(false);
          return;
        }
        const credential = EmailAuthProvider.credential(currentUser.email, emailPassword);
        await reauthenticateWithCredential(currentUser, credential);
      }

      await updateEmail(currentUser, newEmail);
      
      // Update custom profile email too
      if (userProfile) {
        await onUpdateProfile({
          ...userProfile,
          email: newEmail
        });
      }

      setSuccessMsg('E-mail atualizado com sucesso!');
      setEmail(newEmail);
      setIsChangingEmail(false);
      setNewEmail('');
      setEmailPassword('');
    } catch (err: any) {
      console.error("Erro ao atualizar e-mail:", err);
      if (err.code === 'auth/requires-recent-login') {
        setErrorMsg('Por segurança, esta operação exige reautenticação. Digite sua senha corretamente.');
      } else {
        setErrorMsg(err.message || 'Erro ao atualizar e-mail.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!currentPassword) {
      setErrorMsg('Preencha sua senha atual.');
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg('A nova senha deve ter no mínimo 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('A confirmação de senha não fecha com a nova senha.');
      return;
    }

    setIsSaving(true);
    try {
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);
      
      await updatePassword(currentUser, newPassword);

      setSuccessMsg('Senha alterada com sucesso!');
      setIsChangingPassword(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      console.error("Erro ao alterar senha:", err);
      if (err.code === 'auth/wrong-password') {
        setErrorMsg('A senha atual inserida está incorreta.');
      } else if (err.code === 'auth/requires-recent-login') {
        setErrorMsg('Esta operação exige login recente. Recarregue a página ou tente novamente.');
      } else {
        setErrorMsg(err.message || 'Erro ao atualizar senha.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 py-8 animate-fade-in text-left">
      {/* Back to profile or home navigation */}
      <div className="flex items-center justify-between mb-8">
        <button
          onClick={() => onNavigate('home')}
          className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-[#CBB26A] transition-all bg-[#0F1115] border border-[#2D3139]/80 px-3 py-1.5 rounded-lg cursor-pointer font-sans"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Voltar ao Início</span>
        </button>
        
        <h1 className="font-serif text-[21px] font-bold text-white tracking-tight">
          Configurações da Conta
        </h1>
      </div>

      {errorMsg && (
        <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-xs sm:text-sm font-sans flex items-start gap-2.5 animate-fade-in">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="mb-6 p-4 bg-amber-500/10 border border-[#CBB26A]/30 text-[#CBB26A] rounded-xl text-xs sm:text-sm font-sans flex items-start gap-2.5 animate-fade-in">
          <Check className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Profile shortcut side column */}
        <div className="md:col-span-1 space-y-4">
          <div className="bg-[#0C0D12]/40 border border-[#2D3139]/30 rounded-2xl p-5 text-center font-sans">
            <div className="w-16 h-16 mx-auto mb-3 rounded-full bg-[#181A22] border border-[#CBB26A]/40 flex items-center justify-center text-white overflow-hidden text-2xl font-serif font-black">
              {userProfile?.photoURL ? (
                <img src={userProfile.photoURL} alt="Avatar" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                userProfile?.displayName ? userProfile.displayName[0].toUpperCase() : 'L'
              )}
            </div>
            
            <h3 className="text-sm font-bold text-white truncate">
              {userProfile?.displayName || 'Leitor'}
            </h3>
            <p className="text-[10px] text-gray-500 truncate mb-4">
              {currentUser?.email}
            </p>

            <button
              onClick={() => onNavigate('profile')}
              className="w-full py-2 bg-[#CBB26A]/10 text-[#CBB26A] border border-[#CBB26A]/30 font-bold text-xs rounded-xl hover:bg-[#CBB26A]/20 transition-all cursor-pointer"
            >
              Ver Meu Perfil Público
            </button>
          </div>

          <div className="bg-[#0C0D12]/40 border border-[#2D3139]/30 rounded-2xl p-5 font-sans space-y-3">
            <h4 className="text-[10px] uppercase font-bold tracking-wider text-gray-500">
              Segurança
            </h4>
            <div className="flex items-center gap-2.5 text-xs text-gray-300">
              <Shield className="w-4 h-4 text-[#CBB26A]" />
              <span>Autenticação ativa e segura</span>
            </div>
          </div>
        </div>

        {/* Configurations main details column */}
        <div className="md:col-span-2 space-y-6">
          
          {/* SECTION 1: CHANGE EMAIL */}
          <div className="bg-[#0A0B10]/50 border border-[#2D3139]/30 rounded-2xl p-6 font-sans">
            <h3 className="font-serif text-base font-bold text-white mb-4 flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#CBB26A]" />
              <span>Alterar Endereço de E-mail</span>
            </h3>

            {!isChangingEmail ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#13151D]/60 p-4 rounded-xl border border-[#2D3139]/30">
                <div>
                  <span className="block text-[10px] text-gray-500 uppercase font-black uppercase tracking-wider">E-mail atual</span>
                  <span className="text-sm text-gray-200 font-semibold">{email}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsChangingEmail(true);
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className="px-4 py-2 border border-[#2D3139] hover:border-[#CBB26A] text-xs text-gray-400 hover:text-white rounded-xl transition-all cursor-pointer bg-[#0A0B10]"
                >
                  Alterar E-mail
                </button>
              </div>
            ) : (
              <form onSubmit={handleUpdateEmail} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-gray-400 mb-1">
                      Novo Endereço de E-mail
                    </label>
                    <input
                      type="email"
                      required
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      className="w-full bg-[#13151D] border border-[#2D3139] focus:border-[#CBB26A] text-white px-3.5 py-2 rounded-xl text-xs outline-none"
                      placeholder="novo-email@exemplo.com"
                    />
                  </div>

                  {isEmailProvider && (
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-gray-400 mb-1">
                        Sua senha atual
                      </label>
                      <div className="relative">
                        <input
                          type={showEmailPassword ? 'text' : 'password'}
                          required
                          value={emailPassword}
                          onChange={(e) => setEmailPassword(e.target.value)}
                          className="w-full bg-[#13151D] border border-[#2D3139] focus:border-[#CBB26A] text-white px-3.5 py-2 rounded-xl text-xs outline-none pr-10"
                          placeholder="Digite sua senha..."
                        />
                        <button
                          type="button"
                          onClick={() => setShowEmailPassword(!showEmailPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white cursor-pointer"
                        >
                          {showEmailPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsChangingEmail(false);
                      setNewEmail('');
                      setEmailPassword('');
                    }}
                    className="px-3.5 py-2 border border-[#2D3139] text-xs text-gray-500 rounded-xl cursor-pointer hover:bg-white/5 transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-4 py-2 bg-[#CBB26A] hover:bg-[#b59b56] text-black font-bold text-xs rounded-xl cursor-pointer transition-all disabled:opacity-50"
                  >
                    {isSaving ? 'Salvando...' : 'Confirmar Novo E-mail'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* SECTION 2: CHANGE PASSWORD (IF APPLICABLE) */}
          {isEmailProvider ? (
            <div className="bg-[#0A0B10]/50 border border-[#2D3139]/30 rounded-2xl p-6 font-sans">
              <h3 className="font-serif text-base font-bold text-white mb-4 flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#CBB26A]" />
                <span>Alterar Senha de Acesso</span>
              </h3>

              {!isChangingPassword ? (
                <div className="flex justify-between items-center bg-[#13151D]/60 p-4 rounded-xl border border-[#2D3139]/30">
                  <div>
                    <span className="block text-[10px] text-gray-500 uppercase font-bold tracking-wider">Segurança</span>
                    <span className="text-sm text-gray-300 font-semibold">••••••••••••</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsChangingPassword(true);
                      setErrorMsg('');
                      setSuccessMsg('');
                    }}
                    className="px-4 py-2 border border-[#2D3139] hover:border-[#CBB26A] text-xs text-gray-400 hover:text-white rounded-xl transition-all cursor-pointer bg-[#0A0B10]"
                  >
                    Alterar Senha
                  </button>
                </div>
              ) : (
                <form onSubmit={handleUpdatePassword} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-gray-400 mb-1">
                        Senha Atual
                      </label>
                      <div className="relative">
                        <input
                          type={showCurrentPassword ? 'text' : 'password'}
                          required
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          className="w-full bg-[#13151D] border border-[#2D3139] focus:border-[#CBB26A] text-white px-3.5 py-2 rounded-xl text-xs outline-none pr-10"
                          placeholder="Senha atual..."
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white cursor-pointer"
                        >
                          {showCurrentPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase font-bold text-gray-400 mb-1">
                        Nova Senha
                      </label>
                      <div className="relative">
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          required
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full bg-[#13151D] border border-[#2D3139] focus:border-[#CBB26A] text-white px-3.5 py-2 rounded-xl text-xs outline-none pr-10"
                          placeholder="Mín. 6 carecteres..."
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white cursor-pointer"
                        >
                          {showNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase font-bold text-gray-400 mb-1">
                        Confirmar Nova Senha
                      </label>
                      <div className="relative">
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full bg-[#13151D] border border-[#2D3139] focus:border-[#CBB26A] text-white px-3.5 py-2 rounded-xl text-xs outline-none pr-10"
                          placeholder="Confirme a nova..."
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white cursor-pointer"
                        >
                          {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsChangingPassword(false);
                        setCurrentPassword('');
                        setNewPassword('');
                        setConfirmPassword('');
                      }}
                      className="px-3.5 py-2 border border-[#2D3139] text-xs text-gray-500 rounded-xl cursor-pointer hover:bg-white/5 transition-all"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="px-4 py-2 bg-[#CBB26A] hover:bg-[#b59b56] text-black font-bold text-xs rounded-xl cursor-pointer transition-all disabled:opacity-50"
                    >
                      {isSaving ? 'Salvando...' : 'Atualizar Minha Senha'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <div className="bg-[#0A0B10]/50 border border-[#2D3139]/30 rounded-2xl p-6 font-sans">
              <h3 className="font-serif text-base font-bold text-white mb-2 flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#CBB26A]" />
                <span>Senha e Autenticação</span>
              </h3>
              <p className="text-xs text-gray-400">
                Você fez login através de sua conta de rede social (Google). Suas credenciais são gerenciadas diretamente pelo provedor externo de autenticação.
              </p>
            </div>
          )}

          {/* SECTION 3: SUBSCRIPTION (CANCEL PLAN) */}
          <div className="bg-[#0A0B10]/50 border border-[#2D3139]/30 rounded-2xl p-6 font-sans">
            <h3 className="font-serif text-base font-bold text-white mb-4 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#CBB26A]" />
              <span>Assinatura ReaderBook Club Premium</span>
            </h3>

            {userProfile?.subscriptionPlan ? (
              <div className="space-y-4 font-sans">
                {userProfile.subscriptionCancelAtPeriodEnd ? (
                  <div className="bg-[#13151D]/60 p-5 rounded-xl border border-amber-500/25 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/20">
                        Assinatura Recorrente Cancelada
                      </span>
                    </div>
                    <p className="text-xs text-gray-300 leading-relaxed pt-1">
                      A cobrança da assinatura mensal foi desativada com sucesso. Você não receberá novas cobranças de fatura recorrente.
                    </p>
                    <p className="text-xs text-gray-400">
                      Entretanto, você tem direito de uso integral garantido dos recursos de membro <strong className="text-white">Premium {userProfile.subscriptionPlan.toUpperCase()}</strong> até o dia do vencimento.
                    </p>
                    <p className="text-xs text-amber-400/90 font-medium bg-amber-500/5 p-2 rounded border border-amber-500/10">
                      Acesso garantido até: {userProfile.subscriptionExpiresAt ? new Date(userProfile.subscriptionExpiresAt).toLocaleDateString('pt-BR') : 'Final do ciclo corrente'} ⏳
                    </p>
                  </div>
                ) : !showCancelConfirm ? (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-[#13151D]/60 p-5 rounded-xl border border-[#2D3139]/30">
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/20">
                        Plano Ativo: {userProfile.subscriptionPlan.toUpperCase()}
                      </span>
                      <span className="block text-xs text-gray-400 pt-1">
                        Sua assinatura possui renovação automática mensal de cobrança ativa.
                      </span>
                      <span className="block text-xs text-gray-500">
                        Válido até: {userProfile.subscriptionExpiresAt ? new Date(userProfile.subscriptionExpiresAt).toLocaleDateString('pt-BR') : 'Expiração simulada'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowCancelConfirm(true)}
                      className="px-4 py-2 border border-red-500/30 hover:border-red-500 hover:bg-red-500/10 text-xs font-bold text-red-400 hover:text-red-300 rounded-xl transition-all cursor-pointer bg-[#0A0B10] shrink-0 font-sans"
                    >
                      Cancelar Plano Premium
                    </button>
                  </div>
                ) : (
                  <div className="bg-red-950/20 border border-red-500/30 p-5 rounded-xl space-y-4 font-sans">
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-red-400">Deseja desativar a cobrança da assinatura mensal?</h4>
                      <p className="text-xs text-gray-300">
                        Ao confirmar, o faturamento recorrente será descontinuado e você não receberá mais cobranças automáticas no ReaderBook Club.
                      </p>
                      <p className="text-[11px] text-amber-400 font-medium">
                        * Importante: Seus benefícios premium continuam ativos! O download de ePub, documentos PDFs e audiolivro com voz artificial premium permanecem inteiramente à sua disposição até os últimos dias da validade atual de sua assinatura.
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleCancelSubscription}
                        disabled={isSaving}
                        className="px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-xs font-bold text-white rounded-lg transition-all cursor-pointer"
                      >
                        {isSaving ? 'Cancelando...' : 'Confirmar Cancelamento'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCancelConfirm(false)}
                        disabled={isSaving}
                        className="px-4 py-2 bg-[#1C1F26] hover:bg-[#252a33] text-xs font-bold text-gray-300 rounded-lg transition-all cursor-pointer"
                      >
                        Não, manter ativo
                      </button>
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-gray-500 leading-relaxed italic">
                  * Você continuará tendo acesso aos recursos premium até o término do ciclo de cobrança vigente de 30 dias.
                </p>
              </div>
            ) : (
              <div className="bg-[#13151D]/40 border border-dashed border-[#2D3139] p-6 rounded-xl text-center">
                <p className="text-xs text-gray-400 mb-3">
                  Você não possui nenhuma assinatura ativa no ReaderBook Club atualmente.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="px-4 py-2 bg-[#CBB26A] hover:bg-[#b59b56] text-black font-bold text-xs rounded-xl cursor-pointer transition-all active:scale-95"
                >
                  Ver Planos Premium Club
                </button>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
