import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import './App.css'

type View = 'dashboard' | 'files' | 'admin' | 'discord' | 'login'

type UserRecord = {
  username: string
  password: string
  expiresAt?: number
  spotifyExpiresAt?: number
  optimizationExpiresAt?: number
  welcomeGiftClaimed?: boolean
}

type ReviewRecord = {
  username: string
  message: string
  createdAt: number
}

type PanelStat = {
  label: string
  value: string
  helper?: string
}

const DEFAULT_ADMIN: UserRecord = {
  username: 'ScraytX',
  password: "@GUSTAVO62581606380krl'",
}

const ADMIN_DISPLAY_NAME = 'ScraytX Owner'
const USERS_STORAGE_KEY = 'scraytx-users'
const REVIEWS_STORAGE_KEY = 'scraytx-reviews'
const ADMIN_ACTIVITY_KEY = 'scraytx-admin-activity'
const ADMIN_ACTIVITY_TIMEOUT_MS = 15000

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

const panelStats: PanelStat[] = [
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

function getAccessDraftKey(username: string, product: 'spotify' | 'optimization') {
  return `${username}:${product}`
}

function formatAccessCountdown(remainingMs: number) {
  if (remainingMs <= 0) {
    return 'Acesso expirado'
  }

  return `${Math.floor(remainingMs / (1000 * 60 * 60 * 24))}d ${Math.floor((remainingMs / (1000 * 60 * 60)) % 24)}h ${Math.floor((remainingMs / (1000 * 60)) % 60)}m ${Math.floor((remainingMs / 1000) % 60)}s`
}

function formatAdminAccessStatus(expiresAt: number | undefined, now: number) {
  if (!expiresAt) {
    return 'Sem acesso'
  }

  return formatAccessCountdown(expiresAt - now)
}

function readAdminLastSeen() {
  if (typeof window === 'undefined') {
    return 0
  }

  const raw = window.localStorage.getItem(ADMIN_ACTIVITY_KEY)
  const parsed = Number(raw)

  return Number.isFinite(parsed) ? parsed : 0
}

function readStoredReviews(): ReviewRecord[] {
  if (typeof window === 'undefined') {
    return []
  }

  const raw = window.localStorage.getItem(REVIEWS_STORAGE_KEY)

  if (!raw) {
    return []
  }

  try {
    const parsed = JSON.parse(raw) as ReviewRecord[]

    if (!Array.isArray(parsed)) {
      return []
    }

    return parsed.filter(
      (review) =>
        typeof review?.username === 'string' &&
        typeof review?.message === 'string' &&
        typeof review?.createdAt === 'number',
    )
  } catch {
    return []
  }
}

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

    const safeUsers = parsed
      .filter(
        (user) =>
          typeof user?.username === 'string' && typeof user?.password === 'string',
      )
      .map((user) => {
        const { expiresAt, ...rest } = user

        return {
          ...rest,
          spotifyExpiresAt: user.spotifyExpiresAt ?? expiresAt,
        }
      })

    return safeUsers.some((user) => user.username === DEFAULT_ADMIN.username)
      ? safeUsers
      : [DEFAULT_ADMIN, ...safeUsers]
  } catch {
    return [DEFAULT_ADMIN]
  }
}

function getDisplayName(username: string) {
  return username === DEFAULT_ADMIN.username ? ADMIN_DISPLAY_NAME : username
}

function hasSuperAccess(username: string) {
  return username === DEFAULT_ADMIN.username
}

