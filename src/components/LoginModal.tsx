import React, { useState } from 'react';
import { Mail, Lock, User, LogIn, ChevronRight, AlertCircle, X, BookOpen } from 'lucide-react';
import { signInWithEmail, signUpWithEmail } from '../utils/firebase';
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
        friendlyError = 'Login por e-mail indisponível.';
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


        <div className="text-[10px] text-gray-500 text-center mt-5 leading-normal max-w-[280px] mx-auto font-sans">
          Autenticação pelo Firebase.
        </div>
      </div>
    </div>
  );
}
