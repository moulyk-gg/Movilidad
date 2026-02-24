import { useState } from 'react';
import { api } from '../../services/api';

export function RegisterStudentPage() {
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    username: '',
    password: '',
    hasWhatsapp: false
  });
  const [message, setMessage] = useState('');

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');

    if (!/^\d{10}$/.test(form.phone)) {
      setMessage('El celular debe tener 10 digitos.');
      return;
    }

    if (!form.hasWhatsapp) {
      setMessage('Debes confirmar que el numero tiene WhatsApp.');
      return;
    }

    try {
      await api.post('/auth/register-student', {
        fullName: form.fullName,
        phone: form.phone,
        username: form.username,
        password: form.password
      });
      setMessage('Registro exitoso. Ya puedes iniciar sesion.');
      setForm({ fullName: '', phone: '', username: '', password: '', hasWhatsapp: false });
    } catch {
      setMessage('No fue posible registrar. Verifica datos.');
    }
  };

  return (
    <div className="max-w-lg mx-auto card">
      <h1 className="text-xl font-bold text-udec-dark">Registro de estudiante</h1>
      <form className="mt-4 grid gap-3" onSubmit={onSubmit}>
        <input className="border rounded-xl px-3 py-2" placeholder="Nombre completo" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        <input className="border rounded-xl px-3 py-2" placeholder="Celular (10 digitos)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <label className="flex items-center gap-2 text-sm text-green-800">
          <input type="checkbox" checked={form.hasWhatsapp} onChange={(e) => setForm({ ...form, hasWhatsapp: e.target.checked })} />
          Este numero tiene WhatsApp
        </label>
        <input className="border rounded-xl px-3 py-2" placeholder="Usuario" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
        <input className="border rounded-xl px-3 py-2" type="password" placeholder="Contrasena" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <button className="btn-primary">Registrarme</button>
      </form>
      {message && <p className="mt-3 text-sm text-green-700">{message}</p>}
    </div>
  );
}
