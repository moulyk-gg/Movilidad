import { useEffect, useMemo, useRef, useState } from 'react';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { api } from '../../services/api';
import type { AdminUserItem, DriverApplication, Role } from '../../types';

interface ActiveDriver {
  id: number;
  fullName: string;
  phone: string;
  username: string;
  status: 'ACTIVE' | 'INACTIVE';
  driverProfile: {
    cedula: string;
    licencia: string;
    placa: string;
    vehicleType: string;
    seatCount: number;
    vehicleDescription: string;
    driverPhotoUrl: string;
    vehiclePhotoUrl: string;
    cedulaFileUrl: string;
    licenciaFileUrl: string;
  };
}

interface EditableUser extends AdminUserItem {
  editing?: boolean;
}

export function AdminDashboardPage() {
  const API_BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  const assetUrl = (value?: string | null) => {
    if (!value) return '';
    if (value.startsWith('http')) return value;
    return `${API_BASE}${value.startsWith('/') ? '' : '/'}${value}`;
  };

  const [applications, setApplications] = useState<DriverApplication[]>([]);
  const [activeDrivers, setActiveDrivers] = useState<ActiveDriver[]>([]);
  const [users, setUsers] = useState<EditableUser[]>([]);
  const [originalUsers, setOriginalUsers] = useState<Record<number, AdminUserItem>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error'; visible: boolean } | null>(null);

  const [userRoleFilter, setUserRoleFilter] = useState<'ALL' | Role>('ALL');
  const [userNameSearch, setUserNameSearch] = useState('');
  const [docPlateSearch, setDocPlateSearch] = useState('');
  const [driverSearch, setDriverSearch] = useState('');

  const isEditingRef = useRef(false);
  const [selectedApplication, setSelectedApplication] = useState<DriverApplication | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ title: string; url: string; kind: 'image' | 'pdf' } | null>(null);
  const [openDriverMenuId, setOpenDriverMenuId] = useState<number | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ text, type, visible: true });
  };

  const openDocPreview = (title: string, rawUrl: string, forcedKind?: 'image' | 'pdf') => {
    const url = assetUrl(rawUrl);
    const lower = rawUrl.toLowerCase();
    const kind: 'image' | 'pdf' = forcedKind ?? (lower.endsWith('.pdf') ? 'pdf' : 'image');
    setPreviewDoc({ title, url, kind });
  };

  const load = async () => {
    try {
      setError('');
      const [appsRes, driversRes, usersRes] = await Promise.all([
        api.get('/admin/driver-applications?status=PENDING'),
        api.get('/admin/drivers/active'),
        api.get('/admin/users')
      ]);

      const loadedUsers = usersRes.data.map((u: AdminUserItem) => ({ ...u, editing: false }));
      const original: Record<number, AdminUserItem> = {};
      usersRes.data.forEach((u: AdminUserItem) => {
        original[u.id] = u;
      });

      setApplications(appsRes.data);
      setActiveDrivers(driversRes.data);
      setUsers(loadedUsers);
      setOriginalUsers(original);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'No se pudieron cargar los datos de administrador');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    isEditingRef.current = users.some((u) => Boolean(u.editing));
  }, [users]);

  useEffect(() => {
    const onDocClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('[data-driver-menu]')) {
        setOpenDriverMenuId(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (!toast?.visible) return;
    const hideTimer = window.setTimeout(() => {
      setToast((prev) => (prev ? { ...prev, visible: false } : prev));
    }, 2600);
    const clearTimer = window.setTimeout(() => setToast(null), 3200);
    return () => {
      window.clearTimeout(hideTimer);
      window.clearTimeout(clearTimer);
    };
  }, [toast]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => {
      if (!isEditingRef.current) {
        void load();
      }
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  const approve = async (id: number) => {
    try {
      const { data } = await api.post(`/admin/driver-applications/${id}/approve`);
      const credentialsMessage = `Credenciales creadas. Usuario: ${data.credentials.username} | Clave: ${data.credentials.password}. Conductor activado.`;
      showToast(credentialsMessage, 'success');
      setSelectedApplication(null);
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'No se pudo aprobar solicitud', 'error');
    }
  };

  const reject = async (id: number) => {
    try {
      await api.post(`/admin/driver-applications/${id}/reject`);
      showToast('Solicitud rechazada', 'success');
      setSelectedApplication(null);
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'No se pudo rechazar solicitud', 'error');
    }
  };

  const suspendDriver = async (userId: number) => {
    try {
      await api.patch(`/admin/users/${userId}/suspend`);
      showToast('Conductor suspendido', 'success');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'No se pudo suspender conductor', 'error');
    }
  };

  const toggleEdit = (id: number) => {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, editing: !u.editing } : u)));
  };

  const updateField = (id: number, field: keyof AdminUserItem, value: string) => {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, [field]: value } : u)));
  };

  const hasUserChanges = (user: EditableUser) => {
    const original = originalUsers[user.id];
    if (!original) return false;
    return (
      user.fullName !== original.fullName ||
      user.phone !== original.phone ||
      user.username !== original.username ||
      user.role !== original.role ||
      user.status !== original.status ||
      (user.passwordPlain ?? '') !== (original.passwordPlain ?? '')
    );
  };

  const saveUser = async (user: EditableUser) => {
    try {
      await api.patch(`/admin/users/${user.id}`, {
        fullName: user.fullName,
        phone: user.phone,
        username: user.username,
        role: user.role,
        status: user.status,
        password: user.passwordPlain?.trim() ? user.passwordPlain : undefined
      });
      showToast('Usuario actualizado', 'success');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'No se pudo actualizar usuario', 'error');
    }
  };

  const suspendUser = async (userId: number) => {
    try {
      await api.patch(`/admin/users/${userId}/suspend`);
      showToast('Usuario suspendido', 'success');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'No se pudo suspender usuario', 'error');
    }
  };

  const activateUser = async (userId: number) => {
    try {
      await api.patch(`/admin/users/${userId}/activate`);
      showToast('Usuario activado', 'success');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'No se pudo activar usuario', 'error');
    }
  };

  const deleteUser = async (userId: number) => {
    if (!window.confirm('Esta accion eliminara el usuario. Continuar?')) return;
    try {
      await api.delete(`/admin/users/${userId}`);
      showToast('Usuario eliminado', 'success');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'No se pudo eliminar usuario', 'error');
    }
  };

  const usersCount = useMemo(() => users.length, [users.length]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const roleMatch = userRoleFilter === 'ALL' || u.role === userRoleFilter;
      const nameTerm = userNameSearch.trim().toLowerCase();
      const nameMatch = !nameTerm || u.fullName.toLowerCase().includes(nameTerm) || (u.username ?? '').toLowerCase().includes(nameTerm);

      const docTerm = docPlateSearch.trim().toLowerCase();
      const docMatch = !docTerm || (u.driverProfile?.cedula ?? '').toLowerCase().includes(docTerm) || (u.driverProfile?.placa ?? '').toLowerCase().includes(docTerm);

      return roleMatch && nameMatch && docMatch;
    });
  }, [users, userRoleFilter, userNameSearch, docPlateSearch]);

  const passwordByUsername = useMemo(() => {
    const map: Record<string, string> = {};
    users.forEach((u) => {
      if (u.username) map[u.username] = u.passwordPlain ?? '(sin contrasena)';
    });
    return map;
  }, [users]);

  const filteredDrivers = useMemo(() => {
    const search = driverSearch.trim().toLowerCase();
    return activeDrivers.filter((d) => !search || d.fullName.toLowerCase().includes(search));
  }, [activeDrivers, driverSearch]);

  return (
    <div className="space-y-6">
      <SectionHeader title="Panel Administrador" subtitle="Solicitudes, conductores y usuarios" />

      {loading && <span className="text-sm text-green-700">Cargando...</span>}

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-5 z-[90] flex justify-center px-4">
          <div className={[
            'rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg transition-all duration-300',
            toast.type === 'success' ? 'bg-green-700' : 'bg-red-600',
            toast.visible ? 'translate-y-0 opacity-100' : '-translate-y-5 opacity-0'
          ].join(' ')}>
            {toast.text}
          </div>
        </div>
      )}

      {error && <div className="card text-red-600">{error}</div>}

      {selectedApplication && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-white p-4 shadow-soft">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-lg font-semibold">Detalle de solicitud conductor</h3>
              <button className="btn-secondary" onClick={() => setSelectedApplication(null)}>Cerrar</button>
            </div>

            <div className="mt-3 grid gap-4 md:grid-cols-[220px_1fr]">
              <div className="flex flex-col items-center rounded-2xl border border-gray-200 p-3">
                <img
                  src={assetUrl(selectedApplication.driverPhotoUrl || selectedApplication.vehiclePhotoUrl)}
                  alt={`Foto de ${selectedApplication.fullName}`}
                  className="h-40 w-40 rounded-full object-cover border"
                />
                <p className="mt-3 text-center font-semibold">{selectedApplication.fullName}</p>
                <p className="text-xs text-green-800">{selectedApplication.vehicleType}</p>
              </div>

              <div className="space-y-2 text-sm">
                <p><b>Celular:</b> {selectedApplication.phone}</p>
                <p><b>Cedula:</b> {selectedApplication.cedula}</p>
                <p><b>Licencia:</b> {selectedApplication.licencia}</p>
                <p><b>Placa:</b> {selectedApplication.placa}</p>
                <p><b>Asientos:</b> {selectedApplication.seatCount}</p>
                <p><b>Descripcion vehiculo:</b> {selectedApplication.vehicleDescription}</p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <button className="rounded-xl border border-gray-200 p-3 text-left hover:bg-gray-50" onClick={() => openDocPreview('Documento cedula', selectedApplication.cedulaFileUrl, 'pdf')}>
                <p className="font-semibold">Documento cedula</p>
                <p className="text-xs text-gray-600">Abrir archivo</p>
              </button>
              <button className="rounded-xl border border-gray-200 p-3 text-left hover:bg-gray-50" onClick={() => openDocPreview('Documento licencia', selectedApplication.licenciaFileUrl, 'pdf')}>
                <p className="font-semibold">Documento licencia</p>
                <p className="text-xs text-gray-600">Abrir archivo</p>
              </button>
              <button className="rounded-xl border border-gray-200 p-3 text-left hover:bg-gray-50" onClick={() => openDocPreview('Foto 3x4 conductor', selectedApplication.driverPhotoUrl, 'image')}>
                <p className="font-semibold">Foto 3x4 conductor</p>
                <p className="text-xs text-gray-600">Abrir imagen</p>
              </button>
              <button className="rounded-xl border border-gray-200 p-3 text-left hover:bg-gray-50" onClick={() => openDocPreview('Foto vehiculo', selectedApplication.vehiclePhotoUrl, 'image')}>
                <p className="font-semibold">Foto vehiculo</p>
                <p className="text-xs text-gray-600">Abrir imagen</p>
              </button>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-secondary" onClick={() => void reject(selectedApplication.id)}>Rechazar</button>
              <button className="btn-primary" onClick={() => void approve(selectedApplication.id)}>Aprobar</button>
            </div>
          </div>
        </div>
      )}

      {previewDoc && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4" onClick={() => setPreviewDoc(null)}>
          <div className="w-full max-w-4xl rounded-2xl bg-white p-4 shadow-soft" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold">{previewDoc.title}</h3>
              <button className="btn-secondary" onClick={() => setPreviewDoc(null)}>Cerrar</button>
            </div>
            <div className="h-[70vh] overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
              {previewDoc.kind === 'pdf' ? (
                <iframe title={previewDoc.title} src={previewDoc.url} className="h-full w-full" />
              ) : (
                <img src={previewDoc.url} alt={previewDoc.title} className="h-full w-full object-contain" />
              )}
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <h2 className="font-semibold text-lg">Solicitudes pendientes</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {applications.map((app) => (
            <div key={app.id} className="rounded-2xl overflow-hidden border border-green-100 bg-white shadow-soft">
              <div className="relative">
                <img src={assetUrl(app.driverPhotoUrl || app.vehiclePhotoUrl)} alt={`Foto de ${app.fullName}`} className="h-44 w-full object-cover" />
                <span className="absolute top-3 right-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-udec-dark">{app.vehicleType}</span>
              </div>
              <div className="p-4 space-y-1">
                <p className="font-semibold text-base">{app.fullName}</p>
                <p className="text-sm text-green-800">Cedula: {app.cedula}</p>
                <p className="text-sm text-green-800">Placa: {app.placa}</p>
                <p className="text-sm text-green-800">Asientos: {app.seatCount}</p>
              </div>
              <div className="px-4 pb-4">
                <button className="btn-primary w-full" onClick={() => setSelectedApplication(app)}>Ver detalles</button>
              </div>
            </div>
          ))}
          {applications.length === 0 && !loading && <p className="text-sm">No hay solicitudes pendientes.</p>}
        </div>
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-lg">Conductores activos</h2>
          <input className="w-full border rounded-xl px-3 py-2 sm:w-80" placeholder="Buscar conductor por nombre" value={driverSearch} onChange={(e) => setDriverSearch(e.target.value)} />
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredDrivers.map((driver) => (
            <div key={driver.id} className="rounded-2xl border border-green-100 bg-white shadow-soft">
              <div className="relative overflow-hidden rounded-t-2xl">
                <img src={assetUrl(driver.driverProfile.driverPhotoUrl || driver.driverProfile.vehiclePhotoUrl)} alt={`Foto de ${driver.fullName}`} className="h-44 w-full object-cover" />
                <span className="absolute top-3 right-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-udec-dark">{driver.driverProfile.vehicleType}</span>
              </div>

              <div className="p-4 space-y-1">
                <p className="font-semibold text-base">{driver.fullName}</p>
                <p className="text-sm text-green-800">Usuario: {driver.username}</p>
                <p className="text-sm text-green-800">Tel: {driver.phone}</p>
                <p className="text-sm text-green-800">Placa: {driver.driverProfile.placa}</p>
                <p className="text-xs break-all text-green-800">Contrasena: {passwordByUsername[driver.username] ?? '(sin contrasena)'}</p>
              </div>

              <div className="relative flex justify-end px-4 pb-4" data-driver-menu>
                <button className="btn-secondary" onClick={(e) => { e.stopPropagation(); setOpenDriverMenuId((prev) => (prev === driver.id ? null : driver.id)); }}>
                  Opcion
                </button>
                {openDriverMenuId === driver.id && (
                  <div className="absolute right-4 top-4 z-50 flex min-w-44 flex-col gap-2 rounded-xl border border-gray-200 bg-white p-2 shadow-soft">
                    <button className="btn-secondary" onClick={() => { setOpenDriverMenuId(null); void suspendDriver(driver.id); }}>
                      Suspender
                    </button>
                    <button className="btn-secondary" onClick={() => { setOpenDriverMenuId(null); void deleteUser(driver.id); }}>
                      Eliminar
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
          {filteredDrivers.length === 0 && <p className="text-sm">No hay conductores con ese nombre.</p>}
        </div>
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-lg">Usuarios ({usersCount})</h2>
          <div className="flex w-full flex-wrap gap-2 lg:w-auto">
            <input className="w-full border rounded-xl px-3 py-2 sm:w-64" placeholder="Buscar por nombre o usuario" value={userNameSearch} onChange={(e) => setUserNameSearch(e.target.value)} />
            <input className="w-full border rounded-xl px-3 py-2 sm:w-56" placeholder="Buscar por cedula o placa" value={docPlateSearch} onChange={(e) => setDocPlateSearch(e.target.value)} />
            <select className="w-full border rounded-xl px-3 py-2 sm:w-44" value={userRoleFilter} onChange={(e) => setUserRoleFilter(e.target.value as 'ALL' | Role)}>
              <option value="ALL">Todos</option>
              <option value="ADMIN">Admin</option>
              <option value="DRIVER">Conductor</option>
              <option value="STUDENT">Estudiante</option>
            </select>
          </div>
        </div>

        <div className="mt-3 space-y-3 md:hidden">
          {filteredUsers.map((user) => {
            const changed = hasUserChanges(user);
            return (
              <div key={user.id} className="rounded-2xl border border-green-100 bg-white p-3 shadow-soft">
                <div className="space-y-1 text-sm">
                  <p className="font-semibold">{user.fullName}</p>
                  <p>Usuario: {user.username ?? '-'}</p>
                  <p>Rol: {user.role}</p>
                  <p>Estado: {user.status}</p>
                  <p>Cedula: {user.driverProfile?.cedula ?? '-'}</p>
                  <p>Placa: {user.driverProfile?.placa ?? '-'}</p>
                  <p className="break-all">Contrasena: {user.passwordPlain ?? '(sin contrasena)'}</p>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button className="btn-secondary" onClick={() => toggleEdit(user.id)}>{user.editing ? 'Cancelar' : 'Editar'}</button>
                  <button className="btn-secondary" onClick={() => (user.status === 'ACTIVE' ? suspendUser(user.id) : activateUser(user.id))}>{user.status === 'ACTIVE' ? 'Suspender' : 'Activar'}</button>
                  <button className="btn-secondary" onClick={() => void deleteUser(user.id)}>Eliminar</button>
                </div>

                {user.editing && (
                  <div className="mt-3 overflow-hidden rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-3 shadow-soft">
                    <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-green-800">Edicion de usuario</div>
                    <div className="grid grid-cols-1 gap-3">
                      <label className="space-y-1"><span className="text-xs font-medium text-green-900">Nombre</span><input className="w-full border rounded-xl px-3 py-2 bg-white" value={user.fullName} onChange={(e) => updateField(user.id, 'fullName', e.target.value)} /></label>
                      <label className="space-y-1"><span className="text-xs font-medium text-green-900">Telefono</span><input className="w-full border rounded-xl px-3 py-2 bg-white" value={user.phone} onChange={(e) => updateField(user.id, 'phone', e.target.value)} /></label>
                      <label className="space-y-1"><span className="text-xs font-medium text-green-900">Usuario</span><input className="w-full border rounded-xl px-3 py-2 bg-white" value={user.username ?? ''} onChange={(e) => updateField(user.id, 'username', e.target.value)} /></label>
                      <label className="space-y-1"><span className="text-xs font-medium text-green-900">Contrasena</span><input className="w-full border rounded-xl px-3 py-2 bg-white" value={user.passwordPlain ?? ''} onChange={(e) => updateField(user.id, 'passwordPlain', e.target.value)} /></label>
                      <label className="space-y-1"><span className="text-xs font-medium text-green-900">Rol</span><select className="w-full border rounded-xl px-3 py-2 bg-white" value={user.role} onChange={(e) => updateField(user.id, 'role', e.target.value)}><option value="ADMIN">ADMIN</option><option value="DRIVER">DRIVER</option><option value="STUDENT">STUDENT</option></select></label>
                      <label className="space-y-1"><span className="text-xs font-medium text-green-900">Estado</span><select className="w-full border rounded-xl px-3 py-2 bg-white" value={user.status} onChange={(e) => updateField(user.id, 'status', e.target.value)}><option value="ACTIVE">ACTIVE</option><option value="INACTIVE">INACTIVE</option></select></label>
                    </div>
                    {changed && (<div className="mt-3 flex justify-end"><button className="btn-primary" onClick={() => void saveUser(user)}>Guardar</button></div>)}
                  </div>
                )}
              </div>
            );
          })}
          {filteredUsers.length === 0 && !loading && <p className="text-sm px-1 py-2">No hay usuarios para ese filtro.</p>}
        </div>

        <div className="mt-3 hidden md:block">
          <div>
            <div className="grid grid-cols-12 gap-2 px-3 py-2 text-xs font-semibold text-green-900 border-b">
              <div className="col-span-2">Nombre</div>
              <div className="col-span-2">Usuario</div>
              <div className="col-span-1">Rol</div>
              <div className="col-span-1">Estado</div>
              <div className="col-span-2">Cedula</div>
              <div className="col-span-1">Placa</div>
              <div className="col-span-1">Contrasena</div>
              <div className="col-span-2 text-right">Acciones</div>
            </div>

            {filteredUsers.map((user) => {
              const changed = hasUserChanges(user);
              return (
                <div key={user.id} className="border-b last:border-b-0">
                  <div className="grid grid-cols-12 gap-2 px-3 py-3 text-sm items-center">
                    <div className="col-span-2 truncate" title={user.fullName}>{user.fullName}</div>
                    <div className="col-span-2 truncate" title={user.username ?? '-'}>{user.username ?? '-'}</div>
                    <div className="col-span-1 truncate" title={user.role}>{user.role}</div>
                    <div className="col-span-1 truncate" title={user.status}>{user.status}</div>
                    <div className="col-span-2 truncate" title={user.driverProfile?.cedula ?? '-'}>{user.driverProfile?.cedula ?? '-'}</div>
                    <div className="col-span-1 truncate" title={user.driverProfile?.placa ?? '-'}>{user.driverProfile?.placa ?? '-'}</div>
                    <div className="col-span-1 overflow-hidden text-ellipsis whitespace-nowrap pr-2" title={user.passwordPlain ?? '(sin contrasena)'}>{user.passwordPlain ?? '(sin contrasena)'}</div>
                    <div className="col-span-2 flex flex-nowrap justify-end gap-2">
                      <button className="btn-secondary" onClick={() => toggleEdit(user.id)}>{user.editing ? 'Cancelar' : 'Editar'}</button>
                      <details className="relative">
                        <summary className="btn-secondary inline-block cursor-pointer">Opcion</summary>
                        <div className="mt-2 flex min-w-32 flex-col gap-2 rounded-xl border bg-white p-2 shadow-soft md:absolute md:right-0 md:top-full md:z-20">
                          <button className="btn-secondary" onClick={() => (user.status === 'ACTIVE' ? suspendUser(user.id) : activateUser(user.id))}>{user.status === 'ACTIVE' ? 'Suspender' : 'Activar'}</button>
                          <button className="btn-secondary" onClick={() => void deleteUser(user.id)}>Eliminar</button>
                        </div>
                      </details>
                    </div>
                  </div>

                  {user.editing && (
                    <div className="px-3 pb-4">
                      <div className="overflow-hidden rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-3 shadow-soft sm:p-4">
                        <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-green-800">Edicion de usuario</div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <label className="space-y-1"><span className="text-xs font-medium text-green-900">Nombre</span><input className="w-full border rounded-xl px-3 py-2 bg-white" placeholder="Nombre" value={user.fullName} onChange={(e) => updateField(user.id, 'fullName', e.target.value)} /></label>
                          <label className="space-y-1"><span className="text-xs font-medium text-green-900">Telefono</span><input className="w-full border rounded-xl px-3 py-2 bg-white" placeholder="Telefono" value={user.phone} onChange={(e) => updateField(user.id, 'phone', e.target.value)} /></label>
                          <label className="space-y-1"><span className="text-xs font-medium text-green-900">Usuario</span><input className="w-full border rounded-xl px-3 py-2 bg-white" placeholder="Usuario" value={user.username ?? ''} onChange={(e) => updateField(user.id, 'username', e.target.value)} /></label>
                          <label className="space-y-1"><span className="text-xs font-medium text-green-900">Contrasena</span><input className="w-full border rounded-xl px-3 py-2 bg-white" placeholder="Contrasena" value={user.passwordPlain ?? ''} onChange={(e) => updateField(user.id, 'passwordPlain', e.target.value)} /></label>
                          <label className="space-y-1"><span className="text-xs font-medium text-green-900">Rol</span><select className="w-full border rounded-xl px-3 py-2 bg-white" value={user.role} onChange={(e) => updateField(user.id, 'role', e.target.value)}><option value="ADMIN">ADMIN</option><option value="DRIVER">DRIVER</option><option value="STUDENT">STUDENT</option></select></label>
                          <label className="space-y-1"><span className="text-xs font-medium text-green-900">Estado</span><select className="w-full border rounded-xl px-3 py-2 bg-white" value={user.status} onChange={(e) => updateField(user.id, 'status', e.target.value)}><option value="ACTIVE">ACTIVE</option><option value="INACTIVE">INACTIVE</option></select></label>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                          {changed && <button className="btn-primary" onClick={() => void saveUser(user)}>Guardar</button>}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {filteredUsers.length === 0 && !loading && <p className="text-sm px-3 py-3">No hay usuarios para ese filtro.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
