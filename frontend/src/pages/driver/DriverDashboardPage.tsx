import { useEffect, useMemo, useState } from 'react';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { api } from '../../services/api';
import type { RouteItem } from '../../types';

interface ReservationItem {
  id: number;
  status: string;
  student: { fullName: string; phone: string };
}

type WeekDay = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY';
type EditMode = 'create' | 'edit';

const WEEK_DAYS: Array<{ key: WeekDay; label: string }> = [
  { key: 'MONDAY', label: 'Lunes' },
  { key: 'TUESDAY', label: 'Martes' },
  { key: 'WEDNESDAY', label: 'Miercoles' },
  { key: 'THURSDAY', label: 'Jueves' },
  { key: 'FRIDAY', label: 'Viernes' },
  { key: 'SATURDAY', label: 'Sabado' }
];

const DAY_SHORT: Record<string, string> = {
  MONDAY: 'Lun',
  TUESDAY: 'Mar',
  WEDNESDAY: 'Mie',
  THURSDAY: 'Jue',
  FRIDAY: 'Vie',
  SATURDAY: 'Sab'
};

function formatSchedules(schedules?: Array<{ day: string; time: string }>) {
  if (!schedules || schedules.length === 0) return 'Sin horarios';
  return schedules.map((s) => `${DAY_SHORT[s.day] ?? s.day} ${s.time}`).join('  |  ');
}

function schedulesToMap(schedules?: Array<{ day: string; time: string }>) {
  const result: Record<WeekDay, string> = {
    MONDAY: '',
    TUESDAY: '',
    WEDNESDAY: '',
    THURSDAY: '',
    FRIDAY: '',
    SATURDAY: ''
  };
  (schedules ?? []).forEach((it) => {
    const key = it.day as WeekDay;
    if (key in result) result[key] = it.time;
  });
  return result;
}

