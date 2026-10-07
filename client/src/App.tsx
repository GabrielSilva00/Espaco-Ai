import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { RootLayout } from '@/components/layout/RootLayout'
import { HostLayout } from '@/components/layout/HostLayout'
import { AdminLayout } from '@/components/layout/AdminLayout'
import { AuthShell } from '@/components/layout/AuthShell'
import { GuestRoute, OnboardingRoute, ProtectedRoute } from '@/routes/guards'
import { FullPageSpinner } from '@/components/shared/FullPageSpinner'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { useAuthStore } from '@/stores/authStore'

const Home = lazy(() => import('@/pages/Home'))
const Search = lazy(() => import('@/pages/Search'))
const SpaceDetail = lazy(() => import('@/pages/SpaceDetail'))
const Login = lazy(() => import('@/pages/Login'))
const Register = lazy(() => import('@/pages/Register'))
const CompleteProfile = lazy(() => import('@/pages/CompleteProfile'))
const AuthCallback = lazy(() => import('@/pages/AuthCallback'))
const ForgotPassword = lazy(() => import('@/pages/ForgotPassword'))
const Checkout = lazy(() => import('@/pages/Checkout'))
const Confirmation = lazy(() => import('@/pages/Confirmation'))
const ContractView = lazy(() => import('@/pages/ContractView'))
const PayLink = lazy(() => import('@/pages/PayLink'))
const Profile = lazy(() => import('@/pages/Profile'))
const MyBookings = lazy(() => import('@/pages/MyBookings'))
const BookingPaymentPage = lazy(() => import('@/pages/BookingPaymentPage'))
const Messages = lazy(() => import('@/pages/Messages'))
const HostPublicProfile = lazy(() => import('@/pages/HostPublicProfile'))
const HostOnboarding = lazy(() => import('@/pages/HostOnboarding'))
const HostDashboard = lazy(() => import('@/pages/host/Dashboard'))
const HostCalendar = lazy(() => import('@/pages/host/CalendarManager'))
const HostFinances = lazy(() => import('@/pages/host/Finances'))
const HostClients = lazy(() => import('@/pages/host/Clients'))
const HostSpaces = lazy(() => import('@/pages/host/SpaceManager'))
const HostSpaceEditor = lazy(() => import('@/pages/host/SpaceEditor'))
const HostContracts = lazy(() => import('@/pages/host/Contracts'))
const HostPaymentLinks = lazy(() => import('@/pages/host/PaymentLinks'))
const HostContractConfig = lazy(() => import('@/pages/host/ContractConfig'))
const HostSettings = lazy(() => import('@/pages/host/Settings'))
const AdminContactSettings = lazy(() => import('@/pages/admin/ContactSettings'))
const AdminSocialSettings = lazy(() => import('@/pages/admin/SocialSettings'))
const AdminPlatformFee = lazy(() => import('@/pages/admin/PlatformFee'))
const AdminEmailSettings = lazy(() => import('@/pages/admin/EmailSettings'))
const AdminHosts = lazy(() => import('@/pages/admin/Hosts'))
const AdminDeveloperSettings = lazy(() => import('@/pages/admin/DeveloperSettings'))
const PrivacyPolicy = lazy(() => import('@/pages/legal/PrivacyPolicy'))
const TermsOfUse = lazy(() => import('@/pages/legal/TermsOfUse'))
const AboutUs = lazy(() => import('@/pages/AboutUs'))
const HelpCenter = lazy(() => import('@/pages/HelpCenter'))
const NotFound = lazy(() => import('@/pages/NotFound'))

function PageFallback() {
  return <FullPageSpinner className="min-h-0 flex-1 py-32" />
}

