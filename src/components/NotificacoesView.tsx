import { Bell, Calendar, ChevronLeft, Trash2, MailOpen, User as UserIcon } from 'lucide-react';
import { motion } from 'motion/react';

export interface AppNotification {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  senderName?: string;
  senderId?: string;
}

interface NotificacoesViewProps {
  notifications: AppNotification[];
  onBack: () => void;
  isAdmin: boolean;
  onDeleteNotification?: (id: string) => void;
  onDismissNotification?: (id: string) => void;
  onClearAllNotifications?: () => void;
}

export default function NotificacoesView({
  notifications,
  onBack,
  isAdmin,
  onDeleteNotification,
  onDismissNotification,
  onClearAllNotifications
}: NotificacoesViewProps) {
  const formatDateStr = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 0).padStart(2, '0'); // Correct indexing handled dynamically
      const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      const monthLabel = months[d.getMonth()] || 'Mês';
      const year = d.getFullYear();
      const hours = String(d.getHours()).padStart(2, '0');
      const minutes = String(d.getMinutes()).padStart(2, '0');
      
      return `${day} de ${monthLabel} de ${year} às ${hours}:${minutes}`;
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto px-4 py-8 md:py-12 animate-fade-in font-sans" id="notificacoes-view-container">
      {/* Header breadcrumb */}
      <div className="flex items-center justify-between mb-8 pb-4 border-b border-[#2D3139]/30">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-[#CBB26A] transition-colors cursor-pointer group font-medium"
          id="btn-notif-back"
        >
          <ChevronLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          <span>Voltar para o início</span>
        </button>
        <span className="text-[10px] uppercase font-bold tracking-widest text-[#CBB26A] px-2 py-0.5 bg-[#CBB26A]/10 rounded border border-[#CBB26A]/20">
          Comunicados Oficiais
        </span>
      </div>

      {/* Main Section */}
      <div className="space-y-6 text-left">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#2D3139]/20 pb-4">
          <div className="space-y-2">
            <h1 className="font-sans text-3xl font-extrabold tracking-tighter text-white flex items-center gap-3">
              <span className="text-[25px]">Minhas mensagens</span>
            </h1>
            <p className="text-sm text-gray-400 max-w-xl leading-relaxed">
              Acompanhe avisos oficiais, notas editoriais e novidades do ReaderBook Club diretamente com a equipe de administração.
            </p>
          </div>

          {notifications.length > 0 && onClearAllNotifications && (
            <button
              onClick={() => {
                onClearAllNotifications();
              }}
              className="self-start sm:self-center px-3.5 py-1.5 text-[11px] font-bold text-[#E2E8F0] hover:text-white bg-[#CBB26A]/10 hover:bg-[#CBB26A]/20 border border-[#CBB26A]/30 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 uppercase tracking-wider shrink-0"
              id="btn-clear-all-notifs"
            >
              <MailOpen className="w-3.5 h-3.5 text-[#CBB26A]" />
              <span>Limpar Caixa</span>
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 px-6 text-center rounded-2xl border border-dashed border-[#2D3139] bg-[#0A0B0D]/20 mt-8">
            <div className="w-16 h-16 rounded-full bg-gray-500/10 flex items-center justify-center mb-5">
              <MailOpen className="w-7 h-7 text-gray-500" />
            </div>
            <h3 className="font-sans text-base text-gray-300 font-semibold">Tudo em dia!</h3>
            <p className="text-xs text-gray-500 mt-1.5 max-w-sm leading-relaxed">
              Você não possui novas notificações ou mensagens da administração no momento. Avisos importantes aparecerão aqui.
            </p>
          </div>
        ) : (
          <div className="space-y-4 mt-6">
            {notifications.map((notif, idx) => (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.04 }}
                key={notif.id}
                className="relative bg-[#020509] border border-[#141820] p-5 md:p-6 rounded-xl flex flex-col md:flex-row gap-4 justify-between items-start hover:border-[#1E2533] transition-all duration-300"
              >
                <div className="space-y-3 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-[10px] font-bold tracking-widest text-[#CBB26A] uppercase px-2 py-0.5 rounded bg-[#CBB26A]/10 border border-[#CBB26A]/20">
                      Administração
                    </span>
                    <h3 className="font-sans text-lg font-bold text-white tracking-tight leading-tight">
                      {notif.title}
                    </h3>
                  </div>

                  <div className="text-sm text-gray-300 leading-relaxed font-sans whitespace-pre-wrap">
                    {notif.content}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 text-[11px] text-gray-500 border-t border-[#1E212B]/50">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-gray-650" />
                      {formatDateStr(notif.createdAt)}
                    </span>
                    {notif.senderName && (
                      <span className="flex items-center gap-1 pl-3 border-l border-[#2D3139]">
                        <UserIcon className="w-3.5 h-3.5 text-gray-650" />
                        Por: {notif.senderName}
                      </span>
                    )}
                  </div>
                </div>

                {/* Notification Action Controls */}
                <div className="flex flex-col sm:flex-row gap-2 self-end md:self-start shrink-0">
                  {/* Local hide/dismiss button (available for everyone: reader and admin) */}
                  {onDismissNotification && (
                    <button
                      onClick={() => {
                        onDismissNotification(notif.id);
                      }}
                      className="p-1 px-2.5 text-[10px] font-bold text-gray-400 hover:text-white bg-gray-500/10 hover:bg-gray-500/20 border border-gray-500/15 rounded-lg transition-all cursor-pointer flex items-center gap-1 uppercase tracking-wider shrink-0"
                      title="Apagar esta mensagem da minha caixa de entrada"
                      id={`btn-dismiss-${notif.id}`}
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Apagar</span>
                    </button>
                  )}

                  {/* Admin Global exclusion controls */}
                  {isAdmin && onDeleteNotification && (
                    <button
                      onClick={() => {
                        onDeleteNotification(notif.id);
                      }}
                      className="p-1 px-2.5 text-[10px] font-bold text-rose-450 hover:text-white bg-rose-500/10 hover:bg-rose-500/80 border border-rose-500/20 rounded-lg transition-all cursor-pointer flex items-center gap-1 uppercase tracking-wider shrink-0"
                      title="Excluir permanentemente para todos os leitores"
                      id={`btn-delete-global-${notif.id}`}
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Excluir global</span>
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
