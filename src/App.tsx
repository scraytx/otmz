import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import './App.css'

type View = 'dashboard' | 'files' | 'admin' | 'discord'

type UserRecord = {
  username: string
  password: string
  expiresAt?: number
}

const DEFAULT_ADMIN: UserRecord = {
  username: 'scrayt',
  password: 'scrayt',
}

const USERS_STORAGE_KEY = 'scraytx-users'

const quickActions = [
  'Login com checkpoint rapido',
  'Sincronizacao segura em nuvem',
  'Eventos e drops da temporada',
]

const squads = [
  { label: 'Rank atual', value: 'Diamond II' },
  { label: 'Esquadrao online', value: '08 players' },
  { label: 'Ping medio', value: '12 ms' },
]

const panelStats = [
  { label: 'Otimizacoes ativas', value: '12' },
  { label: 'Perfis liberados', value: '37' },
  { label: 'Fila de suporte', value: '03' },
  { label: 'Boost medio', value: '+24%' },
]

const panelCards = [
  {
    title: 'Entrega Discord',
    text: 'Libere cargos, envie instrucoes e acompanhe quem recebeu acesso.',
  },
  {
    title: 'Fila de pedidos',
    text: 'Visualize pagamentos pendentes e quem ja pode entrar na area VIP.',
  },
  {
    title: 'Pacotes premium',
    text: 'Organize presets por jogo, versao e nivel de otimizacao.',
  },
]

function readStoredUsers(): UserRecord[] {
  if (typeof window === 'undefined') {
    return [DEFAULT_ADMIN]
  }

  const raw = window.localStorage.getItem(USERS_STORAGE_KEY)

  if (!raw) {
    return [DEFAULT_ADMIN]
  }

  try {
    const parsed = JSON.parse(raw) as UserRecord[]

    if (!Array.isArray(parsed)) {
      return [DEFAULT_ADMIN]
    }

    const safeUsers = parsed.filter(
      (user) =>
        typeof user?.username === 'string' && typeof user?.password === 'string',
    )

    return safeUsers.some((user) => user.username === DEFAULT_ADMIN.username)
      ? safeUsers
      : [DEFAULT_ADMIN, ...safeUsers]
  } catch {
    return [DEFAULT_ADMIN]
  }
}

