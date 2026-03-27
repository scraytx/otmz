import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import './App.css'

type View = 'dashboard' | 'files' | 'admin' | 'discord' | 'login' | 'about'

type UserRecord = {
  username: string
  password: string
  expiresAt?: number
  spotifyExpiresAt?: number
  optimizationExpiresAt?: number
  firstLoginCompleted?: boolean
  welcomeGiftClaimed?: boolean
  discountCouponClaimed?: boolean
}

type ReviewRecord = {
  username: string
  message: string
  rating: number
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
const FIRST_LOGIN_STORAGE_KEY = 'scraytx-first-login'
const ADMIN_ACTIVITY_KEY = 'scraytx-admin-activity'
const ADMIN_ACTIVITY_TIMEOUT_MS = 15000

const quickActions = [
  'Login com checkpoint rapido',
  'Sincronizacao segura em nuvem',
  'Eventos e drops da temporada',
]

const squads = [
  { label: 'Rank atual', value: 'Diamond II' },
  { label: 'Esquadrao online', value: '08 jogadores' },
  { label: 'Ping medio', value: '12 ms' },
]

const panelStats: PanelStat[] = [
  {
    label: 'Clientes satisfeitos',
    value: '100%',
    helper: '100% seguro, entrega rapida, ajustes precisos',
  },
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

    return parsed.flatMap((review) => {
      if (
        typeof review?.username !== 'string' ||
        typeof review?.message !== 'string' ||
        typeof review?.createdAt !== 'number'
      ) {
        return []
      }

      const rating =
        typeof review.rating === 'number' && review.rating >= 1 && review.rating <= 5
          ? review.rating
          : 5

      return [
        {
          username: review.username,
          message: review.message,
          rating,
          createdAt: review.createdAt,
        },
      ]
    })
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
          firstLoginCompleted:
            user.firstLoginCompleted ?? Boolean(user.welcomeGiftClaimed),
          spotifyExpiresAt: user.spotifyExpiresAt ?? expiresAt,
          optimizationExpiresAt: user.optimizationExpiresAt,
        }
      })

    return safeUsers.some((user) => user.username === DEFAULT_ADMIN.username)
      ? safeUsers
      : [DEFAULT_ADMIN, ...safeUsers]
  } catch {
    return [DEFAULT_ADMIN]
  }
}

function readFirstLoginRegistry(): Record<string, boolean> {
  if (typeof window === 'undefined') {
    return {}
  }

  const raw = window.localStorage.getItem(FIRST_LOGIN_STORAGE_KEY)

  if (!raw) {
    return {}
  }

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const registry: Record<string, boolean> = {}

    Object.entries(parsed).forEach(([username, completed]) => {
      if (typeof username === 'string' && typeof completed === 'boolean') {
        registry[username] = completed
      }
    })

    return registry
  } catch {
    return {}
  }
}

