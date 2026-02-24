import { useMemo, useState } from 'react';
import { api } from '../../services/api';

type VehicleType = 'MOTO' | 'CARRO';

export function ApplyDriverPage() {
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    cedula: '',
    licencia: '',
    placa: '',
    vehicleType: 'CARRO' as VehicleType,
    seatCount: '1',
    vehicleDescription: '',
    hasWhatsapp: false
  });

  const [files, setFiles] = useState<{
    cedulaFile: File | null;
    licenciaFile: File | null;
    driverPhoto: File | null;
    vehiclePhoto: File | null;
  }>({
    cedulaFile: null,
    licenciaFile: null,
    driverPhoto: null,
    vehiclePhoto: null
  });

  const [statusCedula, setStatusCedula] = useState('');
  const [message, setMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const seatHint = useMemo(
    () => (form.vehicleType === 'MOTO' ? 'Moto: solo 1 asiento' : 'Carro: maximo 4 asientos'),
    [form.vehicleType]
  );

  const driverPreview = useMemo(() => {
    if (!files.driverPhoto) return '';
    return URL.createObjectURL(files.driverPhoto);
  }, [files.driverPhoto]);

  const validate = () => {
    if (!/^\d{10}$/.test(form.phone)) {
      return 'El celular debe tener 10 digitos';
    }
    if (!form.hasWhatsapp) {
      return 'Debes confirmar que este numero tiene WhatsApp';
    }

    const seats = Number(form.seatCount);
    if (!Number.isInteger(seats) || seats <= 0) {
      return 'Asientos disponibles debe ser un entero positivo';
    }
    if (form.vehicleType === 'MOTO' && seats !== 1) {
      return 'Si es moto, asientos disponibles debe ser 1';
    }
    if (form.vehicleType === 'CARRO' && seats > 4) {
      return 'Si es carro, el maximo es 4 asientos';
    }

    const plate = form.placa.toUpperCase();
    const carPlate = /^[A-Z]{3}\d{3}$/;
    const motoPlate = /^[A-Z]{3}\d{2}[A-Z]$/;
    if (form.vehicleType === 'CARRO' && !carPlate.test(plate)) {
      return 'Placa carro invalida. Ejemplo: ABC123';
    }
    if (form.vehicleType === 'MOTO' && !motoPlate.test(plate)) {
      return 'Placa moto invalida. Ejemplo: ABC12D';
    }

    if (!files.cedulaFile || !files.licenciaFile || !files.driverPhoto || !files.vehiclePhoto) {
      return 'Debes adjuntar cedula, licencia, foto 3x4 y foto del vehiculo';
    }

    return null;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');

    const error = validate();
    if (error) {
      setMessage(error);
      return;
    }

    try {
      const payload = new FormData();
      payload.append('fullName', form.fullName);
      payload.append('phone', form.phone);
      payload.append('cedula', form.cedula);
      payload.append('licencia', form.licencia);
      payload.append('placa', form.placa.toUpperCase());
      payload.append('vehicleType', form.vehicleType);
      payload.append('seatCount', form.seatCount);
      payload.append('vehicleDescription', form.vehicleDescription);
      payload.append('hasWhatsapp', String(form.hasWhatsapp));

      payload.append('cedulaFile', files.cedulaFile as File);
      payload.append('licenciaFile', files.licenciaFile as File);
      payload.append('driverPhoto', files.driverPhoto as File);
      payload.append('vehiclePhoto', files.vehiclePhoto as File);

      await api.post('/auth/apply-driver', payload, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setMessage('Solicitud enviada. Puedes consultar estado por cedula.');
    } catch (error: any) {
      setMessage(error?.response?.data?.message ?? 'No fue posible enviar la solicitud.');
    }
  };

  const checkStatus = async () => {
    setStatusMessage('');
    try {
      const { data } = await api.get(`/driver/application/status/${statusCedula}`);
      setStatusMessage(`Estado actual: ${data.status}`);
    } catch {
      setStatusMessage('No se encontro solicitud para esa cedula.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="max-w-3xl mx-auto card">
        <h1 className="text-xl font-bold text-udec-dark">Solicitud de ingreso conductor</h1>

        <div className="mt-4 flex justify-center">
          <div className="h-28 w-28 overflow-hidden rounded-full border-2 border-green-200 bg-white shadow-sm">
            {driverPreview ? (
              <img src={driverPreview} alt="Foto 3x4 conductor" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs text-gray-500 text-center px-2">
                Foto 3x4
              </div>
            )}
          </div>
        </div>

        <form className="mt-4 grid gap-3" onSubmit={onSubmit}>
          <input className="border rounded-xl px-3 py-2" placeholder="Nombre completo" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
          <input className="border rounded-xl px-3 py-2" placeholder="Celular (10 digitos)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
          <label className="flex items-center gap-2 text-sm text-green-800">
            <input type="checkbox" checked={form.hasWhatsapp} onChange={(e) => setForm({ ...form, hasWhatsapp: e.target.checked })} />
            Este numero tiene WhatsApp
          </label>

          <input className="border rounded-xl px-3 py-2" placeholder="Cedula" value={form.cedula} onChange={(e) => setForm({ ...form, cedula: e.target.value })} required />
          <input className="border rounded-xl px-3 py-2" placeholder="Licencia" value={form.licencia} onChange={(e) => setForm({ ...form, licencia: e.target.value })} required />
          <input className="border rounded-xl px-3 py-2" placeholder="Placa" value={form.placa} onChange={(e) => setForm({ ...form, placa: e.target.value.toUpperCase() })} required />

          <select className="border rounded-xl px-3 py-2" value={form.vehicleType} onChange={(e) => setForm({ ...form, vehicleType: e.target.value as VehicleType, seatCount: e.target.value === 'MOTO' ? '1' : form.seatCount })}>
            <option value="CARRO">Carro</option>
            <option value="MOTO">Moto</option>
          </select>

          <input className="border rounded-xl px-3 py-2" type="number" min={1} max={form.vehicleType === 'MOTO' ? 1 : 4} placeholder="Asientos disponibles" value={form.seatCount} onChange={(e) => setForm({ ...form, seatCount: e.target.value })} required />
          <p className="text-xs text-green-700">{seatHint}</p>

          <textarea className="border rounded-xl px-3 py-2" placeholder="Descripcion del vehiculo" value={form.vehicleDescription} onChange={(e) => setForm({ ...form, vehicleDescription: e.target.value })} required />

          <div className="grid gap-3 md:grid-cols-2">
            <label className="rounded-xl border border-gray-200 bg-white p-3 text-sm">
              <p className="font-medium">Adjuntar cédula (archivo)</p>
              <input className="block mt-2 w-full" type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setFiles((prev) => ({ ...prev, cedulaFile: e.target.files?.[0] ?? null }))} required />
            </label>

            <label className="rounded-xl border border-gray-200 bg-white p-3 text-sm">
              <p className="font-medium">Adjuntar licencia (archivo)</p>
              <input className="block mt-2 w-full" type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setFiles((prev) => ({ ...prev, licenciaFile: e.target.files?.[0] ?? null }))} required />
            </label>

            <label className="rounded-xl border border-gray-200 bg-white p-3 text-sm">
              <p className="font-medium">Foto 3x4 del conductor</p>
              <input className="block mt-2 w-full" type="file" accept=".jpg,.jpeg,.png" onChange={(e) => setFiles((prev) => ({ ...prev, driverPhoto: e.target.files?.[0] ?? null }))} required />
            </label>

            <label className="rounded-xl border border-gray-200 bg-white p-3 text-sm">
              <p className="font-medium">Foto del vehiculo</p>
              <input className="block mt-2 w-full" type="file" accept=".jpg,.jpeg,.png" onChange={(e) => setFiles((prev) => ({ ...prev, vehiclePhoto: e.target.files?.[0] ?? null }))} required />
            </label>
          </div>

          <button className="btn-primary">Enviar solicitud</button>
        </form>

        {message && <p className="mt-3 text-sm text-green-700">{message}</p>}
      </div>

      <div className="max-w-3xl mx-auto card">
        <p className="font-medium">Consultar estado por cédula</p>
        <div className="flex gap-2 mt-2">
          <input className="border rounded-xl px-3 py-2 flex-1" placeholder="Cedula" value={statusCedula} onChange={(e) => setStatusCedula(e.target.value)} />
          <button className="btn-secondary" onClick={checkStatus}>Consultar</button>
        </div>
        {statusMessage && <p className="mt-3 text-sm text-green-700">{statusMessage}</p>}
      </div>
    </div>
  );
}