function App() {
  const [storedUsers, setStoredUsers] = useState<UserRecord[]>(() => [
    DEFAULT_ADMIN,
  ])
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [playerName, setPlayerName] = useState('ScraytX')
  const [currentUsername, setCurrentUsername] = useState('scrayt')
  const [currentView, setCurrentView] = useState<View>('dashboard')
  const [loginError, setLoginError] = useState('')
  const [adminMessage, setAdminMessage] = useState('')
  const [countdownNow, setCountdownNow] = useState(Date.now())
  const [accessDaysDrafts, setAccessDaysDrafts] = useState<Record<string, string>>({})
  const [showEmulators, setShowEmulators] = useState(false)
  const [showWindowsIso, setShowWindowsIso] = useState(false)
  const [showHudSensi, setShowHudSensi] = useState(false)
  const [showPackMobilador, setShowPackMobilador] = useState(false)

  useEffect(() => {
    const users = readStoredUsers()
    setStoredUsers(users)
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users))
  }, [])

  useEffect(() => {
    if (!isLoggedIn) {
      return
    }

    const timer = window.setInterval(() => {
      setCountdownNow(Date.now())
    }, 1000)

    return () => window.clearInterval(timer)
  }, [isLoggedIn])

  function handleLogout() {
    setIsLoggedIn(false)
    setCurrentView('dashboard')
    setPlayerName('ScraytX')
    setCurrentUsername('scrayt')
    setAdminMessage('')
  }

  function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const formData = new FormData(event.currentTarget)
    const player = String(formData.get('player') || '')
      .trim()
      .toLowerCase()
    const password = String(formData.get('password') || '').trim()

    const matchedUser = storedUsers.find(
      (user) => user.username.toLowerCase() === player && user.password === password,
    )

    if (!matchedUser) {
      setLoginError('Login ou senha incorretos.')
      return
    }

    setLoginError('')
    setCurrentUsername(matchedUser.username)
    setPlayerName(matchedUser.username === 'scrayt' ? 'ScraytX' : matchedUser.username)
    setCurrentView('dashboard')
    setIsLoggedIn(true)
  }

  function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const formData = new FormData(event.currentTarget)
    const username = String(formData.get('new_username') || '')
      .trim()
      .toLowerCase()
    const password = String(formData.get('new_password') || '').trim()

    if (!username || !password) {
      setAdminMessage('Preencha usuario e senha para criar um novo acesso.')
      return
    }

    if (storedUsers.some((user) => user.username.toLowerCase() === username)) {
      setAdminMessage('Esse usuario ja existe.')
      return
    }

    const updatedUsers = [...storedUsers, { username, password }]
    setStoredUsers(updatedUsers)
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers))
    setAdminMessage(`Usuario "${username}" criado com sucesso.`)
    event.currentTarget.reset()
  }

  function handleSetAccessDays(username: string) {
    const draft = accessDaysDrafts[username] ?? ''
    const days = Number(draft)

    if (!draft || Number.isNaN(days) || days <= 0) {
      setAdminMessage('Digite uma quantidade de dias valida para liberar o acesso.')
      return
    }

    const updatedUsers = storedUsers.map((user) =>
      user.username === username
        ? { ...user, expiresAt: Date.now() + days * 24 * 60 * 60 * 1000 }
        : user,
    )

    setStoredUsers(updatedUsers)
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers))
    setAdminMessage(`Acesso de "${username}" atualizado para ${days} dia(s).`)
  }

  function handleRevokeUser(username: string) {
    if (username === DEFAULT_ADMIN.username) {
      setAdminMessage('O usuario administrador principal nao pode ser removido.')
      return
    }

    const updatedUsers = storedUsers.filter((user) => user.username !== username)
    setStoredUsers(updatedUsers)
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers))
    setAdminMessage(`Acesso do usuario "${username}" foi cortado.`)
  }

  const isAdmin = playerName === 'ScraytX'
  const currentUser = storedUsers.find((user) => user.username === currentUsername)
  const remainingMs = (currentUser?.expiresAt ?? 0) - countdownNow
  const hasActiveAccessTimer = Boolean(currentUser?.expiresAt)
  const accessCountdown =
    remainingMs > 0
      ? `${Math.floor(remainingMs / (1000 * 60 * 60 * 24))}d ${Math.floor((remainingMs / (1000 * 60 * 60)) % 24)}h ${Math.floor((remainingMs / (1000 * 60)) % 60)}m ${Math.floor((remainingMs / 1000) % 60)}s`
      : 'Acesso expirado'
  const userPanelStats = [
    { label: 'Usuarios com acesso', value: String(storedUsers.length) },
    { label: 'Otimizacoes ativas', value: '12' },
  ]

  if (isLoggedIn && currentView === 'admin' && isAdmin) {
    return (
      <main className="dashboard-shell">
        <section className="files-page">
          <div className="files-page__header">
            <div>
              <p className="eyebrow">Area restrita</p>
              <h1>Painel admin</h1>
              <div className="social-links">
                <a
                  className="ghost-button social-support-button"
                  href="https://instagram.com/scraytzin"
                  target="_blank"
                  rel="noreferrer"
                >
                  Instagram
                </a>
                <a
                  className="ghost-button social-support-button"
                  href="https://www.tiktok.com/@igqzy"
                  target="_blank"
                  rel="noreferrer"
                >
                  TikTok
                </a>
                <a
                  className="ghost-button social-support-button"
                  href="mailto:scraytbotzin@gmail.com"
                >
                  Suporte
                </a>
              </div>
            </div>

            <div className="files-page__actions">
              <button
                className="ghost-button"
                type="button"
                onClick={() => setCurrentView('dashboard')}
              >
                Voltar ao painel
              </button>
              <button className="ghost-button" type="button" onClick={handleLogout}>
                Sair
              </button>
            </div>
          </div>

          <section className="files-placeholder">
            <article className="dashboard-card">
              <p className="eyebrow">Novo acesso</p>
              <h2>Criar usuarios</h2>
              <form className="admin-form" onSubmit={handleCreateUser}>
                <label className="input-group">
                  <span>Usuario</span>
                  <input
                    type="text"
                    name="new_username"
                    placeholder="Digite o nome do novo usuario"
                  />
                </label>

                <label className="input-group">
                  <span>Senha</span>
                  <input
                    type="text"
                    name="new_password"
                    placeholder="Digite a senha do novo usuario"
                  />
                </label>

                <button className="primary-button files-main-button" type="submit">
                  Criar novo usuario
                </button>
              </form>

              {adminMessage ? <p className="login-error">{adminMessage}</p> : null}
            </article>

            <article className="dashboard-card">
              <p className="eyebrow">Usuarios cadastrados</p>
              <h2>Acessos liberados</h2>
              <div className="user-list">
                {storedUsers.map((user) => (
                  <div className="user-list__item" key={user.username}>
                    <div className="user-list__info">
                      <strong>{user.username}</strong>
                      <span>
                        {user.username === 'scrayt' ? 'Administrador' : 'Usuario'}
                      </span>
                    </div>
                    <div className="user-list__controls">
                      {user.username !== 'scrayt' ? (
                        <>
                          <input
                            className="days-input"
                            type="number"
                            min="1"
                            placeholder="Dias"
                            value={accessDaysDrafts[user.username] ?? ''}
                            onChange={(event) =>
                              setAccessDaysDrafts((current) => ({
                                ...current,
                                [user.username]: event.target.value,
                              }))
                            }
                          />
                          <button
                            className="ghost-button revoke-button"
                            type="button"
                            onClick={() => handleSetAccessDays(user.username)}
                          >
                            Definir dias
                          </button>
                        </>
                      ) : null}
                      <button
                        className="ghost-button revoke-button"
                        type="button"
                        onClick={() => handleRevokeUser(user.username)}
                        disabled={user.username === 'scrayt'}
                      >
                        Cortar acesso
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </article>
          </section>
        </section>
      </main>
    )
  }

  if (isLoggedIn && currentView === 'files') {
    return (
      <main className="dashboard-shell">
        <section className="files-page">
          <div className="files-page__header">
            <div>
              <p className="eyebrow">Area de arquivos</p>
              <h1>Liberar arquivos</h1>
              <div className="social-links">
                <a
                  className="ghost-button social-support-button"
                  href="https://instagram.com/scraytzin"
                  target="_blank"
                  rel="noreferrer"
                >
                  Instagram
                </a>
                <a
                  className="ghost-button social-support-button"
                  href="https://www.tiktok.com/@igqzy"
                  target="_blank"
                  rel="noreferrer"
                >
                  TikTok
                </a>
                <a
                  className="ghost-button social-support-button"
                  href="mailto:scraytbotzin@gmail.com"
                >
                  Suporte
                </a>
              </div>
            </div>

            <div className="files-page__actions">
              <button
                className="ghost-button"
                type="button"
                onClick={() => setCurrentView('dashboard')}
              >
                Voltar ao painel
              </button>
              <button className="ghost-button" type="button" onClick={handleLogout}>
                Sair
              </button>
            </div>
          </div>

          <section className="files-placeholder">
              <article className="dashboard-card">
                <p className="eyebrow">Configuracao</p>
                <h2>Downloads</h2>
                <p>
                  Os melhores arquivos do cenarios estao aqui.
                </p>

              <div className="files-actions">
                <button
                  className="primary-button files-main-button"
                  type="button"
                  onClick={() => setShowEmulators((value) => !value)}
                >
                  Emuladores
                </button>

                {showEmulators ? (
                  <div className="files-subactions">
                    <button className="ghost-button" type="button">
                      MSI
                    </button>
                    <button className="ghost-button" type="button">
                      BlueStacks
                    </button>
                  </div>
                ) : null}

                <button
                  className="primary-button files-main-button"
                  type="button"
                  onClick={() => setShowWindowsIso((value) => !value)}
                >
                  Windows 10 PRO
                </button>

                {showWindowsIso ? (
                  <div className="files-subactions">
                    <button className="ghost-button" type="button">
                      BAIXAR ISO OFICIAL
                    </button>
                    <button className="ghost-button" type="button">
                      GHOST SPECTRY
                    </button>
                  </div>
                ) : null}

                <button
                  className="primary-button files-main-button"
                  type="button"
                  onClick={() => setShowHudSensi((value) => !value)}
                >
                  HUD E SENSI
                </button>

                {showHudSensi ? (
                  <div className="files-subactions">
                    <button className="ghost-button" type="button">
                      HUD EMULADOR
                    </button>
                    <button className="ghost-button" type="button">
                      HUD FF
                    </button>
                  </div>
                ) : null}

                <button
                  className="primary-button files-main-button"
                  type="button"
                  onClick={() => setShowPackMobilador((value) => !value)}
                >
                  PACK MOBILADOR
                </button>

                {showPackMobilador ? (
                  <div className="files-subactions">
                    <button className="ghost-button" type="button">
                      REFERENCIAS
                    </button>
                    <button className="ghost-button" type="button">
                      PACK MOBILA
                    </button>
                  </div>
                ) : null}
              </div>
            </article>

            <article className="dashboard-card">
              <p className="eyebrow">SETUP SCRAYTX</p>
              <h2>PC SPECS</h2>
              <p>Ryzen 7 5700x3d</p>
              <p>16 GB ram Fury Beast</p>
              <p>NVIDIA GeForce RTX 5090 MSI</p>
              <p>4 TB SSD NVME</p>
              <p>1 TB SATA SSD</p>
              <p>1 TB HD SATA</p>
              <p className="eyebrow">Perifericos</p>
              <p>AKKO FUN 60 PRO</p>
              <p>Attack Shark x3 pro</p>
              <p>KZ AS 16 PRO X</p>
              <p className="eyebrow">Monitores</p>
              <p>Principal: AOC 165Hz</p>
              <p>Secundario: Samsung 75Hz</p>
            </article>
          </section>
        </section>
      </main>
    )
  }

  if (isLoggedIn && currentView === 'discord') {
    return (
      <main className="dashboard-shell">
        <section className="files-page">
          <div className="files-page__header">
            <div>
              <p className="eyebrow">Solicitacao</p>
              <h1>Solicitar set discord</h1>
              <p className="showcase-copy">
                Entre em contato pelo suporte para solicitar seu set no Discord.
              </p>
            </div>

            <div className="files-page__actions">
              <button
                className="ghost-button"
                type="button"
                onClick={() => setCurrentView('dashboard')}
              >
                Voltar ao painel
              </button>
              <a className="ghost-button" href="mailto:scraytbotzin@gmail.com">
                Abrir suporte
              </a>
            </div>
          </div>

          <section className="files-placeholder">
            <article className="dashboard-card">
              <p className="eyebrow">Pedido</p>
              <h2>Canal de suporte</h2>
              <p>
                Envie sua solicitacao para <strong>scraytbotzin@gmail.com</strong>{' '}
                com o usuario usado no painel para agilizar a liberacao.
              </p>
            </article>

            <article className="dashboard-card">
              <p className="eyebrow">Status</p>
              <h2>Atendimento</h2>
              <p>Solicitacoes respondidas conforme disponibilidade no suporte.</p>
            </article>
          </section>
        </section>
      </main>
    )
  }

  if (isLoggedIn) {
    return (
      <main className="dashboard-shell">
        <section className="dashboard-hero">
          <div className="dashboard-hero__copy">
            <p className="eyebrow">Scraytx Otimizacoes</p>
            <h1>
              {isAdmin
                ? `Painel interno liberado para ${playerName}.`
                : 'Painel interno liberado para teste.'}
            </h1>
            <p className="showcase-copy">
              Controle acessos, acompanhe pedidos e gerencie a entrega das
              otimizacoes em um unico lugar.
            </p>
          </div>

          <div className="dashboard-user">
            <span className="dashboard-user__status">
              <span className="pulse-dot"></span>
              Sessao ativa
            </span>
            <strong>{playerName}</strong>
            <button
              className="primary-button dashboard-action"
              type="button"
              onClick={() => setCurrentView('files')}
            >
              Liberar arquivos
            </button>
            {!isAdmin ? (
              <button
                className="primary-button dashboard-action"
                type="button"
                onClick={() => setCurrentView('discord')}
              >
                Solicitar set discord
              </button>
            ) : null}
            {isAdmin ? (
              <button
                className="primary-button dashboard-action"
                type="button"
                onClick={() => setCurrentView('admin')}
              >
                Painel admin
              </button>
            ) : null}
            <button className="ghost-button" type="button" onClick={handleLogout}>
              Sair do painel
            </button>
          </div>
        </section>

        <section className="dashboard-stats">
          {(isAdmin ? panelStats : userPanelStats).map((item) => (
            <article className="dashboard-stat" key={item.label}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </article>
          ))}
        </section>

        {isAdmin ? (
          <section className="dashboard-grid">
            <div className="dashboard-card dashboard-card--wide">
              <div className="dashboard-card__header">
                <div>
                  <p className="eyebrow">Controle central</p>
                  <h2>Visao geral do painel</h2>
                </div>
                <span className="dashboard-pill">Online agora</span>
              </div>

              <div className="dashboard-feed">
                <div className="feed-item">
                  <strong>Novo pedido aprovado</strong>
                  <p>Conta liberada para entrega imediata via Discord.</p>
                </div>
                <div className="feed-item">
                  <strong>Suporte em andamento</strong>
                  <p>Cliente aguardando confirmacao final da configuracao.</p>
                </div>
                <div className="feed-item">
                  <strong>Atualizacao de preset</strong>
                  <p>Nova versao do pacote competitivo pronta para envio.</p>
                </div>
              </div>
            </div>

            {panelCards.map((card) => (
              <article className="dashboard-card" key={card.title}>
                <p className="eyebrow">Modulo</p>
                <h2>{card.title}</h2>
                <p>{card.text}</p>
              </article>
            ))}
          </section>
        ) : (
          <section className="dashboard-grid dashboard-grid--compact">
            <article className="dashboard-card">
              <p className="eyebrow">spotfy</p>
              <h2>acesso garantido e seguro</h2>
              <button className="primary-button files-main-button" type="button">
                comprar agora
              </button>
              <div className="access-timer">
                <span>Relogio de acesso</span>
                <strong>
                  {hasActiveAccessTimer
                    ? accessCountdown
                    : 'Nenhum tempo definido pelo admin'}
                </strong>
              </div>
            </article>
          </section>
        )}
      </main>
    )
  }

  return (
    <main className="login-shell">
      <div className="login-background" aria-hidden="true">
        <span className="bg-flare bg-flare-top"></span>
        <span className="bg-flare bg-flare-bottom"></span>
        <span className="bg-orb bg-orb-left"></span>
        <span className="bg-orb bg-orb-right"></span>
        <span className="bg-horizon"></span>
        <span className="bg-streak bg-streak-one"></span>
        <span className="bg-streak bg-streak-two"></span>
        <span className="bg-grid"></span>
        <div className="weapon-mark">
          <div className="weapon-ak">
            <span className="ak-part ak-stock"></span>
            <span className="ak-part ak-receiver"></span>
            <span className="ak-part ak-barrel"></span>
            <span className="ak-part ak-sight"></span>
            <span className="ak-part ak-magazine"></span>
            <span className="ak-part ak-grip"></span>
          </div>
          <span className="weapon-signature">ScraytX</span>
        </div>
      </div>

      <section className="showcase-panel">
        <p className="eyebrow">Scraytx Otimizacoes</p>
        <h1>Bem-vindo ao melhor painel de otimizacao! Confiavel, rapido e eficaz.</h1>
        <p className="showcase-copy">
          Uma experiencia de login pensada para jogadores: leitura facil,
          feedback visual rapido e uma identidade dark inspirada em menus de
          games competitivos.
        </p>

        <div className="status-card">
          <div className="status-badge">
            <span className="pulse-dot"></span>
            Temporada ativa
          </div>
          <strong>Operacao Neon Eclipse</strong>
          <p>
            Complete missoes, desbloqueie recompensas exclusivas e retorne ao
            seu squad com tudo sincronizado.
          </p>
        </div>

        <div className="squad-grid">
          {squads.map((item) => (
            <article className="squad-card" key={item.label}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </article>
          ))}
        </div>

        <ul className="quick-actions" aria-label="Destaques da plataforma">
          {quickActions.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>

        <p className="developer-tag">Desenvolvido por ScraytX</p>
      </section>

      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-panel__glow" aria-hidden="true"></div>
        <div className="login-panel__content">
          <div className="login-heading">
            <p className="eyebrow">Player Access</p>
            <h2 id="login-title">Fazer login</h2>
            <p>o seu acesso sera liberado no discord apos a compra da otimizacao</p>
          </div>

          <form className="login-form" onSubmit={handleLogin}>
            <label className="input-group">
              <span>Jogador</span>
              <input
                type="text"
                name="player"
                placeholder="Digite seu e-mail ou gamer tag"
              />
            </label>

            <label className="input-group">
              <span>Senha</span>
              <input
                type="password"
                name="password"
                placeholder="Digite sua senha de acesso"
              />
            </label>

            {loginError ? <p className="login-error">{loginError}</p> : null}

            <div className="form-row">
              <label className="checkbox">
                <input type="checkbox" name="remember" defaultChecked />
                <span>Manter sessao ativa</span>
              </label>
              <a href="/">Esqueci minha senha</a>
            </div>

            <button className="primary-button" type="submit">
              Entrar na partida
            </button>

            <div className="divider">
              <span>ou continue com</span>
            </div>

            <div className="alt-actions">
              <button type="button">Steam</button>
              <button type="button">Discord</button>
              <button type="button">Google</button>
            </div>
          </form>

          <p className="signup-link">
            Novo por aqui? <a href="/">Criar conta e iniciar tutorial</a>
          </p>
        </div>
      </section>
    </main>
  )
}

export default App
