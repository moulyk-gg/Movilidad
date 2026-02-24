import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { api } from '../../services/api';
import type { RouteItem } from '../../types';

const dayLabel: Record<string, string> = {
  MONDAY: 'Lunes',
  TUESDAY: 'Martes',
  WEDNESDAY: 'Miercoles',
  THURSDAY: 'Jueves',
  FRIDAY: 'Viernes',
  SATURDAY: 'Sabado'
};

function scheduleText(route: RouteItem) {
  if (!route.weekdaySchedules || route.weekdaySchedules.length === 0) return route.time;
  return route.weekdaySchedules
    .map((s) => `${dayLabel[s.day] ?? s.day}: ${s.time}`)
    .join(' | ');
}

export function StudentRouteDetailPage() {
  const { id } = useParams();
  const [route, setRoute] = useState<RouteItem | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    api.get(`/student/routes/${id}`).then((res) => setRoute(res.data));
  }, [id]);

  const reserve = async () => {
    setMessage('');
    try {
      await api.post(`/student/routes/${id}/reserve`);
      setMessage('Reserva confirmada.');
      const { data } = await api.get(`/student/routes/${id}`);
      setRoute(data);
    } catch (error: any) {
      setMessage(error?.response?.data?.message ?? 'No se pudo reservar.');
    }
  };

  if (!route) return <p>Cargando...</p>;

  const phone = route.driver?.phone ?? '';

  return (
    <div className="card">
      <SectionHeader title="Detalle de ruta" />
      <p><b>Inicio:</b> {route.origin}</p>
      <p><b>Destino:</b> {route.destination}</p>
      <p><b>Horarios:</b> {scheduleText(route)}</p>
      <p><b>Descripcion:</b> {route.description}</p>
      <hr className="my-3" />
      <p><b>Conductor:</b> {route.driver?.fullName}</p>
      <p><b>Celular:</b> {phone}</p>
      <p><b>Vehiculo:</b> {route.driver?.driverProfile?.vehicleType} ({route.driver?.driverProfile?.placa})</p>
      <p><b>Cupos disponibles:</b> {route.seatsAvailable}</p>

      <div className="flex flex-wrap gap-3 mt-4">
        <button className="btn-primary" onClick={reserve}>Apartar cupo</button>
        {phone && (
          <a className="btn-secondary" href={`https://wa.me/57${phone}`} target="_blank" rel="noreferrer">
            Contactar WhatsApp
          </a>
        )}
        <Link to="/student" className="btn-secondary">Volver</Link>
      </div>
      {message && <p className="text-sm text-green-700 mt-3">{message}</p>}
    </div>
  );
}