function MapRouteVector() {
  return (
    <div className="flex h-full w-6 flex-col items-center py-1">
      <div className="flex h-7 items-center justify-center">
        <svg width="18" height="18" viewBox="0 0 18 18" className="text-green-700">
          <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      </div>
      <div className="my-1 w-0 flex-1 border-l-2 border-dotted border-green-500" />
      <div className="flex h-8 items-center justify-center">
        <svg width="18" height="22" viewBox="0 0 24 24" className="text-red-600">
          <path
            d="M12 22s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <circle cx="12" cy="10" r="2.8" fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}

export function DriverDashboardPage() {
  const [routes, setRoutes] = useState<RouteItem[]>([]);
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error'; visible: boolean } | null>(null);
  const [maxSeatsAllowed, setMaxSeatsAllowed] = useState(1);

  const [selectedRouteId, setSelectedRouteId] = useState<number | null>(null);
  const [selectedRouteTitle, setSelectedRouteTitle] = useState('');
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [decrementConflict, setDecrementConflict] = useState<{
    routeId: number;
    routeTitle: string;
    items: ReservationItem[];
  } | null>(null);
  const [detailRoute, setDetailRoute] = useState<RouteItem | null>(null);
  const [editingRoute, setEditingRoute] = useState<RouteItem | null>(null);

  const [timePicker, setTimePicker] = useState<{
    mode: EditMode;
    day: WeekDay | 'ALL';
    value: string;
  } | null>(null);

  const [form, setForm] = useState({
    origin: '',
    destination: '',
    description: '',
    capacityMax: 1,
    dayTimes: {
      MONDAY: '',
      TUESDAY: '',
      WEDNESDAY: '',
      THURSDAY: '',
      FRIDAY: '',
      SATURDAY: ''
    } as Record<WeekDay, string>
  });

  const [editForm, setEditForm] = useState({
    origin: '',
    destination: '',
    description: '',
    capacityMax: 1,
    dayTimes: {
      MONDAY: '',
      TUESDAY: '',
      WEDNESDAY: '',
      THURSDAY: '',
      FRIDAY: '',
      SATURDAY: ''
    } as Record<WeekDay, string>
  });

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ text, type, visible: true });
  };

  const loadRoutes = async () => {
    const { data } = await api.get('/driver/routes');
    setRoutes(data);
  };

  const loadConfig = async () => {
    const { data } = await api.get('/driver/config');
    setMaxSeatsAllowed(data.maxSeatsAllowed ?? 1);
    setForm((prev) => ({
      ...prev,
      capacityMax: Math.max(1, Math.min(data.maxSeatsAllowed ?? 1, prev.capacityMax))
    }));
  };

  useEffect(() => {
    void loadConfig();
    void loadRoutes();
  }, []);

  useEffect(() => {
    if (!toast?.visible) return;
    const hideTimer = window.setTimeout(() => {
      setToast((prev) => (prev ? { ...prev, visible: false } : prev));
    }, 1800);
    const clearTimer = window.setTimeout(() => {
      setToast(null);
    }, 2200);
    return () => {
      window.clearTimeout(hideTimer);
      window.clearTimeout(clearTimer);
    };
  }, [toast]);

  const buildWeekdaySchedules = (dayTimes: Record<WeekDay, string>) => {
    const items = WEEK_DAYS.filter((d) => dayTimes[d.key]).map((d) => ({
      day: d.key,
      time: dayTimes[d.key]
    }));
    if (items.length === 0) throw new Error('Selecciona al menos un dia con hora');
    return items;
  };

  const createRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/driver/routes', {
        origin: form.origin,
        destination: form.destination,
        description: form.description,
        capacityMax: form.capacityMax,
        weekdaySchedules: buildWeekdaySchedules(form.dayTimes)
      });
      showToast('Ruta creada', 'success');
      setForm({
        origin: '',
        destination: '',
        description: '',
        capacityMax: 1,
        dayTimes: {
          MONDAY: '',
          TUESDAY: '',
          WEDNESDAY: '',
          THURSDAY: '',
          FRIDAY: '',
          SATURDAY: ''
        }
      });
      await loadRoutes();
    } catch (error: any) {
      showToast(error?.response?.data?.message ?? error?.message ?? 'No se pudo crear ruta', 'error');
    }
  };

  const setRouteActive = async (route: RouteItem, active: boolean) => {
    try {
      await api.patch(`/driver/routes/${route.id}/status`, {
        status: active ? 'AVAILABLE' : 'NOT_AVAILABLE'
      });
      await loadRoutes();
    } catch (error: any) {
      showToast(error?.response?.data?.message ?? 'No se pudo cambiar estado', 'error');
    }
  };

  const changeSeats = async (
    route: RouteItem,
    action: 'increment' | 'decrement',
    fromConflictResolution = false
  ) => {
    try {
      const { data } = await api.patch(`/driver/routes/${route.id}/seats`, { action, amount: 1 });
      setRoutes((prev) => prev.map((r) => (r.id === route.id ? { ...r, ...data } : r)));
      if (detailRoute?.id === route.id) {
        setDetailRoute((prev) => (prev ? { ...prev, ...data } : prev));
      }
      await loadRoutes();
      showToast(action === 'increment' ? 'Se sumo 1 cupo' : 'Se resto 1 cupo', 'success');
    } catch (error: any) {
      const backendMessage = error?.response?.data?.message ?? 'No se pudieron cambiar cupos';
      if (
        action === 'decrement' &&
        !fromConflictResolution &&
        String(backendMessage).toLowerCase().includes('reservas activas')
      ) {
        try {
          const { data } = await api.get(`/driver/routes/${route.id}/reservations`);
          const activeOnly = (data as ReservationItem[]).filter((r) => r.status === 'ACTIVE');
          setDecrementConflict({
            routeId: route.id,
            routeTitle: `${route.origin} -> ${route.destination}`,
            items: activeOnly
          });
          return;
        } catch {
          showToast('No se pudo consultar las reservas activas para descontar cupo', 'error');
          return;
        }
      }
      showToast(backendMessage, 'error');
    }
  };

  const loadReservations = async (routeId: number, routeTitle: string) => {
    try {
      setSelectedRouteId(routeId);
      setSelectedRouteTitle(routeTitle);
      const { data } = await api.get(`/driver/routes/${routeId}/reservations`);
      setReservations(data);
    } catch (error: any) {
      showToast(error?.response?.data?.message ?? 'No se pudieron cargar reservas', 'error');
    }
  };

  const removeReservationAndDecrement = async (
    routeId: number,
    reservationId: number,
    routeTitle: string
  ) => {
    try {
      await api.post(`/driver/routes/${routeId}/reservations/${reservationId}/remove`);
      const route = routes.find((r) => r.id === routeId);
      if (route) {
        await changeSeats(route, 'decrement', true);
      } else {
        await loadRoutes();
      }
      setDecrementConflict(null);
      showToast(`Reserva removida y cupo descontado en ${routeTitle}`, 'success');
    } catch (error: any) {
      showToast(error?.response?.data?.message ?? 'No se pudo remover la reserva', 'error');
    }
  };

  const openEdit = (route: RouteItem) => {
    setEditingRoute(route);
    setEditForm({
      origin: route.origin,
      destination: route.destination,
      description: route.description,
      capacityMax: route.capacityMax,
      dayTimes: schedulesToMap(route.weekdaySchedules)
    });
  };

  const saveEdit = async () => {
    if (!editingRoute) return;
    try {
      await api.patch(`/driver/routes/${editingRoute.id}`, {
        origin: editForm.origin,
        destination: editForm.destination,
        description: editForm.description,
        capacityMax: editForm.capacityMax,
        weekdaySchedules: buildWeekdaySchedules(editForm.dayTimes)
      });
      setEditingRoute(null);
      await loadRoutes();
      showToast('Ruta actualizada', 'success');
    } catch (error: any) {
      showToast(error?.response?.data?.message ?? error?.message ?? 'No se pudo guardar', 'error');
    }
  };

  const routesWithActiveText = useMemo(
    () =>
      routes.map((r) => ({
        ...r,
        activeText: r.status === 'AVAILABLE' ? 'ACTIVA' : 'INACTIVA'
      })),
    [routes]
  );

  const renderDayCascade = (
    mode: EditMode,
    dayTimes: Record<WeekDay, string>,
    setDayTimes: (day: WeekDay, value: string) => void
  ) => (
    <div className="rounded-xl border border-green-200 bg-green-50 p-3">
      <p className="mb-2 text-sm font-semibold text-green-900">Horarios (lunes a sabado)</p>
      <div className="space-y-2">
        {WEEK_DAYS.map((day) => (
          <button
            key={day.key}
            type="button"
            className="flex w-full items-center justify-between rounded-xl border bg-white px-3 py-2 text-sm"
            onClick={() => setTimePicker({ mode, day: day.key, value: dayTimes[day.key] || '06:00' })}
          >
            <span>{day.label}</span>
            <span className="font-semibold text-green-800">{dayTimes[day.key] || 'Seleccionar hora'}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        className="mt-3 text-sm underline text-green-800"
        onClick={() => setTimePicker({ mode, day: 'ALL', value: '06:00' })}
      >
        Misma hora para todos
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      <SectionHeader title="Panel Conductor" subtitle="Gestiona tus rutas y reservas" />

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

      <div className="card">
        <h2 className="font-semibold text-lg">Crear ruta</h2>
        <form className="mt-3 grid gap-4 md:grid-cols-2 md:items-stretch" onSubmit={createRoute}>
          <div className="space-y-3 flex flex-col">
            <input
              className="w-full border rounded-xl px-3 py-2"
              placeholder="Punto de encuentro (inicio)"
              value={form.origin}
              onChange={(e) => setForm((prev) => ({ ...prev, origin: e.target.value }))}
              required
            />
            <input
              className="w-full border rounded-xl px-3 py-2"
              placeholder="Punto final"
              value={form.destination}
              onChange={(e) => setForm((prev) => ({ ...prev, destination: e.target.value }))}
              required
            />
            <textarea
              className="border rounded-xl px-3 py-2 w-full h-[220px] md:h-[372px] resize-none"
              placeholder="Descripcion de la ruta"
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              required
            />
          </div>

          <div className="space-y-3">
            {renderDayCascade('create', form.dayTimes, (day, value) =>
              setForm((prev) => ({
                ...prev,
                dayTimes: { ...prev.dayTimes, [day]: value }
              }))
            )}
            <label className="text-sm text-green-800 flex flex-col">
              Cupo maximo (limite: {maxSeatsAllowed})
              <input
                className="border rounded-xl px-3 py-2 mt-1"
                type="number"
                min={1}
                max={maxSeatsAllowed}
                value={form.capacityMax}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    capacityMax: Math.max(1, Math.min(maxSeatsAllowed, Number(e.target.value) || 1))
                  }))
                }
                required
              />
            </label>
            <div className="flex justify-end">
              <button className="btn-primary px-6 py-2 text-sm" type="submit">
                Crear ruta
              </button>
            </div>
          </div>
        </form>
      </div>

      <div className="card">
        <h2 className="font-semibold text-lg">Rutas</h2>
        <div className="mt-3 space-y-3">
          {routesWithActiveText.map((route) => (
            <div key={route.id} className="rounded-2xl border border-gray-300 p-3">
              <div className="grid gap-4 md:grid-cols-[1fr_220px]">
                <div
                  className="rounded-2xl border border-green-200 bg-green-50 p-4 cursor-pointer"
                  onClick={() => setDetailRoute(route)}
                >
                  <p className="mb-2 text-sm font-semibold text-green-900">Estado: {route.activeText}</p>
                  <div>
                    <div className="flex items-stretch gap-3">
                      <div className="w-6 shrink-0">
                        <MapRouteVector />
                      </div>

                      <div className="flex-1">
                        <div className="rounded-xl border bg-white px-3 py-2">
                          <p className="text-xs text-green-700">Inicio</p>
                          <p className="text-base font-semibold tracking-wide text-green-900 uppercase">
                            {route.origin}
                          </p>
                        </div>
                        <div className="mt-2 rounded-xl border bg-white px-3 py-2">
                          <p className="text-xs text-green-700">Destino</p>
                          <p className="text-base font-semibold tracking-wide text-green-900 uppercase">
                            {route.destination}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 text-sm text-green-900">
                      <p>Cupos: {route.seatsAvailable}/{route.capacityMax}</p>
                    </div>

                    <div className="mt-3 flex items-center justify-center gap-4" onClick={(e) => e.stopPropagation()}>
                      <button
                        className="h-11 w-11 rounded-full border border-green-700 bg-white text-green-900 text-2xl font-semibold inline-flex items-center justify-center leading-none"
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => changeSeats(route, 'increment')}
                      >
                        +
                      </button>
                      <button
                        className="h-11 w-11 rounded-full border border-green-700 bg-white text-green-900 text-2xl font-semibold inline-flex items-center justify-center leading-none"
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => changeSeats(route, 'decrement')}
                      >
                        -
                      </button>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border bg-white p-3 flex flex-col items-center justify-center gap-3">
                  <button className="btn-secondary w-full" type="button" onClick={() => setRouteActive(route, route.status !== 'AVAILABLE')}>
                    {route.status === 'AVAILABLE' ? 'Inactivar' : 'Activar'}
                  </button>
                  <button className="btn-secondary w-full" type="button" onClick={() => openEdit(route)}>
                    Editar
                  </button>
                  <button
                    className="btn-primary w-full"
                    type="button"
                    onClick={() => loadReservations(route.id, `${route.origin} -> ${route.destination}`)}
                  >
                    Ver reservas
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {detailRoute && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4" onClick={() => setDetailRoute(null)}>
          <div className="w-full max-w-lg rounded-2xl bg-white p-4 shadow-soft" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-semibold">Detalle de ruta</h3>
              <button className="btn-secondary" onClick={() => setDetailRoute(null)}>
                Cerrar
              </button>
            </div>
            <div className="space-y-2 text-sm text-green-900">
              <p><b>Inicio:</b> {detailRoute.origin}</p>
              <p><b>Final:</b> {detailRoute.destination}</p>
              <p><b>Horarios:</b> {formatSchedules(detailRoute.weekdaySchedules)}</p>
              <p><b>Estado:</b> {detailRoute.status === 'AVAILABLE' ? 'ACTIVA' : 'INACTIVA'}</p>
              <p><b>Cupos:</b> {detailRoute.seatsAvailable}/{detailRoute.capacityMax}</p>
              <p><b>Descripcion:</b> {detailRoute.description}</p>
            </div>
          </div>
        </div>
      )}

      {selectedRouteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4" onClick={() => setSelectedRouteId(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-4 shadow-soft" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="font-semibold">{selectedRouteTitle || `Reservas ruta #${selectedRouteId}`}</h3>
              <button className="btn-secondary" onClick={() => setSelectedRouteId(null)}>
                Cerrar
              </button>
            </div>
            <div className="max-h-80 overflow-auto space-y-2">
              {reservations.map((item) => (
                <div key={item.id} className="rounded-xl border p-3">
                  <p className="font-medium">{item.student.fullName}</p>
                  <p className="text-sm">Celular: {item.student.phone}</p>
                  <p className="text-sm">Estado reserva: {item.status}</p>
                </div>
              ))}
              {reservations.length === 0 && <p className="text-sm">Sin reservas todavia.</p>}
            </div>
          </div>
        </div>
      )}

      {editingRoute && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4" onClick={() => setEditingRoute(null)}>
          <div className="w-full max-w-3xl rounded-2xl bg-white p-4 shadow-soft" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="font-semibold">Editar ruta</h3>
              <button className="btn-secondary" onClick={() => setEditingRoute(null)}>
                Cerrar
              </button>
            </div>

            <div className="grid items-stretch gap-4 md:grid-cols-2">
              <div className="space-y-3">
                <input
                  className="w-full border rounded-xl px-3 py-2"
                  placeholder="Punto de encuentro (inicio)"
                  value={editForm.origin}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, origin: e.target.value }))}
                />
                <input
                  className="w-full border rounded-xl px-3 py-2"
                  placeholder="Punto final"
                  value={editForm.destination}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, destination: e.target.value }))}
                />
                <textarea
                  className="border rounded-xl px-3 py-2 w-full h-[220px] md:h-[372px] resize-none"
                  placeholder="Descripcion de la ruta"
                  value={editForm.description}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, description: e.target.value }))}
                />
              </div>

              <div className="flex h-full flex-col">
                <div className="space-y-3">
                  {renderDayCascade('edit', editForm.dayTimes, (day, value) =>
                    setEditForm((prev) => ({
                      ...prev,
                      dayTimes: { ...prev.dayTimes, [day]: value }
                    }))
                  )}
                  <label className="flex flex-col text-sm text-green-800">
                    Cupo maximo (limite: {maxSeatsAllowed})
                    <input
                      className="mt-1 rounded-xl border px-3 py-2"
                      type="number"
                      min={1}
                      max={maxSeatsAllowed}
                      value={editForm.capacityMax}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          capacityMax: Math.max(1, Math.min(maxSeatsAllowed, Number(e.target.value) || 1))
                        }))
                      }
                    />
                  </label>
                </div>

                <div className="mt-3 flex justify-end gap-2">
                  <button className="btn-secondary" onClick={() => setEditingRoute(null)}>
                    Cancelar
                  </button>
                  <button className="btn-primary" onClick={() => void saveEdit()}>
                    Guardar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {timePicker && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 p-4" onClick={() => setTimePicker(null)}>
          <div className="w-full max-w-[300px] rounded-2xl bg-white p-3 shadow-soft" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-semibold mb-2">Seleccionar hora</h3>
            <p className="text-sm mb-2">
              {timePicker.day === 'ALL'
                ? 'Todos los dias'
                : WEEK_DAYS.find((d) => d.key === timePicker.day)?.label}
            </p>
            <input
              className="w-full border rounded-xl px-3 py-2"
              type="time"
              value={timePicker.value}
              onChange={(e) => setTimePicker((prev) => (prev ? { ...prev, value: e.target.value } : prev))}
            />
            <div className="mt-3 flex justify-end gap-2">
              <button className="btn-secondary" onClick={() => setTimePicker(null)}>
                Cancelar
              </button>
              <button
                className="btn-primary"
                onClick={() => {
                  if (timePicker.day === 'ALL') {
                    const fullDayMap: Record<WeekDay, string> = {
                      MONDAY: timePicker.value,
                      TUESDAY: timePicker.value,
                      WEDNESDAY: timePicker.value,
                      THURSDAY: timePicker.value,
                      FRIDAY: timePicker.value,
                      SATURDAY: timePicker.value
                    };
                    if (timePicker.mode === 'create') {
                      setForm((prev) => ({ ...prev, dayTimes: fullDayMap }));
                    } else {
                      setEditForm((prev) => ({ ...prev, dayTimes: fullDayMap }));
                    }
                    setTimePicker(null);
                    return;
                  }

                  if (timePicker.mode === 'create') {
                    setForm((prev) => ({
                      ...prev,
                      dayTimes: { ...prev.dayTimes, [timePicker.day as WeekDay]: timePicker.value }
                    }));
                  } else {
                    setEditForm((prev) => ({
                      ...prev,
                      dayTimes: { ...prev.dayTimes, [timePicker.day as WeekDay]: timePicker.value }
                    }));
                  }
                  setTimePicker(null);
                }}
              >
                Guardar hora
              </button>
            </div>
          </div>
        </div>
      )}

      {decrementConflict && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/35 p-4"
          onClick={() => setDecrementConflict(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-4 shadow-soft"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-semibold">No se puede descontar cupo</h3>
            <p className="mt-1 text-sm text-green-800">
              Hay reservas activas en {decrementConflict.routeTitle}. Puedes remover una reserva para continuar.
            </p>

            <div className="mt-3 max-h-72 space-y-2 overflow-auto">
              {decrementConflict.items.map((item) => (
                <div key={item.id} className="rounded-xl border p-3">
                  <p className="font-medium">{item.student.fullName}</p>
                  <p className="text-sm">Celular: {item.student.phone}</p>
                  <button
                    className="btn-secondary mt-2"
                    onClick={() =>
                      removeReservationAndDecrement(
                        decrementConflict.routeId,
                        item.id,
                        decrementConflict.routeTitle
                      )
                    }
                  >
                    Remover reserva y descontar cupo
                  </button>
                </div>
              ))}
              {decrementConflict.items.length === 0 && (
                <p className="text-sm">No hay reservas activas para remover.</p>
              )}
            </div>

            <div className="mt-3 flex justify-end">
              <button className="btn-secondary" onClick={() => setDecrementConflict(null)}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
