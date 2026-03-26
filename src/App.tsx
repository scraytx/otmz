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
  discountCouponClaimed?: boolean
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
  ctaLabel?: string
  ctaHref?: string
  ctaAction?: 'coupon'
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
  'Login com checkpoint rápido',
  'Sincronização segura em nuvem',
  'Eventos e drops da temporada',
]

const squads = [
  { label: 'Rank atual', value: 'Diamond II' },
  { label: 'Esquadrão online', value: '08 jogadores' },
  { label: 'Ping médio', value: '12 ms' },
]

const panelStats: PanelStat[] = [
  { label: 'Produtos entregues', value: '12' },
  { label: 'Perfis liberados', value: '37' },
  { label: 'Fila de suporte', value: '03' },
  { label: 'Boost médio', value: '+24%' },
]

const panelCards = [
  {
    title: 'Entrega Discord',
    text: 'Libere cargos, envie instruções e acompanhe quem recebeu acesso.',
  },
  {
    title: 'Fila de pedidos',
    text: 'Visualize pagamentos pendentes e quem já pode entrar na área VIP.',
  },
  {
    title: 'Pacotes premium',
    text: 'Organize presets por jogo, versão e nível de otimização.',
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

function getDiscountCouponCode(username: string) {
  return `SCRAYT5-${username.slice(0, 4).toUpperCase()}`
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
  const [passwordDrafts, setPasswordDrafts] = useState<Record<string, string>>({})
  const [purchaseTarget, setPurchaseTarget] = useState<'spotify' | 'optimization' | null>(null)
  const [welcomePopup, setWelcomePopup] = useState('')
  const [couponPopup, setCouponPopup] = useState('')
  const [reviews, setReviews] = useState<ReviewRecord[]>([])
  const [showReviewForm, setShowReviewForm] = useState(false)
  const [reviewMessage, setReviewMessage] = useState('')
  const [reviewError, setReviewError] = useState('')
  const [userSearch, setUserSearch] = useState('')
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
        `Bem-vindo, ${matchedUser.username}! Seu primeiro login liberou 5 dias de brinde no painel.`,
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

  function handleCouponRedeem() {
    if (!isLoggedIn) {
      setCurrentView('login')
      return
    }

    if (currentUsername === DEFAULT_ADMIN.username) {
      setCouponPopup('Esse cupom de 5% é exclusivo para novos usuários.')
      return
    }

    if (currentUser?.discountCouponClaimed) {
      setCouponPopup(
        `Você já resgatou seu cupom de 5%: ${getDiscountCouponCode(currentUsername)}.`,
      )
      return
    }

    const updatedUsers = storedUsers.map((user) =>
      user.username === currentUsername
        ? { ...user, discountCouponClaimed: true }
        : user,
    )

    setStoredUsers(updatedUsers)
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers))
    setCouponPopup(
      `Cupom liberado com sucesso: ${getDiscountCouponCode(currentUsername)}. Use para receber 5% de desconto.`,
    )
  }

  function handleSubmitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const message = reviewMessage.trim()

    if (!message) {
      setReviewError('Escreva sua avaliação antes de enviar.')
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

  function handleHideReview(reviewToHide: ReviewRecord) {
    if (currentUsername !== DEFAULT_ADMIN.username) {
      return
    }

    const updatedReviews = reviews.filter(
      (review) =>
        !(
          review.username === reviewToHide.username &&
          review.message === reviewToHide.message &&
          review.createdAt === reviewToHide.createdAt
        ),
    )

    setReviews(updatedReviews)
    window.localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(updatedReviews))
  }

  function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const formData = new FormData(event.currentTarget)
    const username = String(formData.get('new_username') || '')
      .trim()
      .toLowerCase()
    const password = String(formData.get('new_password') || '').trim()

    if (!username || !password) {
      setAdminMessage('Preencha usuário e senha para criar um novo acesso.')
      return
    }

    if (storedUsers.some((user) => user.username.toLowerCase() === username)) {
      setAdminMessage('Esse usuário já existe.')
      return
    }

    const updatedUsers = [...storedUsers, { username, password }]
    setStoredUsers(updatedUsers)
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers))
    setAdminMessage(`Usuário "${username}" criado com sucesso.`)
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
      setAdminMessage('Digite uma quantidade de dias válida para liberar o acesso.')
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
      `Acesso de "${username}" para ${product === 'spotify' ? 'Spotify' : 'otimização'} atualizado para ${days} dia(s).`,
    )
  }

  function handleRevokeUser(username: string) {
    if (username === DEFAULT_ADMIN.username) {
      setAdminMessage('O usuário administrador principal não pode ser removido.')
      return
    }

    const updatedUsers = storedUsers.filter((user) => user.username !== username)
    setStoredUsers(updatedUsers)
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers))
    setAdminMessage(`Acesso do usuário "${username}" foi cortado.`)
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
      `Tempo de ${product === 'spotify' ? 'Spotify' : 'otimização'} do usuário "${username}" foi zerado.`,
    )
  }

  function handleChangePassword(username: string) {
    const nextPassword = (passwordDrafts[username] ?? '').trim()

    if (!nextPassword) {
      setAdminMessage('Digite uma nova senha para alterar o acesso do usuário.')
      return
    }

    const updatedUsers = storedUsers.map((user) =>
      user.username === username ? { ...user, password: nextPassword } : user,
    )

    setStoredUsers(updatedUsers)
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers))
    setPasswordDrafts((current) => ({ ...current, [username]: '' }))
    setAdminMessage(`Senha do usuário "${username}" alterada com sucesso.`)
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
    ? 'Super Fodástico'
    : formatAccessCountdown(spotifyRemainingMs)
  const optimizationCountdown = currentUserHasSuperAccess
    ? 'Super Fodástico'
    : formatAccessCountdown(optimizationRemainingMs)
  const isAdminOnline = Date.now() - adminLastSeen <= ADMIN_ACTIVITY_TIMEOUT_MS
  const adminStatus = isAdminOnline ? 'online no site' : 'offline no site'
  const adminActivityStat: PanelStat = {
    label: 'Admin',
    value: ADMIN_DISPLAY_NAME,
    helper: adminStatus,
    ctaLabel: 'Resgate aqui',
    ctaAction: 'coupon',
  }
  const supportStat: PanelStat = {
    label: 'Suporte',
    value: 'Alguma dúvida?',
    helper: 'Entre em contato',
    ctaLabel: 'Tirar dúvidas',
    ctaHref: 'mailto:scraytbotzin@gmail.com',
  }
  const adminPanelStats: PanelStat[] = [
    panelStats[0],
    adminActivityStat,
    supportStat,
    ...panelStats.slice(1),
  ]
  const userPanelStats: PanelStat[] = [
    { label: 'Clientes', value: String(storedUsers.length) },
    { label: 'Produtos entregues', value: '12' },
    adminActivityStat,
    supportStat,
  ]
  const filteredUsers = storedUsers.filter((user) =>
    user.username.toLowerCase().includes(userSearch.trim().toLowerCase()),
  )

  if (isLoggedIn && currentView === 'admin' && isAdmin) {
    return (
      <main className="dashboard-shell">
        <section className="files-page">
          <div className="files-page__header">
            <div>
              <p className="eyebrow">Área restrita</p>
              <h1>Painel administrativo</h1>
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
              <h2>Criar usuários</h2>
              <form className="admin-form" onSubmit={handleCreateUser}>
                <label className="input-group">
                  <span>Usuário</span>
                  <input
                    type="text"
                    name="new_username"
                    placeholder="Digite o nome do novo usuário"
                  />
                </label>

                <label className="input-group">
                  <span>Senha</span>
                  <input
                    type="text"
                    name="new_password"
                    placeholder="Digite a senha do novo usuário"
                  />
                </label>

                <button className="primary-button files-main-button" type="submit">
                  Criar novo usuário
                </button>
              </form>

              {adminMessage ? <p className="login-error">{adminMessage}</p> : null}
            </article>

            <article className="dashboard-card">
              <p className="eyebrow">Usuários cadastrados</p>
              <h2>Acessos liberados</h2>
              <label className="user-search" aria-label="Pesquisar usuário">
                <span className="user-search__icon">🔎</span>
                <input
                  type="text"
                  placeholder="Pesquisar usuário"
                  value={userSearch}
                  onChange={(event) => setUserSearch(event.target.value)}
                />
              </label>
              <div className="user-list">
                {filteredUsers.map((user) => (
                  <div className="user-list__item" key={user.username}>
                    <div className="user-list__info">
                      <strong>{user.username}</strong>
                      <span>
                        {user.username === DEFAULT_ADMIN.username
                          ? 'Administrador'
                          : 'Usuário'}
                      </span>
                      <small>
                        {`Spotify: ${
                          hasSuperAccess(user.username)
                            ? 'Super Fodástico'
                            : formatAdminAccessStatus(user.spotifyExpiresAt, countdownNow)
                        }`}
                      </small>
                      <small>
                        {`Otimização: ${
                          hasSuperAccess(user.username)
                            ? 'Super Fodástico'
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
                            placeholder="Dias do Spotify"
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
                            Definir Spotify
                          </button>
                          <button
                            className="ghost-button revoke-button"
                            type="button"
                            onClick={() =>
                              handleResetAccess(user.username, 'spotify')
                            }
                          >
                            Zerar Spotify
                          </button>
                          <input
                            className="days-input"
                            type="number"
                            min="1"
                            placeholder="Dias da otimização"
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
                            Definir otimização
                          </button>
                          <button
                            className="ghost-button revoke-button"
                            type="button"
                            onClick={() =>
                              handleResetAccess(user.username, 'optimization')
                            }
                          >
                            Zerar otimização
                          </button>
                          <input
                            className="days-input"
                            type="text"
                            placeholder="Nova senha"
                            value={passwordDrafts[user.username] ?? ''}
                            onChange={(event) =>
                              setPasswordDrafts((current) => ({
                                ...current,
                                [user.username]: event.target.value,
                              }))
                            }
                          />
                          <button
                            className="ghost-button revoke-button"
                            type="button"
                            onClick={() => handleChangePassword(user.username)}
                          >
                            Alterar senha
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
                {!filteredUsers.length ? (
                  <p className="user-list__empty">Nenhum usuário encontrado.</p>
                ) : null}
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
              <p className="eyebrow">Área de arquivos</p>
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
                <p className="eyebrow">Configuração</p>
                <h2>Downloads</h2>
                <p>
                  Os melhores arquivos do cenário estão aqui.
                </p>

              <div className="files-actions">
                <button
                  className="ghost-button files-main-button"
                  type="button"
                  onClick={() => setShowReviewForm(true)}
                >
                  Avalie aqui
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
                      REFERÊNCIAS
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
              <h2>Especificações do PC</h2>
              <p>Ryzen 7 5700X3D</p>
              <p>16 GB de RAM Fury Beast</p>
              <p>NVIDIA GeForce RTX 5090 MSI</p>
              <p>4 TB SSD NVME</p>
              <p>1 TB SATA SSD</p>
              <p>1 TB HD SATA</p>
              <p className="eyebrow">Periféricos</p>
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
              <p className="eyebrow">Avaliação</p>
              <h2>Conte como foi sua experiência</h2>
              <form className="review-form" onSubmit={handleSubmitReview}>
                <label className="input-group">
                  <span>Sua avaliação</span>
                  <textarea
                    name="review_message"
                    rows={5}
                    placeholder="Conte como o produto te ajudou..."
                    value={reviewMessage}
                    onChange={(event) => setReviewMessage(event.target.value)}
                  />
                </label>

                {reviewError ? <p className="login-error">{reviewError}</p> : null}

                <div className="review-form__actions">
                  <button className="primary-button" type="submit">
                    Enviar avaliação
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
              <p className="eyebrow">Solicitação</p>
              <h1>Solicitar set do Discord</h1>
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
                Envie sua solicitação para <strong>scraytbotzin@gmail.com</strong>{' '}
                com o usuário usado no painel para agilizar a liberação.
              </p>
            </article>

            <article className="dashboard-card">
              <p className="eyebrow">Status</p>
              <h2>Atendimento</h2>
              <p>Solicitações respondidas conforme disponibilidade no suporte.</p>
            </article>
          </section>
        </section>
      </main>
    )
  }

  if (!isLoggedIn && currentView === 'login') {
    return (
      <main className="login-shell login-shell--single">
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
          <p className="eyebrow">Scraytx Otimizações</p>
          <h1>Bem-vindo ao melhor painel de otimização! Confiável, rápido e eficaz.</h1>
          <p className="showcase-copy">
            {purchaseTarget === 'spotify'
              ? 'Faça login para comprar ou renovar o acesso do Spotify.'
              : purchaseTarget === 'optimization'
                ? 'Faça login para comprar ou renovar o acesso da otimização.'
                : 'Faça login para continuar no painel.'}
          </p>

          <div className="status-card">
            <div className="status-badge">
              <span className="pulse-dot"></span>
              Temporada ativa
            </div>
            <strong>Operação Neon Eclipse</strong>
            <p>
              Complete missões, desbloqueie recompensas exclusivas e retorne ao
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
              <p className="eyebrow">Acesso do jogador</p>
              <h2 id="login-title">Fazer login</h2>
              <p>Seu acesso será liberado no Discord após a compra da otimização.</p>
            </div>

            <form className="login-form" onSubmit={handleLogin}>
              <label className="input-group">
                <span>Jogador</span>
                <input
                  type="text"
                  name="player"
                  placeholder="Digite seu e-mail ou nome de jogador"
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
                  <span>Manter sessão ativa</span>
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
              Novo por aqui? <a href="/">Criar conta e iniciar o tutorial</a>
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

        {couponPopup ? (
          <div className="coupon-popup" role="status" aria-live="polite">
            <div className="coupon-popup__card">
              <p className="eyebrow">Cupom liberado</p>
              <h2>Resgate concluído</h2>
              <p>{couponPopup}</p>
              <button
                className="ghost-button"
                type="button"
                onClick={() => setCouponPopup('')}
              >
                Fechar
              </button>
            </div>
          </div>
        ) : null}

        <section className="dashboard-hero">
          <div className="dashboard-hero__copy">
            <p className="eyebrow">Scraytx Otimizações</p>
            <h1>
              {isLoggedIn
                ? `Seja bem-vindo, ${getDisplayName(currentUsername)}`
                : 'ScraytX Otimizações'}
            </h1>
            <p className="showcase-copy">
              Cansado da mira tremendo e do FPS despencando nas horas mais
              importantes? 😤 Chega de travamentos, quedas e desvantagem nas
              partidas! Com a minha otimização, seu jogo roda mais liso,
              responsivo e pronto pra competir de verdade ⚡ Mais desempenho,
              mais estabilidade e muito mais controle nas suas jogadas. 👉
              Clique em Comprar agora e sinta a diferença na hora! Seu PC no
              máximo - e você no topo do game 🚀
            </p>
          </div>

          <div className="dashboard-side">
            {!isLoggedIn ? (
              <aside className="dashboard-social-card">
                <span className="dashboard-user__status">Divulgação</span>
                <strong>Redes oficiais</strong>
                <div className="dashboard-social-card__links">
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
                    href="https://instagram.com/scraytzin"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Instagram
                  </a>
                  <a
                    className="ghost-button social-support-button"
                    href="https://www.youtube.com/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    YouTube
                  </a>
                </div>
              </aside>
            ) : null}

          <div className="dashboard-user">
            <span className="dashboard-user__status">
              <span className="pulse-dot"></span>
              {isLoggedIn ? 'Sessão ativa' : 'Visitante online'}
            </span>
            <strong>{isLoggedIn ? getDisplayName(currentUsername) : 'Acesso'}</strong>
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
                Solicitar set do Discord
              </button>
            ) : null}
            {isAdmin ? (
              <button
                className="primary-button dashboard-action"
                type="button"
                onClick={() => setCurrentView('admin')}
              >
                Painel administrativo
              </button>
            ) : null}
            {isLoggedIn ? (
              <button className="ghost-button" type="button" onClick={handleLogout}>
                Sair do painel
              </button>
            ) : null}
          </div>
          </div>
        </section>

        <section className="dashboard-stats">
          {(isLoggedIn ? (isAdmin ? adminPanelStats : userPanelStats) : userPanelStats).map((item) => (
            <article className="dashboard-stat" key={item.label}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
              {'helper' in item ? <small>{item.helper}</small> : null}
              {item.ctaLabel && item.ctaAction === 'coupon' ? (
                <button
                  className="ghost-button dashboard-stat__link"
                  type="button"
                  onClick={handleCouponRedeem}
                >
                  {item.ctaLabel}
                </button>
              ) : null}
              {item.ctaLabel && item.ctaHref ? (
                <a className="ghost-button dashboard-stat__link" href={item.ctaHref}>
                  {item.ctaLabel}
                </a>
              ) : null}
            </article>
          ))}
        </section>

        {isAdmin ? (
          <section className="dashboard-grid">
            <div className="dashboard-card dashboard-card--wide">
              <div className="dashboard-card__header">
                <div>
                  <p className="eyebrow">Controle central</p>
                  <h2>Visão geral do painel</h2>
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
                  <p>Cliente aguardando confirmação final da configuração.</p>
                </div>
                <div className="feed-item">
                  <strong>Atualização de preset</strong>
                  <p>Nova versão do pacote competitivo pronta para envio.</p>
                </div>
              </div>
            </div>

            {panelCards.map((card) => (
              <article className="dashboard-card" key={card.title}>
                <p className="eyebrow">Módulo</p>
                <h2>{card.title}</h2>
                <p>{card.text}</p>
              </article>
            ))}
          </section>
        ) : (
          <section className="dashboard-grid dashboard-grid--compact">
            <article className="dashboard-card">
              <p className="eyebrow">Spotify</p>
              <h2>Acesso garantido e seguro</h2>
              <button
                className="primary-button files-main-button"
                type="button"
                onClick={handleProtectedPurchase}
              >
                {isLoggedIn
                  ? hasSpotifyAccess
                    ? 'Renovar acesso'
                    : 'Comprar agora'
                  : 'Comprar agora'}
              </button>
              <div className="access-timer">
                <span>Relógio de acesso</span>
                <strong>
                  {isLoggedIn && hasSpotifyAccess
                    ? spotifyCountdown
                    : isLoggedIn
                      ? 'Nenhum tempo definido pelo administrador'
                      : 'Faça login para ver seu tempo'}
                </strong>
              </div>
            </article>

            <article className="dashboard-card">
              <p className="eyebrow">Otimização</p>
              <h2>Pack liberado no seu painel</h2>
              <button
                className="primary-button files-main-button"
                type="button"
                onClick={handleProtectedPurchase}
              >
                {isLoggedIn
                  ? hasOptimizationAccess
                    ? 'Renovar acesso'
                    : 'Comprar agora'
                  : 'Comprar agora'}
              </button>
              <div className="access-timer">
                <span>Relógio de acesso</span>
                <strong>
                  {isLoggedIn && hasOptimizationAccess
                    ? optimizationCountdown
                    : isLoggedIn
                      ? 'Nenhum tempo definido pelo administrador'
                      : 'Faça login para ver seu tempo'}
                </strong>
              </div>
            </article>
          </section>
        )}

        <section className="dashboard-card reviews-panel">
          <div className="dashboard-card__header">
            <div>
              <p className="eyebrow">Avaliações</p>
              <h2>Quem comprou aprovou</h2>
            </div>
            <span className="dashboard-pill">{`${reviews.length} feedbacks`}</span>
          </div>

          <div className="reviews-list">
            {reviews.length ? (
              reviews.map((review) => (
                <article className="review-item" key={`${review.username}-${review.createdAt}`}>
                  <div className="review-item__header">
                    <strong>{review.username}</strong>
                    {isAdmin ? (
                      <button
                        className="ghost-button review-item__action"
                        type="button"
                        onClick={() => handleHideReview(review)}
                      >
                        Ocultar feedback
                      </button>
                    ) : null}
                  </div>
                  <p>{review.message}</p>
                </article>
              ))
            ) : (
              <article className="review-item">
                <strong>Sem avaliações ainda</strong>
                <p>As avaliações enviadas em "Avalie aqui" vão aparecer para todos aqui.</p>
              </article>
            )}
          </div>
        </section>
      </main>
    )
  }
}

export default App
