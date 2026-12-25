import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { MapPage } from './pages/MapPage';
import { TablePage } from './pages/TablePage';
import { PatrullerosPage } from './pages/PatrullerosPage';
import { UnidadFormPage } from './pages/UnidadFormPage';
import { UsuariosPage } from './pages/UsuariosPage';
import { VecinoFormPage } from './pages/VecinoFormPage';
import { HistorialPage } from './pages/HistorialPage';
import { OperadoresPage } from './pages/OperadoresPage';
import { OperadorFormPage } from './pages/OperadorFormPage';
import { PublicTrackingPage } from './pages/PublicTrackingPage';
import { MapsErrorBoundary } from './components/MapsErrorBoundary';
import { ToastProvider } from './components/ToastProvider';
import { C3RealtimeProvider } from './data/store/C3RealtimeProvider';

function App() {
  return (
    <ToastProvider>
      <MapsErrorBoundary
        fallbackTitle="Error inesperado en la consola operativa"
        fallbackDescription="Ocurrió un fallo al renderizar esta vista. Puede reintentar o recargar la página."
      >
        <BrowserRouter>
          <Routes>
            {/* Ruta Pública (No requiere Auth) */}
            <Route
              path="/publico/:token"
              element={
                <MapsErrorBoundary>
                  <PublicTrackingPage />
                </MapsErrorBoundary>
              }
            />

            {/* Rutas Privadas (Requieren Auth) */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <C3RealtimeProvider>
                    <Layout />
                  </C3RealtimeProvider>
                </ProtectedRoute>
              }
            >
              <Route
                index
                element={
                  <MapsErrorBoundary>
                    <MapPage />
                  </MapsErrorBoundary>
                }
              />
              <Route path="emergencias" element={<TablePage />} />
              <Route path="patrulleros" element={<PatrullerosPage />} />
              <Route
                path="patrulleros/nueva"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <UnidadFormPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="patrulleros/:uid/editar"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <UnidadFormPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="usuarios"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <UsuariosPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="usuarios/nuevo"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <VecinoFormPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="usuarios/:dni/editar"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <VecinoFormPage />
                  </ProtectedRoute>
                }
              />
              <Route path="historial" element={<HistorialPage />} />
              <Route
                path="operadores"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <OperadoresPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="operadores/nuevo"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <OperadorFormPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="operadores/:uid/editar"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <OperadorFormPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </MapsErrorBoundary>
    </ToastProvider>
  );
}

export default App;
