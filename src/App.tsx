import { useState, useEffect, lazy, Suspense } from 'react';
import { Toaster } from 'sonner';
import Dashboard from './components/Dashboard/Dashboard';
import GrupoScout from './components/GrupoScout/GrupoScout';
import { RegistroScoutPage as ScoutsPage } from './components/RegistroScout/v2';
import ConfiguracionDocumentosInscripcion from './components/Configuracion/ConfiguracionDocumentosInscripcion';
import TiposActividadAireLibre from './components/Configuracion/TiposActividadAireLibre';
import PuntosEncuentroAireLibre from './components/Configuracion/PuntosEncuentroAireLibre';
import RubrosAireLibre from './components/Configuracion/RubrosAireLibre';
import CategoriasItemAireLibre from './components/Configuracion/CategoriasItemAireLibre';
import OrigenesIngresoAireLibre from './components/Configuracion/OrigenesIngresoAireLibre';
import ModalidadesAireLibre from './components/Configuracion/ModalidadesAireLibre';
import Aprobadores from './components/Aprobadores/Aprobadores';
import TextosAnexo4 from './components/Configuracion/TextosAnexo4';
import ConceptosFinanzas from './components/Configuracion/ConceptosFinanzas';
import LibroOro from './components/LibroOro/LibroOro';
import ProgramaSemanal from './components/ProgramaSemanal/ProgramaSemanal';
import Reports from './components/Reports/Reports';
import ComitePadres from './components/ComitePadres/ComitePadres';
import GestionDocumentos from './components/GestionDocumentos/GestionDocumentos';
import JuvenilPage from './components/Juvenil/JuvenilPage';
import PlanificacionPage from './components/Planificacion/PlanificacionPage';
import EvaluacionPage from './components/Evaluacion/EvaluacionPage';
import Colaboradores from './components/Colaboradores';
import AprenderHacienoDashboard from './components/AprenderHaciendo/AprenderHacienoDashboard';
// Módulo de Dirigentes con nuevo diseño Glassmorphism (DNGI-02)
import Dirigentes from './components/Dirigentes';
import Patrullas from './components/Patrullas/Patrullas';
import Asistencia from './components/Asistencia/Asistencia';
import Inventario from './components/Inventario/Inventario';
import { FinanzasDashboard } from './components/Finanzas';
import { ActividadesExteriorDashboard } from './components/ActividadesExterior';
import { RegistroAireLibreAdmin } from './modules/registroAireLibre';
import Maps from './components/Maps/Maps';
import MobileApp from './components/Mobile/MobileApp';
import SeguridadDashboard from './components/Seguridad/SeguridadDashboard';
import AdminObjetivosPage from './components/AdminObjetivos/AdminObjetivosPage';
import AdminEtapasPage from './components/AdminObjetivos/AdminEtapasPage';
// Módulo de Especialidades Scout
import { EspecialidadesModule } from './components/Especialidades';
import { ProgresionModule } from './components/Progresion';
import PortalPadresPage from './components/PortalPadres/PortalPadresPage';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { PermissionsProvider, usePermissions } from './contexts/PermissionsContext';
// Juegos3D trae three.js (~1 MB): se carga solo al abrir el módulo
const Juegos3DPage = lazy(() => import('./modules/juegos3d/Juegos3DPage'));
import ProtectedLayout from './components/Layout/ProtectedLayout';
import LoginScreen from './components/Auth/LoginScreen';
import { useMobileDetect } from './hooks/useMobileDetect';
// Configuración de desarrollo
import { shouldSkipAuth, DEV_USER } from './config/dev';