function App() {
  const [storedUsers, setStoredUsers] = useState<UserRecord[]>(() => [
    DEFAULT_ADMIN,
  ])
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [currentUsername, setCurrentUsername] = useState(DEFAULT_ADMIN.username)
  const [currentView, setCurrentView] = useState<View>('dashboard')
  const [loginError, setLoginError] = useState('')
  const [adminMessage, setAdminMessage] = useState('')
  const [countdownNow, setCountdownNow] = useState(Date.now())
  const [adminLastSeen, setAdminLastSeen] = useState(() => readAdminLastSeen())
  const [accessDaysDrafts, setAccessDaysDrafts] = useState<Record<string, string>>({})
  const [purchaseTarget, setPurchaseTarget] = useState<'spotify' | 'optimization' | null>(null)
  const [welcomePopup, setWelcomePopup] = useState('')
  const [reviews, setReviews] = useState<ReviewRecord[]>([])
  const [showReviewForm, setShowReviewForm] = useState(false)
  const [reviewMessage, setReviewMessage] = useState('')
  const [reviewError, setReviewError] = useState('')
  const [showEmulators, setShowEmulators] = useState(false)
  const [showWindowsIso, setShowWindowsIso] = useState(false)
  const [showHudSensi, setShowHudSensi] = useState(false)
  const [showPackMobilador, setShowPackMobilador] = useState(false)

  useEffect(() => {
    const users = readStoredUsers()
    setStoredUsers(users)
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users))
    setReviews(readStoredReviews())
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

  useEffect(() => {
    const syncAdminActivity = () => {
      setAdminLastSeen(readAdminLastSeen())
    }

    window.addEventListener('storage', syncAdminActivity)

    return () => window.removeEventListener('storage', syncAdminActivity)
  }, [])

  useEffect(() => {
    if (!isLoggedIn || currentUsername !== DEFAULT_ADMIN.username) {
      return
    }

    const updateAdminActivity = () => {
      const now = Date.now()
      window.localStorage.setItem(ADMIN_ACTIVITY_KEY, String(now))
      setAdminLastSeen(now)
    }

    updateAdminActivity()
    const timer = window.setInterval(updateAdminActivity, 5000)

    return () => window.clearInterval(timer)
  }, [isLoggedIn, currentUsername])

  function handleLogout() {
    if (currentUsername === DEFAULT_ADMIN.username) {
      window.localStorage.removeItem(ADMIN_ACTIVITY_KEY)
      setAdminLastSeen(0)
    }

    setIsLoggedIn(false)
    setCurrentView('dashboard')
    setCurrentUsername(DEFAULT_ADMIN.username)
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

    const isFirstGiftLogin =
      matchedUser.username !== DEFAULT_ADMIN.username && !matchedUser.welcomeGiftClaimed
    const bonusExpiresAt = Date.now() + 5 * 24 * 60 * 60 * 1000
    const updatedUsers = isFirstGiftLogin
      ? storedUsers.map((user) =>
          user.username === matchedUser.username
            ? {
                ...user,
                spotifyExpiresAt: Math.max(user.spotifyExpiresAt ?? 0, bonusExpiresAt),
                optimizationExpiresAt: Math.max(
                  user.optimizationExpiresAt ?? 0,
                  bonusExpiresAt,
                ),
                welcomeGiftClaimed: true,
              }
            : user,
        )
      : storedUsers

    if (isFirstGiftLogin) {
      setStoredUsers(updatedUsers)
      window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers))
      setWelcomePopup(
        `Bem-vindo ${matchedUser.username}! Seu primeiro login liberou 5 dias de brinde no painel.`,
      )
    } else {
      setWelcomePopup('')
    }

    setLoginError('')
    setPurchaseTarget(null)
    setCurrentUsername(matchedUser.username)
    setCurrentView('dashboard')
    setIsLoggedIn(true)
  }

  function handleProtectedPurchase() {
    if (isLoggedIn) {
      return
    }

    window.open('https://discord.gg/WvearYF5eC', '_blank', 'noopener,noreferrer')
  }

  function handleSubmitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const message = reviewMessage.trim()

    if (!message) {
      setReviewError('Escreva sua avaliacao antes de enviar.')
      return
    }

    const updatedReviews = [
      {
        username: getDisplayName(currentUsername),
        message,
        createdAt: Date.now(),
      },
      ...reviews,
    ].slice(0, 8)

    setReviews(updatedReviews)
    window.localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(updatedReviews))
    setReviewMessage('')
    setReviewError('')
    setShowReviewForm(false)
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

  function handleSetAccessDays(
    username: string,
    product: 'spotify' | 'optimization',
  ) {
    const draftKey = getAccessDraftKey(username, product)
    const draft = accessDaysDrafts[draftKey] ?? ''
    const days = Number(draft)

    if (!draft || Number.isNaN(days) || days <= 0) {
      setAdminMessage('Digite uma quantidade de dias valida para liberar o acesso.')
      return
    }

    const updatedUsers = storedUsers.map((user) =>
      user.username === username
        ? {
            ...user,
            expiresAt:
              product === 'spotify' ? undefined : user.expiresAt,
            [product === 'spotify' ? 'spotifyExpiresAt' : 'optimizationExpiresAt']:
              Date.now() + days * 24 * 60 * 60 * 1000,
          }
        : user,
    )

    setStoredUsers(updatedUsers)
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers))
    setAccessDaysDrafts((current) => ({ ...current, [draftKey]: '' }))
    setAdminMessage(
      `Acesso de "${username}" para ${product === 'spotify' ? 'spotfy' : 'otimizacao'} atualizado para ${days} dia(s).`,
    )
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

  function handleResetAccess(
    username: string,
    product: 'spotify' | 'optimization',
  ) {
    const updatedUsers = storedUsers.map((user) =>
      user.username === username
        ? {
            ...user,
            expiresAt:
              product === 'spotify' ? undefined : user.expiresAt,
            [product === 'spotify' ? 'spotifyExpiresAt' : 'optimizationExpiresAt']:
              undefined,
          }
        : user,
    )

    setStoredUsers(updatedUsers)
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers))
    setAdminMessage(
      `Tempo de ${product === 'spotify' ? 'spotfy' : 'otimizacao'} do usuario "${username}" foi zerado.`,
    )
  }

  const isAdmin = isLoggedIn && currentUsername === DEFAULT_ADMIN.username
  const currentUser = storedUsers.find((user) => user.username === currentUsername)
  const currentUserHasSuperAccess = hasSuperAccess(currentUsername)
  const spotifyRemainingMs = (currentUser?.spotifyExpiresAt ?? 0) - countdownNow
  const optimizationRemainingMs =
    (currentUser?.optimizationExpiresAt ?? 0) - countdownNow
  const hasSpotifyAccess =
    currentUserHasSuperAccess || Boolean(currentUser?.spotifyExpiresAt)
  const hasOptimizationAccess =
    currentUserHasSuperAccess || Boolean(currentUser?.optimizationExpiresAt)
  const spotifyCountdown = currentUserHasSuperAccess
    ? 'Super Fodastico'
    : formatAccessCountdown(spotifyRemainingMs)
  const optimizationCountdown = currentUserHasSuperAccess
    ? 'Super Fodastico'
    : formatAccessCountdown(optimizationRemainingMs)
  const isAdminOnline = Date.now() - adminLastSeen <= ADMIN_ACTIVITY_TIMEOUT_MS
  const adminStatus = isAdminOnline ? 'online no site' : 'offline no site'
  const adminActivityStat = {
    label: 'admin',
    value: ADMIN_DISPLAY_NAME,
    helper: adminStatus,
  }
  const adminPanelStats = [
    panelStats[0],
    adminActivityStat,
    ...panelStats.slice(1),
  ]
  const userPanelStats = [
    { label: 'Usuarios com acesso', value: String(storedUsers.length) },
    { label: 'Otimizacoes ativas', value: '12' },
    adminActivityStat,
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
                        {user.username === DEFAULT_ADMIN.username
                          ? 'Administrador'
                          : 'Usuario'}
                      </span>
                      <small>
                        {`spotfy: ${
                          hasSuperAccess(user.username)
                            ? 'Super Fodastico'
                            : formatAdminAccessStatus(user.spotifyExpiresAt, countdownNow)
                        }`}
                      </small>
                      <small>
                        {`otimizacao: ${
                          hasSuperAccess(user.username)
                            ? 'Super Fodastico'
                            : formatAdminAccessStatus(
                                user.optimizationExpiresAt,
                                countdownNow,
                              )
                        }`}
                      </small>
                    </div>
                    <div className="user-list__controls">
                      {user.username !== DEFAULT_ADMIN.username ? (
                        <>
                          <input
                            className="days-input"
                            type="number"
                            min="1"
                            placeholder="Dias spotfy"
                            value={
                              accessDaysDrafts[
                                getAccessDraftKey(user.username, 'spotify')
                              ] ?? ''
                            }
                            onChange={(event) =>
                              setAccessDaysDrafts((current) => ({
                                ...current,
                                [getAccessDraftKey(user.username, 'spotify')]:
                                  event.target.value,
                              }))
                            }
                          />
                          <button
                            className="ghost-button revoke-button"
                            type="button"
                            onClick={() =>
                              handleSetAccessDays(user.username, 'spotify')
                            }
                          >
                            Definir spotfy
                          </button>
                          <button
                            className="ghost-button revoke-button"
                            type="button"
                            onClick={() =>
                              handleResetAccess(user.username, 'spotify')
                            }
                          >
                            Zerar spotfy
                          </button>
                          <input
                            className="days-input"
                            type="number"
                            min="1"
                            placeholder="Dias otimizacao"
                            value={
                              accessDaysDrafts[
                                getAccessDraftKey(user.username, 'optimization')
                              ] ?? ''
                            }
                            onChange={(event) =>
                              setAccessDaysDrafts((current) => ({
                                ...current,
                                [getAccessDraftKey(user.username, 'optimization')]:
                                  event.target.value,
                              }))
                            }
                          />
                          <button
                            className="ghost-button revoke-button"
                            type="button"
                            onClick={() =>
                              handleSetAccessDays(user.username, 'optimization')
                            }
                          >
                            Definir otimizacao
                          </button>
                          <button
                            className="ghost-button revoke-button"
                            type="button"
                            onClick={() =>
                              handleResetAccess(user.username, 'optimization')
                            }
                          >
                            Zerar otimizacao
                          </button>
                        </>
                      ) : null}
                      <button
                        className="ghost-button revoke-button"
                        type="button"
                        onClick={() => handleRevokeUser(user.username)}
                        disabled={user.username === DEFAULT_ADMIN.username}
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
                  className="ghost-button files-main-button"
                  type="button"
                  onClick={() => setShowReviewForm(true)}
                >
                  avalie aqui
                </button>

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

        {showReviewForm ? (
          <div className="review-modal" role="dialog" aria-modal="true">
            <div className="review-modal__card">
              <p className="eyebrow">Avaliacao</p>
              <h2>Conte como foi sua experiencia</h2>
              <form className="review-form" onSubmit={handleSubmitReview}>
                <label className="input-group">
                  <span>Sua avaliacao</span>
                  <textarea
                    name="review_message"
                    rows={5}
                    placeholder="Fala como o produto te ajudou..."
                    value={reviewMessage}
                    onChange={(event) => setReviewMessage(event.target.value)}
                  />
                </label>

                {reviewError ? <p className="login-error">{reviewError}</p> : null}

                <div className="review-form__actions">
                  <button className="primary-button" type="submit">
                    Enviar avaliacao
                  </button>
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={() => {
                      setShowReviewForm(false)
                      setReviewError('')
                      setReviewMessage('')
                    }}
                  >
                    Fechar
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : null}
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

  if (!isLoggedIn && currentView === 'login') {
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
            {purchaseTarget === 'spotify'
              ? 'Faca login para comprar ou renovar o acesso do spotfy.'
              : purchaseTarget === 'optimization'
                ? 'Faca login para comprar ou renovar o acesso da otimizacao.'
                : 'Faca login para continuar no painel.'}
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
                <button
                  className="back-link"
                  type="button"
                  onClick={() => {
                    setLoginError('')
                    setPurchaseTarget(null)
                    setCurrentView('dashboard')
                  }}
                >
                  Voltar ao painel
                </button>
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

  {
    return (
      <main className="dashboard-shell">
        {welcomePopup ? (
          <div className="welcome-popup" role="status" aria-live="polite">
            <div className="welcome-popup__confetti" aria-hidden="true">
              <span></span>
              <span></span>
              <span></span>
              <span></span>
              <span></span>
              <span></span>
              <span></span>
              <span></span>
              <span></span>
              <span></span>
              <span></span>
              <span></span>
            </div>
            <div className="welcome-popup__card">
              <p className="eyebrow">Boas-vindas</p>
              <h2>Primeiro login liberado</h2>
              <p>{welcomePopup}</p>
              <button
                className="ghost-button"
                type="button"
                onClick={() => setWelcomePopup('')}
              >
                Fechar
              </button>
            </div>
          </div>
        ) : null}

        <section className="dashboard-hero">
          <div className="dashboard-hero__copy">
            <p className="eyebrow">Scraytx Otimizacoes</p>
            <h1>
              {isLoggedIn
                ? `seja bem vindo ${getDisplayName(currentUsername)}`
                : 'ScraytX Otimizacoes'}
            </h1>
            <p className="showcase-copy">
              Esta cansando da mira tremendo e FPS caindo ne? clica em liberar
              arquivos e seja feliz!
            </p>
          </div>

          <div className="dashboard-user">
            <span className="dashboard-user__status">
              <span className="pulse-dot"></span>
              {isLoggedIn ? 'Sessao ativa' : 'Visitante online'}
            </span>
            <strong>{isLoggedIn ? getDisplayName(currentUsername) : 'Acesso publico'}</strong>
            {isLoggedIn ? (
              <button
                className="primary-button dashboard-action"
                type="button"
                onClick={() => setCurrentView('files')}
              >
                Liberar arquivos
              </button>
            ) : (
              <button
                className="primary-button dashboard-action"
                type="button"
                onClick={() => setCurrentView('login')}
              >
                Fazer login
              </button>
            )}
            {!isAdmin && isLoggedIn ? (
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
            {isLoggedIn ? (
              <button className="ghost-button" type="button" onClick={handleLogout}>
                Sair do painel
              </button>
            ) : null}
          </div>
        </section>

        <section className="dashboard-stats">
          {(isLoggedIn ? (isAdmin ? adminPanelStats : userPanelStats) : userPanelStats).map((item) => (
            <article className="dashboard-stat" key={item.label}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
              {'helper' in item ? <small>{item.helper}</small> : null}
            </article>
          ))}
        </section>

        <section className="dashboard-card reviews-panel">
          <div className="dashboard-card__header">
            <div>
              <p className="eyebrow">Avaliacoes</p>
              <h2>Quem comprou aprovou</h2>
            </div>
            <span className="dashboard-pill">{`${reviews.length} feedbacks`}</span>
          </div>

          <div className="reviews-list">
            {reviews.length ? (
              reviews.map((review) => (
                <article className="review-item" key={`${review.username}-${review.createdAt}`}>
                  <strong>{review.username}</strong>
                  <p>{review.message}</p>
                </article>
              ))
            ) : (
              <article className="review-item">
                <strong>Sem avaliacoes ainda</strong>
                <p>As avaliacoes enviadas em "avalie aqui" vao aparecer para todos aqui.</p>
              </article>
            )}
          </div>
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
              <button
                className="primary-button files-main-button"
                type="button"
                onClick={handleProtectedPurchase}
              >
                {isLoggedIn
                  ? hasSpotifyAccess
                    ? 'renovar acesso'
                    : 'comprar agora'
                  : 'comprar agora'}
              </button>
              <div className="access-timer">
                <span>Relogio de acesso</span>
                <strong>
                  {isLoggedIn && hasSpotifyAccess
                    ? spotifyCountdown
                    : isLoggedIn
                      ? 'Nenhum tempo definido pelo admin'
                      : 'Faca login para ver seu tempo'}
                </strong>
              </div>
            </article>

            <article className="dashboard-card">
              <p className="eyebrow">Otimizacao</p>
              <h2>pack liberado no seu painel</h2>
              <button
                className="primary-button files-main-button"
                type="button"
                onClick={handleProtectedPurchase}
              >
                {isLoggedIn
                  ? hasOptimizationAccess
                    ? 'renovar acesso'
                    : 'comprar agora'
                  : 'comprar agora'}
              </button>
              <div className="access-timer">
                <span>Relogio de acesso</span>
                <strong>
                  {isLoggedIn && hasOptimizationAccess
                    ? optimizationCountdown
                    : isLoggedIn
                      ? 'Nenhum tempo definido pelo admin'
                      : 'Faca login para ver seu tempo'}
                </strong>
              </div>
            </article>
          </section>
        )}
      </main>
    )
  }
}

export default App