export default function App() {
  const init = useAuthStore((s) => s.init)
  const { pathname } = useLocation()
  useEffect(() => {
    void init()
  }, [init])

  return (
    <ErrorBoundary resetKey={pathname}>
    <Suspense fallback={<PageFallback />}>
      <Routes>
        {/* Autenticação (sem layout, bloqueadas para logados) */}
        <Route element={<GuestRoute />}>
          {/* Layout compartilhado: o fundo fica fixo e só o cartão troca */}
          <Route element={<AuthShell />}>
            <Route path="/entrar" element={<Login />} />
            <Route path="/cadastrar" element={<Register />} />
            <Route path="/esqueci-senha" element={<ForgotPassword />} />
          </Route>
        </Route>

        {/* Retorno do login social: decide entre home, completar cadastro ou erro */}
        <Route path="/auth/callback" element={<AuthCallback />} />

        {/* Completar cadastro após login social (sessão sem perfil) */}
        <Route element={<OnboardingRoute />}>
          <Route path="/completar-cadastro" element={<CompleteProfile />} />
        </Route>

        {/* Públicas com layout */}
        <Route element={<RootLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/buscar" element={<Search />} />
          <Route path="/espaco/:id" element={<SpaceDetail />} />
          <Route path="/seja-anfitriao" element={<HostOnboarding />} />
          <Route path="/anfitriao/:id" element={<HostPublicProfile />} />
          <Route path="/pagar/:token" element={<PayLink />} />
          <Route path="/privacidade" element={<PrivacyPolicy />} />
          <Route path="/termos" element={<TermsOfUse />} />
          <Route path="/quem-somos" element={<AboutUs />} />
          <Route path="/ajuda" element={<HelpCenter />} />

          {/* Protegidas */}
          <Route element={<ProtectedRoute />}>
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/confirmacao/:bookingId" element={<Confirmation />} />
            <Route path="/contrato/:id" element={<ContractView />} />
            <Route path="/perfil" element={<Profile />} />
            <Route path="/minhas-reservas" element={<MyBookings />} />
            <Route path="/minhas-reservas/:bookingId/pagar" element={<BookingPaymentPage />} />
            <Route path="/mensagens" element={<Messages />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>

        {/* Painel do anfitrião (layout próprio, exige papel de anfitrião) */}
        <Route element={<ProtectedRoute requireHost />}>
          <Route element={<HostLayout />}>
            <Route path="/anfitriao" element={<Navigate to="/anfitriao/painel" replace />} />
            <Route path="/anfitriao/painel" element={<HostDashboard />} />
            <Route path="/anfitriao/calendario" element={<HostCalendar />} />
            <Route path="/anfitriao/financeiro" element={<HostFinances />} />
            <Route path="/anfitriao/clientes" element={<HostClients />} />
            <Route path="/anfitriao/espacos" element={<HostSpaces />} />
            <Route path="/anfitriao/espacos/novo" element={<HostSpaceEditor />} />
            <Route path="/anfitriao/espacos/:id/editar" element={<HostSpaceEditor />} />
            <Route path="/anfitriao/contratos" element={<HostContracts />} />
            <Route path="/anfitriao/link-pagamento" element={<HostPaymentLinks />} />
            <Route path="/anfitriao/contrato-modelo" element={<HostContractConfig />} />
            <Route path="/anfitriao/configuracoes" element={<HostSettings />} />
          </Route>
        </Route>

        {/* Painel do desenvolvedor/admin (layout próprio, exige papel ADMIN) */}
        <Route element={<ProtectedRoute requireAdmin />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin" element={<Navigate to="/admin/anfitrioes" replace />} />
            <Route path="/admin/anfitrioes" element={<AdminHosts />} />
            <Route path="/admin/contato" element={<AdminContactSettings />} />
            <Route path="/admin/redes-sociais" element={<AdminSocialSettings />} />
            <Route path="/admin/taxa" element={<AdminPlatformFee />} />
            <Route path="/admin/email" element={<AdminEmailSettings />} />
            <Route path="/admin/desenvolvedor" element={<AdminDeveloperSettings />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
    </ErrorBoundary>
  )
}