// Componente interno que usa el contexto de Auth
function AppContent() {
  const [activeModule, setActiveModule] = useState('dashboard');
  const { isMobile } = useMobileDetect();
  const { user, loading } = useAuth();
  const { puedeAcceder, loading: loadingPermisos } = usePermissions();

  // En desarrollo local, permitir acceso sin login
  const skipAuth = shouldSkipAuth();
  const effectiveUser = skipAuth ? DEV_USER : user;

  // Redirigir a portal-padres al iniciar si el usuario no tiene acceso a scouts
  // (detecta roles tipo padre_familia que no deben ver el módulo de administración)
  useEffect(() => {
    if (skipAuth || loadingPermisos || isMobile) return;
    if (activeModule === 'dashboard' && !puedeAcceder('scouts') && puedeAcceder('portal_padres')) {
      setActiveModule('portal-padres');
    }
  }, [loadingPermisos]);

  // Mostrar loading mientras verifica sesión (solo si no estamos saltando auth)
  if (loading && !skipAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-linear-to-br from-blue-50 via-white to-green-50">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Verificando sesión...</p>
        </div>
      </div>
    );
  }

  // Si no hay usuario y no estamos saltando auth, mostrar Login
  if (!effectiveUser) {
    return <LoginScreen />;
  }

  // Log para desarrollo
  if (skipAuth) {
    console.log('🔓 DEV: Auth saltado en localhost');
  }

  const renderActiveModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <Dashboard onNavigate={setActiveModule} />;
      case 'scouts':
      case 'registro-scout':
      case 'registro-scout-v2':
        return <ScoutsPage />;
      case 'juvenil':
        return <JuvenilPage />;
      case 'aprender-haciendo':
        return <AprenderHacienoDashboard />;
      case 'config-documentos-inscripcion':
        return <ConfiguracionDocumentosInscripcion />;
      case 'admin-objetivos':
        return <AdminObjetivosPage />;
      case 'admin-etapas':
        return <AdminEtapasPage />;
      case 'grupo-scout':
        return <GrupoScout />;
      case 'asistencia':
        return <Asistencia />;
      case 'mapas':
        return <Maps />;
      case 'dirigentes':
        return <Dirigentes />;
      case 'colaboradores':
        return <Colaboradores />;
      case 'comite-padres':
        return <ComitePadres />;
      case 'documentos':
        return <GestionDocumentos />;
      case 'patrullas':
        return <Patrullas />;
      case 'inventario':
        return <Inventario />;
      case 'finanzas':
        return <FinanzasDashboard />;
      case 'config-conceptos-finanzas':
        return <ConceptosFinanzas />;
      case 'actividades-exterior':
        return <ActividadesExteriorDashboard />;
      case 'registro-aire-libre':
        return <RegistroAireLibreAdmin />;
      case 'config-tipos-actividad-aire-libre':
        return <TiposActividadAireLibre />;
      case 'config-puntos-encuentro-aire-libre':
        return <PuntosEncuentroAireLibre />;
      case 'config-rubros-aire-libre':
      case 'config-tipos-costo-aire-libre': // enlace anterior (marcadores guardados)
        return <RubrosAireLibre />;
      case 'config-categorias-item-aire-libre':
        return <CategoriasItemAireLibre />;
      case 'config-origenes-ingreso-aire-libre':
        return <OrigenesIngresoAireLibre />;
      case 'config-modalidades-aire-libre':
        return <ModalidadesAireLibre />;
      case 'aprobadores':
        return <Aprobadores />;
      case 'config-textos-anexo4':
        return <TextosAnexo4 />;
      case 'libro-oro':
        return <LibroOro />;
      case 'programa-semanal':
        return <ProgramaSemanal />;
      case 'planificacion':
        return <PlanificacionPage />;
      case 'juegos-3d':
        return (
          <Suspense fallback={<div className="p-8 text-center text-gray-500">Cargando Juegos 3D…</div>}>
            <Juegos3DPage />
          </Suspense>
        );
      case 'evaluacion':
        return <EvaluacionPage />;
      case 'reportes':
        return <Reports />;
      case 'seguridad':
        return <SeguridadDashboard />;
      case 'especialidades':
        return <EspecialidadesModule onNavigateGlobal={setActiveModule} />;
      case 'progresion-v4':
        return <ProgresionModule />;
      case 'portal-padres':
        return <PortalPadresPage />;
      default:
        return <Dashboard onNavigate={setActiveModule} />;
    }
  };

  // Si es pantalla mobile (<768px), renderizar interfaz mobile
  if (isMobile) {
    return <MobileApp />;
  }

  // Desktop: renderizar interfaz normal
  return (
    <ProtectedLayout activeModule={activeModule} onTabChange={setActiveModule}>
      {renderActiveModule()}
    </ProtectedLayout>
  );
}

function App() {
  console.log('📱 App renderizando...');

  return (
    <AuthProvider>
      <PermissionsProvider>
        <Toaster richColors position="top-right" />
        <AppContent />
      </PermissionsProvider>
    </AuthProvider>
  );
}

export default App;