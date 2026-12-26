import { useState } from 'react';
import {
  Users,
  User,
  Gem,
  RefreshCw,
  Search,
  Shield,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Zap,
} from 'lucide-react';
import type { UserProfile, SubscriptionPlanType } from '../types';
import './AdminUsers.css';

type Props = {
  profiles: UserProfile[];
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  update: (uid: string, patch: Partial<UserProfile>) => Promise<boolean>;
  adminId: string;
};
const plans = {
  bronze: 'Bronze',
  silver: 'Prata',
  diamond: 'Diamante',
  ruby: 'Ruby',
};
const currency = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});
const lifetime = '2099-12-31T23:59:59.000Z';
function active(p: UserProfile) {
  return (
    !!p.subscriptionPlan &&
    (!p.subscriptionExpiresAt ||
      Date.parse(p.subscriptionExpiresAt) > Date.now())
  );
}
function localDate(iso: string | null) {
  if (!iso) return '';
  const date = new Date(iso);
  return Number.isNaN(date.valueOf())
    ? ''
    : new Date(date.valueOf() - date.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10);
}
function Editor({
  profile: p,
  save,
  busy,
}: {
  profile: UserProfile;
  save: (patch: Partial<UserProfile>) => Promise<void>;
  busy: boolean;
}) {
  const [plan, setPlan] = useState(p.subscriptionPlan);
  const [badge, setBadge] = useState(p.customBadge);
  const initialDate = localDate(p.subscriptionExpiresAt);
  const [date, setDate] = useState(initialDate);
  const [balance, setBalance] = useState(String(p.walletBalance ?? 0));
  const [boosts, setBoosts] = useState(String(p.availableBoostsCount ?? 0));
  const options = Object.entries(plans).map(([key, label]) => (
    <option key={key} value={key}>
      {label}
    </option>
  ));
  function changePlan(value: SubscriptionPlanType) {
    setPlan(value);
    setBadge(value);
    if (value && !date) {
      const d = new Date();
      d.setDate(d.getDate() + 30);
      setDate(localDate(d.toISOString()));
    }
  }
  const patch: Partial<UserProfile> = {};
  if (plan !== p.subscriptionPlan) patch.subscriptionPlan = plan;
  if (badge !== p.customBadge) patch.customBadge = badge;
  if (!plan && p.subscriptionPlan) patch.subscriptionExpiresAt = null;
  else if (plan && date && date !== initialDate)
    patch.subscriptionExpiresAt = new Date(
      date + 'T23:59:59.999',
    ).toISOString();
  if (Number(balance) !== (p.walletBalance ?? 0))
    patch.walletBalance = Number(balance);
  if (Number(boosts) !== (p.availableBoostsCount ?? 0))
    patch.availableBoostsCount = Number(boosts);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy && Object.keys(patch).length) void save(patch);
      }}
    >
      <fieldset disabled={busy}>
        <div className="crm-fields">
          <label>
            Plano
            <select
              value={plan || ''}
              onChange={(e) =>
                changePlan((e.target.value as SubscriptionPlanType) || null)
              }
            >
              <option value="">Padrão</option>
              {options}
            </select>
          </label>
          <label>
            Carteira (R$)
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
            />
          </label>
          <label>
            Impulsos
            <input
              required
              type="number"
              min="0"
              step="1"
              value={boosts}
              onChange={(e) => setBoosts(e.target.value)}
            />
          </label>
          <label>
            Vencimento
            <input
              type="date"
              disabled={!plan}
              required={
                !!plan && !!(initialDate || plan !== p.subscriptionPlan)
              }
              value={plan ? date : ''}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
        </div>
        <div className="crm-actions">
          <details>
            <summary>Distintivo e identificação</summary>
            <p>
              {p.email || 'E-mail indisponível'} · {p.id}
            </p>
            <label>
              Distintivo
              <select
                value={badge || ''}
                onChange={(e) =>
                  setBadge((e.target.value as SubscriptionPlanType) || null)
                }
              >
                <option value="">Sem distintivo</option>
                {options}
              </select>
            </label>
          </details>
          <button
            type="button"
            className="crm-gold"
            onClick={() => {
              changePlan('diamond');
              setDate(localDate(lifetime));
            }}
          >
            <Gem />
            Conceder Diamante vitalício
          </button>
          <button className="crm-save" disabled={!Object.keys(patch).length}>
            {busy ? 'Salvando…' : 'Salvar alterações'}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