function writeFirstLoginRegistry(registry: Record<string, boolean>) {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(FIRST_LOGIN_STORAGE_KEY, JSON.stringify(registry))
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

function renderRatingStars(rating: number) {
  return '?'.repeat(rating) + '?'.repeat(5 - rating)
}

function renderCreatorSpotlightCard() {
  return (
    <article className="dashboard-card dashboard-card--wide creator-spotlight">
      <div className="creator-spotlight__hero">
        <div className="creator-spotlight__copy">
          <p className="eyebrow">Quem eu sou</p>
          <h2>ScraytX, foco total em performance competitiva</h2>
          <p>
            Eu sou o criador da ScraytX Otimizacoes. Meu trabalho e montar
            configuracoes, packs e ajustes pensados para deixar o jogo mais liso,
            rapido e pronto para o competitivo, sem enrolacao e com suporte direto
            para quem entra no painel.
          </p>
        </div>

        <div className="creator-spotlight__badge">
          <span className="creator-spotlight__badge-label">Creator Hub</span>
          <strong>Prompts do ScraytX</strong>
          <small>
            Criador da Empty.Libre e fundador da Wizard Community.
            Desenvolvedor de orgs, sites, bots e solucoes para a comunidade.
          </small>
        </div>
      </div>

      <div className="creator-spotlight__grid">
        <article className="creator-spotlight__panel">
          <span>Especialidade</span>
          <strong>Otimizacao para FPS e responsividade</strong>
          <p>
            Ajustes para reduzir travamentos, melhorar a fluidez e entregar uma
            sensacao mais limpa durante a gameplay.
          </p>
        </article>

        <article className="creator-spotlight__panel">
          <span>Entrega</span>
          <strong>Arquivos organizados e acesso direto</strong>
          <p>
            Tudo separado por categoria para voce baixar mais rapido e ir direto
            no que precisa.
          </p>
        </article>

        <article className="creator-spotlight__panel">
          <span>Suporte</span>
          <strong>Contato e acompanhamento real</strong>
          <p>
            Se precisar de ajuda, duvidas ou orientacao para aplicar os arquivos,
            o suporte fica disponivel pelos canais oficiais.
          </p>
        </article>
      </div>

      <div className="creator-spotlight__setup">
        <div className="creator-spotlight__setup-header">
          <span>Setup ScraytX</span>
          <strong>Minha maquina e meus perifericos de uso</strong>
        </div>

        <div className="creator-spotlight__specs">
          <article className="creator-spotlight__spec-card">
            <span>PC</span>
            <p>Ryzen 7 5700X3D</p>
            <p>16 GB de RAM Fury Beast</p>
            <p>NVIDIA GeForce RTX 5090 MSI</p>
            <p>4 TB SSD NVMe</p>
            <p>1 TB SSD SATA</p>
            <p>1 TB HD SATA</p>
          </article>

          <article className="creator-spotlight__spec-card">
            <span>Perifericos</span>
            <p>AKKO FUN 60 PRO</p>
            <p>Attack Shark X3 Pro</p>
            <p>KZ AS16 PRO X</p>
          </article>

          <article className="creator-spotlight__spec-card">
            <span>Monitores</span>
            <p>Principal: AOC 165Hz</p>
            <p>Secundario: Samsung 75Hz</p>
          </article>
        </div>
      </div>

      <div className="creator-spotlight__footer">
        <a
          className="primary-button files-main-button social-support-button"
          href="https://instagram.com/scraytzin"
          target="_blank"
          rel="noreferrer"
        >
          Instagram
        </a>
        <a
          className="primary-button files-main-button social-support-button"
          href="https://www.tiktok.com/@igqzy"
          target="_blank"
          rel="noreferrer"
        >
          TikTok
        </a>
        <a
          className="primary-button files-main-button social-support-button"
          href="mailto:scraytbotzin@gmail.com"
        >
          Falar no suporte
        </a>
      </div>
    </article>
  )
}

function App() {
  const [storedUsers, setStoredUsers] = useState<UserRecord[]>(() => [DEFAULT_ADMIN])
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [currentUsername, setCurrentUsername] = useState(DEFAULT_ADMIN.username)
  const [currentView, setCurrentView] = useState<View>('dashboard')
  const [loginError, setLoginError] = useState('')
  const [adminMessage, setAdminMessage] = useState('')
  const [countdownNow, setCountdownNow] = useState(Date.now())
  const [adminLastSeen, setAdminLastSeen] = useState(() => readAdminLastSeen())
  const [accessDaysDrafts, setAccessDaysDrafts] = useState<Record<string, string>>({})
  const [passwordDrafts, setPasswordDrafts] = useState<Record<string, string>>({})
  const [purchaseTarget, setPurchaseTarget] = useState<'spotify' | 'optimization' | null>(
    null,
  )
  const [welcomePopup, setWelcomePopup] = useState('')
  const [couponPopup, setCouponPopup] = useState('')
  const [reviews, setReviews] = useState<ReviewRecord[]>([])
  const [showReviewForm, setShowReviewForm] = useState(false)
  const [reviewMessage, setReviewMessage] = useState('')
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewError, setReviewError] = useState('')
  const [userSearch, setUserSearch] = useState('')
  const [showEmulators, setShowEmulators] = useState(false)
  const [showWindowsIso, setShowWindowsIso] = useState(false)
  const [showHudSensi, setShowHudSensi] = useState(false)
  const [showPackMobilador, setShowPackMobilador] = useState(false)

  useEffect(() => {
    const users = readStoredUsers()
    const firstLoginRegistry = readFirstLoginRegistry()
    const syncedFirstLoginRegistry = users.reduce<Record<string, boolean>>(
      (registry, user) => {
        if (
          user.username !== DEFAULT_ADMIN.username &&
          (firstLoginRegistry[user.username] ||
            user.firstLoginCompleted ||
            user.welcomeGiftClaimed)
        ) {
          registry[user.username] = true
        }

        return registry
      },
      {},
    )

    setStoredUsers(users)
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users))
    writeFirstLoginRegistry(syncedFirstLoginRegistry)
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
    setLoginError('')
    setPurchaseTarget(null)
  }

  function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const formData = new FormData(event.currentTarget)
    const player = String(formData.get('player') || '')
      .trim()
      .toLowerCase()
    const password = String(formData.get('password') || '').trim()
    const latestUsers = readStoredUsers()
    const firstLoginRegistry = readFirstLoginRegistry()

    const matchedUser = latestUsers.find(
      (user) => user.username.toLowerCase() === player && user.password === password,
    )

    if (!matchedUser) {
      setLoginError('Login ou senha incorretos.')
      return
    }

    const isFirstGiftLogin =
      matchedUser.username !== DEFAULT_ADMIN.username &&
      !firstLoginRegistry[matchedUser.username] &&
      !matchedUser.firstLoginCompleted &&
      !matchedUser.welcomeGiftClaimed

    const bonusExpiresAt = Date.now() + 5 * 24 * 60 * 60 * 1000
    const updatedUsers = isFirstGiftLogin
      ? latestUsers.map((user) =>
          user.username === matchedUser.username
            ? {
                ...user,
                optimizationExpiresAt: Math.max(
                  user.optimizationExpiresAt ?? 0,
                  bonusExpiresAt,
                ),
                firstLoginCompleted: true,
                welcomeGiftClaimed: true,
              }
            : user,
        )
      : latestUsers

    setStoredUsers(updatedUsers)

    if (isFirstGiftLogin) {
      window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers))
      const updatedFirstLoginRegistry: Record<string, boolean> = {
        ...firstLoginRegistry,
        [matchedUser.username]: true,
      }
      writeFirstLoginRegistry(updatedFirstLoginRegistry)
      setWelcomePopup(
        `Bem-vindo, ${matchedUser.username}! Seu primeiro login liberou 5 dias de brinde na otimizacao.`,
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

  function handleProtectedPurchase(target: 'spotify' | 'optimization') {
    if (isLoggedIn) {
      window.open('https://discord.gg/WvearYF5eC', '_blank', 'noopener,noreferrer')
      return
    }

    setPurchaseTarget(target)
    setCurrentView('login')
  }

  function handleCouponRedeem() {
    if (!isLoggedIn) {
      setCurrentView('login')
      return
    }

    if (currentUsername === DEFAULT_ADMIN.username) {
      setCouponPopup('Esse cupom de 5% e exclusivo para novos usuarios.')
      return
    }

    if (currentUser?.discountCouponClaimed) {
      setCouponPopup(
        `Voce ja resgatou seu cupom de 5%: ${getDiscountCouponCode(currentUsername)}.`,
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
      setReviewError('Escreva sua avaliacao antes de enviar.')
      return
    }

    if (reviewRating < 1 || reviewRating > 5) {
      setReviewError('Escolha de 1 a 5 estrelas para enviar sua avaliacao.')
      return
    }

    const updatedReviews = [
      {
        username: getDisplayName(currentUsername),
        message,
        rating: reviewRating,
        createdAt: Date.now(),
      },
      ...reviews,
    ].slice(0, 8)

    setReviews(updatedReviews)
    window.localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(updatedReviews))
    setReviewMessage('')
    setReviewRating(5)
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
            expiresAt: product === 'spotify' ? undefined : user.expiresAt,
            [product === 'spotify' ? 'spotifyExpiresAt' : 'optimizationExpiresAt']:
              Date.now() + days * 24 * 60 * 60 * 1000,
          }
        : user,
    )

    setStoredUsers(updatedUsers)
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers))
    setAccessDaysDrafts((current) => ({ ...current, [draftKey]: '' }))
    setAdminMessage(
      `Acesso de "${username}" para ${product === 'spotify' ? 'Spotify' : 'otimizacao'} atualizado para ${days} dia(s).`,
    )
  }

  function handleRevokeUser(username: string) {
    if (username === DEFAULT_ADMIN.username) {
      setAdminMessage('O usuario administrador principal nao pode ser removido.')
      return
    }

    const updatedUsers = storedUsers.filter((user) => user.username !== username)
    const firstLoginRegistry = readFirstLoginRegistry()
    const remainingFirstLoginRegistry: Record<string, boolean> = {
      ...firstLoginRegistry,
    }

    delete remainingFirstLoginRegistry[username]

    setStoredUsers(updatedUsers)
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers))
    writeFirstLoginRegistry(remainingFirstLoginRegistry)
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
            expiresAt: product === 'spotify' ? undefined : user.expiresAt,
            [product === 'spotify' ? 'spotifyExpiresAt' : 'optimizationExpiresAt']:
              undefined,
          }
        : user,
    )

    setStoredUsers(updatedUsers)
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers))
    setAdminMessage(
      `Tempo de ${product === 'spotify' ? 'Spotify' : 'otimizacao'} do usuario "${username}" foi zerado.`,
    )
  }

  function handleChangePassword(username: string) {
    const nextPassword = (passwordDrafts[username] ?? '').trim()

    if (!nextPassword) {
      setAdminMessage('Digite uma nova senha para alterar o acesso do usuario.')
      return
    }

    const updatedUsers = storedUsers.map((user) =>
      user.username === username ? { ...user, password: nextPassword } : user,
    )

    setStoredUsers(updatedUsers)
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers))
    setPasswordDrafts((current) => ({ ...current, [username]: '' }))
    setAdminMessage(`Senha do usuario "${username}" alterada com sucesso.`)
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

  const adminActivityStat: PanelStat = {
    label: 'Dono',
    value: ADMIN_DISPLAY_NAME,
    helper: adminStatus,
    ctaLabel: 'Resgate aqui',
    ctaAction: 'coupon',
  }

  const supportStat: PanelStat = {
    label: 'Suporte',
    value: 'Alguma duvida?',
    helper: 'Entre em contato',
    ctaLabel: 'Tirar duvidas',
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
    {
      label: 'Clientes satisfeitos',
      value: '100%',
      helper: '100% seguro, entrega rapida, ajustes precisos',
    },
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
              <p className="eyebrow">Area restrita</p>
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
              <label className="user-search" aria-label="Pesquisar usuario">
                <span className="user-search__icon">?</span>
                <input
                  type="text"
                  placeholder="Pesquisar usuario"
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
                          : 'Usuario'}
                      </span>
                      <small>
                        {`Spotify: ${
                          hasSuperAccess(user.username)
                            ? 'Super Fodastico'
                            : formatAdminAccessStatus(user.spotifyExpiresAt, countdownNow)
                        }`}
                      </small>
                      <small>
                        {`Otimizacao: ${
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
                            placeholder="Dias do Spotify"
                            value={
                              accessDaysDrafts[getAccessDraftKey(user.username, 'spotify')] ??
                              ''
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
                            onClick={() => handleSetAccessDays(user.username, 'spotify')}
                          >
                            Definir Spotify
                          </button>
                          <button
                            className="ghost-button revoke-button"
                            type="button"
                            onClick={() => handleResetAccess(user.username, 'spotify')}
                          >
                            Zerar Spotify
                          </button>

                          <input
                            className="days-input"
                            type="number"
                            min="1"
                            placeholder="Dias da otimizacao"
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
                            onClick={() => handleResetAccess(user.username, 'optimization')}
                          >
                            Zerar otimizacao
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
                  <p className="user-list__empty">Nenhum usuario encontrado.</p>
                ) : null}
              </div>
            </article>
          </section>
        </section>
      </main>
    )
  }

  if (isLoggedIn && currentView === 'about') {
    return (
      <main className="dashboard-shell">
        <section className="files-page">
          <div className="files-page__header">
            <div>
              <p className="eyebrow">Institucional</p>
              <h1>Mas afinal, quem e esse ScraytX?</h1>
              <p className="showcase-copy">
                Conheca o ScraytX, desenvolvedor web, analista de sistemas,
                tecnico em redes e muito mais, porem minha atribuicao total e
                minha carreira como Pro Player.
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
              <button className="ghost-button" type="button" onClick={handleLogout}>
                Sair
              </button>
            </div>
          </div>

          <section className="files-placeholder">{renderCreatorSpotlightCard()}</section>
        </section>
      </main>
    )
  }

  if (isLoggedIn && currentView === 'files') {
    return (
      <main className="dashboard-shell">
        <section className="files-page files-page--downloads">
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
              <p>Os melhores arquivos do cenario estao aqui.</p>

              <div className="files-actions">
                <button
                  className="primary-button files-main-button"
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
                    <button className="primary-button files-main-button" type="button">
                      MSI
                    </button>
                    <button className="primary-button files-main-button" type="button">
                      BlueStacks
                    </button>
                  </div>
                ) : null}

                <button
                  className="primary-button files-main-button"
                  type="button"
                  onClick={() => setShowWindowsIso((value) => !value)}
                >
                  Windows 10 Pro
                </button>

                {showWindowsIso ? (
                  <div className="files-subactions">
                    <button className="primary-button files-main-button" type="button">
                      Baixar ISO oficial
                    </button>
                    <button className="primary-button files-main-button" type="button">
                      Ghost Spectre
                    </button>
                  </div>
                ) : null}

                <button
                  className="primary-button files-main-button"
                  type="button"
                  onClick={() => setShowHudSensi((value) => !value)}
                >
                  HUD e sensi
                </button>

                {showHudSensi ? (
                  <div className="files-subactions">
                    <button className="primary-button files-main-button" type="button">
                      HUD emulador
                    </button>
                    <button className="primary-button files-main-button" type="button">
                      HUD FF
                    </button>
                  </div>
                ) : null}

                <button
                  className="primary-button files-main-button"
                  type="button"
                  onClick={() => setShowPackMobilador((value) => !value)}
                >
                  Pack mobilador
                </button>

                {showPackMobilador ? (
                  <div className="files-subactions">
                    <button className="primary-button files-main-button" type="button">
                      Referencias
                    </button>
                    <button className="primary-button files-main-button" type="button">
                      Pack mobila
                    </button>
                  </div>
                ) : null}
              </div>
            </article>

            <article className="dashboard-card tutorial-card">
              <p className="eyebrow">Tutoriais</p>
              <h2>Guias rapidos para usar seus arquivos</h2>
              <p>Escolha um passo a passo e aplique tudo na ordem certa.</p>
              <div className="files-actions">
                <button className="primary-button files-main-button" type="button">
                  Como instalar emuladores
                </button>
                <button className="primary-button files-main-button" type="button">
                  Como aplicar HUD e sensi
                </button>
                <button className="primary-button files-main-button" type="button">
                  Como instalar Windows 10 Pro
                </button>
                <button className="primary-button files-main-button" type="button">
                  Como instalar mapeador
                </button>
                <button className="primary-button files-main-button" type="button">
                  Como usar o pack mobilador
                </button>
              </div>
            </article>
          </section>
        </section>

        {showReviewForm ? (
          <div className="review-modal" role="dialog" aria-modal="true">
            <div className="review-modal__card">
              <p className="eyebrow">Avaliacao</p>
              <h2>Conte como foi sua experiencia</h2>
              <form className="review-form" onSubmit={handleSubmitReview}>
                <div className="review-rating" role="group" aria-label="Escolha sua nota">
                  <span className="review-rating__label">Sua nota</span>
                  <div className="review-rating__stars">
                    {[1, 2, 3, 4, 5].map((rating) => (
                      <button
                        key={rating}
                        className={
                          rating <= reviewRating
                            ? 'review-rating__star review-rating__star--active'
                            : 'review-rating__star'
                        }
                        type="button"
                        onClick={() => setReviewRating(rating)}
                        aria-label={`${rating} estrela${rating > 1 ? 's' : ''}`}
                        aria-pressed={rating === reviewRating}
                      >
                        ?
                      </button>
                    ))}
                  </div>
                </div>

                <label className="input-group">
                  <span>Sua avaliacao</span>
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
                    Enviar avaliacao
                  </button>
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={() => {
                      setShowReviewForm(false)
                      setReviewError('')
                      setReviewMessage('')
                      setReviewRating(5)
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
              <h1>Solicitacao Discord</h1>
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
                Envie sua solicitacao para <strong>scraytbotzin@gmail.com</strong> com
                o usuario usado no painel para agilizar a liberacao.
              </p>
            </article>

            <article className="dashboard-card">
              <p className="eyebrow">Status</p>
              <h2>Atendimento</h2>
              <p>Solicitacoes respondidas conforme a disponibilidade do suporte.</p>
            </article>
          </section>
        </section>
      </main>
    )
  }

  if (!isLoggedIn && currentView === 'login') {
    const loginShowcaseCopy =
      purchaseTarget === 'spotify'
        ? 'Faca login para comprar ou renovar o acesso do Spotify.'
        : purchaseTarget === 'optimization'
          ? 'Faca login para comprar ou renovar o acesso da otimizacao.'
          : 'Faca login para continuar no painel.'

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
          <p className="eyebrow">ScraytX Otimizacoes</p>
          <h1>Bem-vindo ao melhor painel de otimizacao: confiavel, rapido e eficaz.</h1>
          <p className="showcase-copy">{loginShowcaseCopy}</p>

          <div className="status-card">
            <div className="status-badge">
              <span className="pulse-dot"></span>
              Temporada ativa
            </div>
            <strong>Operacao Neon Eclipse</strong>
            <p>
              Complete missoes, desbloqueie recompensas exclusivas e retorne ao seu
              squad com tudo sincronizado.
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

        <section className="login-panel login-panel--full" aria-labelledby="login-title">
          <div className="login-panel__glow" aria-hidden="true"></div>
          <div className="login-panel__content">
            <div className="login-heading">
              <p className="eyebrow">Acesso do jogador</p>
              <h2 id="login-title">Fazer login</h2>
              <p>Seu acesso sera liberado no Discord apos a compra da otimizacao.</p>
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
              Novo por aqui? <a href="/">Criar conta e iniciar o tutorial</a>
            </p>
          </div>
        </section>
      </main>
    )
  }

  const visibleStats = isLoggedIn ? (isAdmin ? adminPanelStats : userPanelStats) : userPanelStats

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
            <h2>Resgate concluido</h2>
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
          <p className="eyebrow">ScraytX Otimizacoes</p>
          <h1>
            {isLoggedIn
              ? `Seja bem-vindo, ${getDisplayName(currentUsername)}`
              : 'ScraytX Otimizacoes'}
          </h1>
          <p className="showcase-copy">
            Cansado da mira tremendo e do FPS despencando nas horas mais
            importantes? Chega de travamentos, quedas e desvantagem nas partidas.
            Com a minha otimizacao, seu jogo roda mais liso, responsivo e pronto
            para competir de verdade. Mais desempenho, mais estabilidade e muito
            mais controle nas suas jogadas.
          </p>
        </div>

        <div className="dashboard-side">
          {!isLoggedIn ? (
            <aside className="dashboard-social-card">
              <span className="dashboard-user__status">Divulgacao</span>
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
              {isLoggedIn ? 'Sessao ativa' : 'Visitante online'}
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
                Solicitacao Discord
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
              <button
                className="ghost-button"
                type="button"
                onClick={() => setCurrentView('about')}
              >
                Quem Somos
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
        {visibleStats.map((item) => (
          <article className="dashboard-stat" key={item.label}>
            <span>{item.label}</span>
            <strong>{item.value}</strong>
            {item.helper ? <small>{item.helper}</small> : null}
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
                <h2>Visao geral do painel</h2>
              </div>
              <span className="dashboard-pill">Online agora</span>
            </div>

            <div className="dashboard-feed">
              <div className="feed-item">
                <strong>Conta liberada</strong>
                <p>Entrega imediata via Discord pronta para novos acessos.</p>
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
            <p className="eyebrow">Spotify</p>
            <h2>Acesso garantido e seguro</h2>
            <p>Renove ou libere seu acesso com suporte e entrega organizada.</p>
            <button
              className="primary-button files-main-button"
              type="button"
              onClick={() => handleProtectedPurchase('spotify')}
            >
              {isLoggedIn
                ? hasSpotifyAccess
                  ? 'Renovar acesso'
                  : 'Comprar agora'
                : 'Comprar agora'}
            </button>
            {isLoggedIn ? (
              <div className="access-timer">
                <span>Relogio de acesso</span>
                <strong>
                  {hasSpotifyAccess
                    ? spotifyCountdown
                    : 'Nenhum tempo definido pelo administrador'}
                </strong>
              </div>
            ) : null}
          </article>

          <article className="dashboard-card">
            <p className="eyebrow">Otimizacao</p>
            <h2>Pack liberado no seu painel</h2>
            <p>Receba os arquivos certos para desempenho, fluidez e resposta rapida.</p>
            <button
              className="primary-button files-main-button"
              type="button"
              onClick={() => handleProtectedPurchase('optimization')}
            >
              {isLoggedIn
                ? hasOptimizationAccess
                  ? 'Renovar acesso'
                  : 'Comprar agora'
                : 'Comprar agora'}
            </button>
            {isLoggedIn ? (
              <div className="access-timer">
                <span>Relogio de acesso</span>
                <strong>
                  {hasOptimizationAccess
                    ? optimizationCountdown
                    : 'Nenhum tempo definido pelo administrador'}
                </strong>
              </div>
            ) : null}
          </article>
        </section>
      )}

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
                <div className="review-item__header">
                  <div className="review-item__meta">
                    <strong>{review.username}</strong>
                    <span
                      className="review-item__stars"
                      aria-label={`${review.rating} de 5 estrelas`}
                    >
                      {renderRatingStars(review.rating)}
                    </span>
                  </div>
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
              <strong>Sem avaliacoes ainda</strong>
              <p>As avaliacoes enviadas em "Avalie aqui" vao aparecer para todos aqui.</p>
            </article>
          )}
        </div>
      </section>
    </main>
  )
}

export default App
