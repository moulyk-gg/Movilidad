import { useEffect, useState } from 'react';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { api } from '../../services/api';

interface ReservationItem {
  id: number;
  status: 'ACTIVE' | 'CANCELLED';
  cancellationNote?: string | null;
  route: {
    origin: string;
    destination: string;
    dayDate: string;
    time: string;
    weekdaySchedules?: Array<{ day: string; time: string }>;
    driver: {
      fullName: string;
      phone: string;
    };
  };
}

const dayLabel: Record<string, string> = {
  MONDAY: 'Lun',
  TUESDAY: 'Mar',
  WEDNESDAY: 'Mie',
  THURSDAY: 'Jue',
  FRIDAY: 'Vie',
  SATURDAY: 'Sab'
};

function scheduleText(route: ReservationItem['route']) {
  if (!route.weekdaySchedules || route.weekdaySchedules.length === 0) return route.time;
  return route.weekdaySchedules.map((s) => `${dayLabel[s.day] ?? s.day} ${s.time}`).join(' | ');
}

export function StudentReservationsPage() {
  const [items, setItems] = useState<ReservationItem[]>([]);

  const load = () => api.get('/student/reservations').then((res) => setItems(res.data));

  useEffect(() => {
    void load();
  }, []);

  const cancel = async (id: number) => {
    await api.post(`/student/reservations/${id}/cancel`);
    await load();
  };

  const remove = async (id: number) => {
    await api.delete(`/student/reservations/${id}`);
    await load();
  };

  return (
    <div>
      <SectionHeader title="Mis reservas" />
      <div className="space-y-3">
        {items.map((item) => (
          <div key={item.id} className="card">
            <p className="font-semibold">
              {item.route.origin} &rarr; {item.route.destination}
            </p>
            <p className="text-sm">Horarios: {scheduleText(item.route)}</p>
            <p className="text-sm">Conductor: {item.route.driver.fullName} ({item.route.driver.phone})</p>
            <p className="text-sm">
              Estado:{' '}
              {item.status === 'ACTIVE' ? 'ACTIVA' : item.cancellationNote ?? 'El conductor canceló esta ruta'}
            </p>
            {item.status === 'ACTIVE' && (
              <button className="mt-2 rounded-xl border border-red-700 bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700" onClick={() => void cancel(item.id)}>
                Cancelar reserva
              </button>
            )}
            {item.status === 'CANCELLED' && (
              <button className="mt-2 rounded-xl border border-red-700 bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700" onClick={() => void remove(item.id)}>
                Eliminar
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