export default function AdminUsers({
  profiles,
  loading,
  error,
  refresh,
  update,
  adminId,
}: Props) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(0);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState('');
  const [busy, setBusy] = useState(false);
  const premium = profiles.filter(active).length;
  const term = query.trim().toLowerCase();
  const rows = profiles.filter(
    (p) =>
      (!filter || active(p) === (filter === 1)) &&
      [p.displayName, p.email, p.id].some((s) =>
        s?.toLowerCase().includes(term),
      ),
  );
  const last = Math.max(0, Math.ceil(rows.length / 10) - 1);
  const current = Math.min(page, last);
  const locked = busy || loading;
  async function save(id: string, patch: Partial<UserProfile>) {
    if (locked) return;
    setBusy(true);
    try {
      if (await update(id, patch)) setOpen('');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="rb-crm" id="unified-users">
      <div className="crm-head">
        <div>
          <small>
            <span>Painel Admin</span>　/　CRM Usuários
          </small>
          <h2>Gerenciamento de usuários</h2>
          <p>Administre contas e benefícios do ReaderBook.</p>
        </div>
        <div className="crm-tools">
          <button
            disabled={locked}
            onClick={() => {
              setOpen('');
              void refresh();
            }}
          >
            <RefreshCw />
            Atualizar lista
          </button>
          <details className="crm-menu">
            <summary>
              <Shield color="#cbb26a" />
              Privilégios administrativos
              <ChevronDown />
            </summary>
            <button
              disabled={locked}
              onClick={(e) => {
                e.currentTarget.closest('details')?.removeAttribute('open');
                if (
                  confirm(
                    'Ativar Diamante vitalício na sua conta e definir o saldo em R$ 1.000,00 e os impulsos em 99?',
                  )
                )
                  void save(adminId, {
                    subscriptionPlan: 'diamond',
                    customBadge: 'diamond',
                    subscriptionExpiresAt: lifetime,
                    walletBalance: 1000,
                    availableBoostsCount: 99,
                  });
              }}
            >
              Ativar Diamante na minha conta
            </button>
          </details>
        </div>
      </div>
      <div className="crm-stats">
        <div>
          <Users />
          <div>
            <b>{profiles.length} Usuários</b>
            <p>Total de contas no sistema</p>
          </div>
        </div>
        <div>
          <Gem />
          <div>
            <b>{premium} Premium</b>
            <p>Contas com assinatura ativa</p>
          </div>
        </div>
        <div>
          <User />
          <div>
            <b>{profiles.length - premium} Padrão</b>
            <p>Sem assinatura ativa</p>
          </div>
        </div>
        <div>
          <div className="grow">
            <strong>Recursos do servidor · exemplo</strong>
            <label>
              Disco
              <progress max="100" value="62" />
              62%
            </label>
            <label>
              Tráfego
              <progress max="100" value="37" />
              37%
            </label>
          </div>
        </div>
      </div>
      <div className="crm-list">
        <div className="crm-bar">
          <div>
            {['Todos', 'Premium', 'Padrão'].map((label, i) => (
              <button
                key={label}
                disabled={locked}
                aria-pressed={filter === i}
                onClick={() => {
                  setFilter(i);
                  setPage(0);
                  setOpen('');
                }}
              >
                {label} (
                {[profiles.length, premium, profiles.length - premium][i]})
              </button>
            ))}
          </div>
          <label>
            <Search />
            <input
              type="search"
              disabled={locked}
              aria-label="Buscar usuários"
              placeholder="Buscar por nome, e-mail ou ID…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
                setOpen('');
              }}
            />
          </label>
        </div>
        {loading || error || !rows.length ? (
          <p className="p-6 text-center" role="status">
            {loading
              ? 'Carregando usuários…'
              : error || 'Nenhum usuário encontrado.'}
          </p>
        ) : (
          rows.slice(current * 10, current * 10 + 10).map((p) => {
            const name = p.displayName || 'Sem nome';
            const expanded = open === p.id;
            const due = p.subscriptionExpiresAt;
            return (
              <article key={p.id}>
                <div className="crm-row">
                  <div className="crm-person">
                    <span>{name[0].toUpperCase()}</span>
                    <div>
                      <strong>{name}</strong>
                      <p>{p.email || 'E-mail indisponível'}</p>
                      <p>{p.id === adminId ? 'Super admin' : 'Leitor'}</p>
                    </div>
                  </div>
                  <div>
                    <p>Assinatura</p>
                    <span className="crm-tag" data-tier={p.subscriptionPlan}>
                      {p.subscriptionPlan
                        ? plans[p.subscriptionPlan]
                        : 'Padrão'}
                    </span>
                  </div>
                  <div>
                    <p>Carteira</p>
                    <strong>{currency.format(p.walletBalance ?? 0)}</strong>
                  </div>
                  <div>
                    <p>Impulsos</p>
                    <strong>
                      <Zap />
                      {p.availableBoostsCount ?? 0}
                    </strong>
                  </div>
                  <div>
                    <p>Vencimento</p>
                    <strong>
                      {!p.subscriptionPlan
                        ? 'Sem assinatura'
                        : due?.startsWith('2099')
                          ? 'Vitalício'
                          : due
                            ? new Date(due).toLocaleDateString('pt-BR')
                            : 'Sem prazo'}
                    </strong>
                  </div>
                  <button
                    disabled={locked}
                    aria-expanded={expanded}
                    aria-label={'Gerenciar ' + name}
                    onClick={() => setOpen(expanded ? '' : p.id)}
                  >
                    Gerenciar
                    <ChevronDown />
                  </button>
                </div>
                {expanded && (
                  <Editor
                    profile={p}
                    busy={busy}
                    save={(patch) => save(p.id, patch)}
                  />
                )}
              </article>
            );
          })
        )}
        <div className="crm-foot">
          <span>
            {rows.length} {rows.length === 1 ? 'usuário' : 'usuários'}
          </span>
          <button
            aria-label="Anterior"
            disabled={locked || !current}
            onClick={() => {
              setPage(current - 1);
              setOpen('');
            }}
          >
            <ChevronLeft />
          </button>
          <b>{current + 1}</b>
          <button
            aria-label="Próxima"
            disabled={locked || current === last}
            onClick={() => {
              setPage(current + 1);
              setOpen('');
            }}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
    </section>
  );
}
