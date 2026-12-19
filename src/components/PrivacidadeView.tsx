import React from 'react';

export default function PrivacidadeView() {
  return (
    <div className="max-w-4xl mx-auto px-6 py-12 text-[#E2E8F0] font-sans">
      <div className="flex items-center gap-4 mb-8">
        <h1 className="text-[20px] font-serif font-bold text-white">Política de Privacidade e LGPD</h1>
      </div>

      <div className="space-y-6 text-gray-300 leading-relaxed">
        <p>
          No ReaderBook Club, a privacidade e a segurança dos seus dados pessoais são fundamentais. Esta Política de Privacidade descreve como coletamos, usamos, armazenamos e protegemos suas informações de acordo com a Lei Geral de Proteção de Dados (LGPD - Lei nº 13.709/2018).
        </p>

        <h2 className="text-xl font-bold text-white">1. Coleta de Dados</h2>
        <p>
          Coletamos informações necessárias para a prestação dos nossos serviços, incluindo: nome, e-mail e dados de perfil social caso você opte por se cadastrar através de serviços de terceiros (Google/Firebase Authentication).
        </p>

        <h2 className="text-xl font-bold text-white">2. Uso das Informações</h2>
        <p>
          Seus dados são utilizados exclusivamente para:
          <ul className="list-disc ml-6 mt-2 space-y-1">
            <li>Gerenciar sua conta e acessos;</li>
            <li>Melhorar a experiência de leitura e navegação na plataforma;</li>
            <li>Enviar comunicações relevantes sobre atualizações da plataforma e livros conforme suas preferências de notificação.</li>
          </ul>
        </p>

        <h2 className="text-xl font-bold text-white">3. Seus Direitos (LGPD)</h2>
        <p>
          Você tem o direito de solicitar, a qualquer momento, o acesso, a retificação, a anonimização ou a exclusão dos seus dados pessoais armazenados em nossos sistemas. Para exercer esses direitos, entre em contato através do nosso e-mail de suporte especificado na seção de ajuda.
        </p>

        <h2 className="text-xl font-bold text-white">4. Segurança dos Dados</h2>
        <p>
          Utilizamos medidas técnicas e administrativas, como criptografia e firewalls, para proteger suas informações contra acesso não autorizado.
        </p>

        <p className="border-t border-[#2D3139] pt-6 mt-8 text-sm text-gray-500">
          Última atualização: 7 de junho de 2026.
        </p>
      </div>
    </div>
  );
}
