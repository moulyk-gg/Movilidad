import { useEffect, useMemo, useState } from 'react';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { api } from '../../services/api';
import type { RouteItem } from '../../types';

interface StudentReservationItem {
  id: number;
  status: 'ACTIVE' | 'CANCELLED';
  cancellationNote?: string | null;
  route: RouteItem;
}

const dayLabel: Record<string, string> = {
  MONDAY: 'Lun',
  TUESDAY: 'Mar',
  WEDNESDAY: 'Mie',
  THURSDAY: 'Jue',
  FRIDAY: 'Vie',
  SATURDAY: 'Sab'
};

function scheduleText(route: RouteItem) {
  if (!route.weekdaySchedules || route.weekdaySchedules.length === 0) return route.time;
  return route.weekdaySchedules.map((s) => `${dayLabel[s.day] ?? s.day} ${s.time}`).join(' | ');
}

export function StudentDashboardPage() {
  const [routes, setRoutes] = useState<RouteItem[]>([]);
  const [reservations, setReservations] = useState<StudentReservationItem[]>([]);
  const [selectedRoute, setSelectedRoute] = useState<RouteItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error'; visible: boolean } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ text, type, visible: true });
  };

  const loadRoutes = async () => {
    const res = await api.get('/student/routes');
    setRoutes(res.data);
  };

  const loadReservations = async () => {
    const res = await api.get('/student/reservations');
    setReservations(res.data);
  };

  const loadAll = async () => {
    try {
      setError('');
      await Promise.all([loadRoutes(), loadReservations()]);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'No se pudieron cargar datos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
    const timer = setInterval(() => {
      void loadAll();
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!toast?.visible) return;
    const hideTimer = window.setTimeout(() => {
      setToast((prev) => (prev ? { ...prev, visible: false } : prev));
    }, 1800);
    const clearTimer = window.setTimeout(() => setToast(null), 2200);
    return () => {
      window.clearTimeout(hideTimer);
      window.clearTimeout(clearTimer);
    };
  }, [toast]);

  const reserve = async (routeId: number) => {
    try {
      await api.post(`/student/routes/${routeId}/reserve`);
      showToast('Reserva confirmada', 'success');
      await loadAll();
      setSelectedRoute(null);
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'No se pudo reservar', 'error');
    }
  };

  const cancelReservation = async (id: number) => {
    try {
      await api.post(`/student/reservations/${id}/cancel`);
      showToast('Reserva cancelada', 'success');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'No se pudo cancelar', 'error');
    }
  };

  const deleteCancelledReservation = async (id: number) => {
    try {
      await api.delete(`/student/reservations/${id}`);
      showToast('Reserva eliminada', 'success');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'No se pudo eliminar', 'error');
    }
  };

  const activeReservations = useMemo(
    () => reservations.filter((item) => item.status === 'ACTIVE' || item.status === 'CANCELLED'),
    [reservations]
  );

  return (
    <div className="space-y-6">
      <SectionHeader title="Panel Estudiante" subtitle="Consulta y gestiona tus viajes" />

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-5 z-[90] flex justify-center px-4">
          <div
            className={[
              'rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg transition-all duration-300',
              toast.type === 'success' ? 'bg-green-700' : 'bg-red-600',
              toast.visible ? 'translate-y-0 opacity-100' : '-translate-y-5 opacity-0'
            ].join(' ')}
          >
            {toast.text}
          </div>
        </div>
      )}

      {error && <div className="card text-red-600">{error}</div>}
      {loading && <p>Cargando rutas...</p>}

      <h2 className="text-2xl font-bold text-green-900">Rutas disponibles</h2>
      {!loading && routes.length === 0 && <div className="card">No hay rutas disponibles.</div>}

      <div className="grid gap-4 md:grid-cols-2">
        {routes.map((route) => (
          <div key={route.id} className="card">
            <p className="text-sm text-green-700">Horarios: {scheduleText(route)}</p>
            <h3 className="mt-1 text-lg font-semibold">
              {route.origin} &rarr; {route.destination}
            </h3>
            <p className="mt-2 text-sm">Conductor: {route.driver?.fullName}</p>
            <p className="text-sm">Cupos: {route.seatsAvailable}</p>
            <button className="btn-primary mt-3" onClick={() => setSelectedRoute(route)}>
              Ver detalle
            </button>
          </div>
        ))}
      </div>

      <h2 className="text-2xl font-bold text-green-900">Mis reservas</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {activeReservations.map((item) => (
          <div key={item.id} className="card">
            <p className="font-semibold">
              {item.route.origin} &rarr; {item.route.destination}
            </p>
            <p className="text-sm text-green-700">Horarios: {scheduleText(item.route)}</p>
            <p className="text-sm">Conductor: {item.route.driver?.fullName} ({item.route.driver?.phone})</p>
            <p className="text-sm">
              Estado:{' '}
              {item.status === 'ACTIVE'
                ? 'ACTIVA'
                : item.cancellationNote ?? 'El conductor canceló esta ruta'}
            </p>

            {item.status === 'ACTIVE' && (
              <button className="mt-2 rounded-xl border border-red-700 bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700" onClick={() => void cancelReservation(item.id)}>
                Cancelar reserva
              </button>
            )}

            {item.status === 'CANCELLED' && (
              <button className="mt-2 rounded-xl border border-red-700 bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700" onClick={() => void deleteCancelledReservation(item.id)}>
                Eliminar
              </button>
            )}
          </div>
        ))}
        {activeReservations.length === 0 && <p className="text-sm">No tienes reservas.</p>}
      </div>

      {selectedRoute && (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
            onClick={() => setSelectedRoute(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-soft"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-green-900">Detalle de ruta</h3>
              <button className="btn-secondary" onClick={() => setSelectedRoute(null)}>
                Cerrar
              </button>
            </div>

            <div className="rounded-2xl border border-green-200 bg-gradient-to-br from-green-50 to-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-green-700">Ruta</p>
              <p className="mt-1 text-xl font-bold text-green-900">
                {selectedRoute.origin} <span className="mx-1 text-green-600">→</span> {selectedRoute.destination}
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-green-100 px-3 py-1 font-semibold text-green-800">
                  Cupos: {selectedRoute.seatsAvailable}
                </span>
                <span className="rounded-full bg-teal-100 px-3 py-1 font-semibold text-teal-800">
                  Horarios: {scheduleText(selectedRoute)}
                </span>
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-green-100 bg-white p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-green-700">Conductor</p>
                <p className="mt-1 text-base font-semibold text-green-900">{selectedRoute.driver?.fullName}</p>
                <p className="mt-1 text-sm text-green-900">Celular: {selectedRoute.driver?.phone}</p>
              </div>

              <div className="rounded-xl border border-green-100 bg-white p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-green-700">Vehículo</p>
                <p className="mt-1 text-base font-semibold text-green-900">
                  {selectedRoute.driver?.driverProfile?.vehicleType}
                </p>
                <p className="mt-1 text-sm text-green-900">
                  Placa: {selectedRoute.driver?.driverProfile?.placa}
                </p>
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-green-100 bg-white p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-green-700">Descripción</p>
              <p className="mt-1 text-sm text-green-900">{selectedRoute.description}</p>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn-primary" onClick={() => void reserve(selectedRoute.id)}>
                Apartar cupo
              </button>
              {!!selectedRoute.driver?.phone && (
                <a
                  className="btn-secondary"
                  href={`https://wa.me/57${selectedRoute.driver.phone}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Contactar WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

