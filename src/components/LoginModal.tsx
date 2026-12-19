import React, { useState } from 'react';
import { Mail, Lock, User, LogIn, ChevronRight, AlertCircle, X, BookOpen } from 'lucide-react';
import { logInWithGoogle, signInWithEmail, signUpWithEmail } from '../utils/firebase';
import Logo from './Logo';

interface LoginModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export default function LoginModal({ onClose, onSuccess }: LoginModalProps) {
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const user = await logInWithGoogle();
      if (user) {
        onSuccess();
        onClose();
      } else {
        setErrorMsg('Login cancelado ou indisponível.');
      }
    } catch (err: any) {
      console.error("Google authentication failed:", err);
      let friendlyError = err.message || 'Falha ao autenticar com o Google.';
      
      const errorCode = err.code || '';
      const errorMessage = err.message || '';
      
      if (errorCode === 'auth/popup-blocked' || errorMessage.includes('popup-blocked')) {
        friendlyError = 'O pop-up de login foi bloqueado pelo seu navegador. Por favor, permita pop-ups para este site nas configurações ou barra de endereço do navegador e tente novamente.';
      } else if (errorCode === 'auth/unauthorized-domain' || errorMessage.includes('unauthorized-domain')) {
        const hostname = window.location.hostname;
        friendlyError = `Este domínio (${hostname}) não está autorizado para login único no seu Console do Firebase. Por favor, acesse o Console do Firebase > Authentication > aba Configurações > Domínios Autorizados e adicione o domínio "${hostname}".`;
      } else if (errorCode === 'auth/popup-closed-by-user' || errorMessage.includes('popup-closed-by-user')) {
        friendlyError = 'A janela do Google foi fechada antes que o login pudesse ser concluído. Tente novamente.';
      } else if (errorCode === 'auth/cancelled-popup-request' || errorMessage.includes('cancelled-popup-request')) {
        friendlyError = 'O login foi cancelado pelo navegador devido a tentativas duplicadas. Atualize a página e tente uma vez.';
      } else if (errorCode === 'auth/network-request-failed' || errorMessage.includes('network')) {
        friendlyError = 'Ocorreu um erro de rede. Isso costuma acontecer devido a bloqueio de cookies de terceiros ou extensões de privacidade (AdBlock) no navegador.';
      }
      
      setErrorMsg(friendlyError);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || (activeTab === 'register' && !name)) {
      setErrorMsg('Por favor, preencha todos os campos.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);

    try {
      if (activeTab === 'login') {
        const user = await signInWithEmail(email, password);
        if (user) {
          onSuccess();
          onClose();
        }
      } else {
        const user = await signUpWithEmail(email, password, name);
        if (user) {
          onSuccess();
          onClose();
        }
      }
    } catch (err: any) {
      console.error("Auth helper error:", err);
      let friendlyError = err.message;
      if (err.code === 'auth/operation-not-allowed' || err.message?.includes('operation-not-allowed')) {
        friendlyError = 'O provedor de e-mail e senha não está habilitado no Console do Firebase. Use o botão "Entrar com Google" que já está configurado ou habilite-o nas configurações do Firebase.';
      } else if (err.code === 'auth/weak-password' || err.message?.includes('weak-password')) {
        friendlyError = 'A senha precisa ter pelo menos 6 caracteres.';
      } else if (err.code === 'auth/email-already-in-use' || err.message?.includes('email-already-in-use')) {
        friendlyError = 'Este endereço de e-mail já está sendo utilizado.';
      } else if (err.code === 'auth/invalid-credential' || err.message?.includes('invalid-credential') || err.message?.includes('wrong-password') || err.message?.includes('user-not-found')) {
        friendlyError = 'E-mail ou senha incorretos.';
      }
      setErrorMsg(friendlyError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div 
        id="login-modal-card"
        className="relative w-full max-w-md bg-[#13151C] border border-[#2D3139] rounded-2xl p-6 sm:p-8 shadow-2xl text-[#E2E8F0]"
      >
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors cursor-pointer w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/5"
          title="Fechar"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center mb-6">
          <Logo size="md" showText={false} className="mb-2" />
          <h2 className="font-serif text-2xl font-bold tracking-tight text-white">
            {activeTab === 'login' ? 'Bem-vindo de Volta' : 'Criar Conta Grátis'}
          </h2>
          <p className="text-xs text-gay-400 text-gray-400 mt-1 font-sans">
            {activeTab === 'login' 
              ? 'Acesse seus livros e gerencie sua estante particular' 
              : 'Comece a publicar suas próprias histórias na nuvem'}
          </p>
        </div>

        <div className="flex border-b border-[#2D3139] gap-4 mb-6">
          <button
            onClick={() => { setActiveTab('login'); setErrorMsg(null); }}
            className={`pb-2.5 text-sm font-semibold transition-all cursor-pointer border-b-2 ${
              activeTab === 'login' 
                ? 'border-[#CBB26A] text-[#CBB26A]' 
                : 'border-transparent text-gray-400 hover:text-[#E2E8F0]'
            }`}
          >
            Entrar
          </button>
          <button
            onClick={() => { setActiveTab('register'); setErrorMsg(null); }}
            className={`pb-2.5 text-sm font-semibold transition-all cursor-pointer border-b-2 ${
              activeTab === 'register' 
                ? 'border-[#CBB26A] text-[#CBB26A]' 
                : 'border-transparent text-gray-400 hover:text-[#E2E8F0]'
            }`}
          >
            Criar Conta
          </button>
        </div>

        {errorMsg && (
          <div className="flex gap-2.5 items-start bg-red-950/40 border border-red-800/60 p-3 rounded-lg text-xs text-red-300 mb-5 animate-shake">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{errorMsg}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {activeTab === 'register' && (
            <div>
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest block mb-1.5">
                Nome de Autor
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  type="text"
                  placeholder="Seu nome ou pseudônimo"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-[#181A22] border border-[#2D3139] rounded-lg text-sm text-[#E2E8F0] placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-[#CBB26A] transition-all"
                />
              </div>
            </div>
          )}

          <div>
            <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest block mb-1.5">
              E-mail
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="email"
                placeholder="seuemail@exemplo.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-[#181A22] border border-[#2D3139] rounded-lg text-sm text-[#E2E8F0] placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-[#CBB26A] transition-all"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest block mb-1.5">
              Senha
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="password"
                placeholder="Sua senha secreta"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-[#181A22] border border-[#2D3139] rounded-lg text-sm text-[#E2E8F0] placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-[#CBB26A] transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#CBB26A] hover:bg-[#b89e5a] disabled:opacity-50 text-[#0A0B0D] font-semibold text-sm py-2.5 rounded-lg flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all mt-6 shadow-md"
          >
            {loading ? (
              <span className="w-4 h-4 border-2 border-[#0A0B0D] border-t-transparent rounded-full animate-spin"></span>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>{activeTab === 'login' ? 'Entrar na Conta' : 'Criar Nova Conta'}</span>
              </>
            )}
          </button>
        </form>

        <div className="relative flex py-5 items-center">
          <div className="flex-grow border-t border-[#2D3139]/70"></div>
          <span className="flex-shrink mx-3 text-[10px] text-gray-500 uppercase tracking-wider font-semibold">ou use login único</span>
          <div className="flex-grow border-t border-[#2D3139]/70"></div>
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full bg-white hover:bg-gray-100 disabled:opacity-50 text-gray-950 font-semibold text-sm py-2.5 rounded-lg flex items-center justify-center gap-2.5 cursor-pointer active:scale-[0.98] transition-all shadow-sm"
        >
          <svg className="w-4.5 h-4.5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
            <path d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z" fill="#FBBC05"/>
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
          </svg>
          <span>Entrar com o Google</span>
        </button>

        <div className="text-[10px] text-gray-500 text-center mt-5 leading-normal max-w-[280px] mx-auto font-sans">
          Sua conexão com o Reader Book é protegida de ponta a ponta e criptografada via protocolo seguro do Firebase.
        </div>
      </div>
    </div>
  );
}
