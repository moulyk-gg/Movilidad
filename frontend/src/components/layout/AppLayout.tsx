import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import logo from '../../styles/logo.png';

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const homePath =
    user?.role === 'ADMIN' ? '/admin' : user?.role === 'DRIVER' ? '/driver' : user?.role === 'STUDENT' ? '/student' : '/';

  return (
    <div className="min-h-screen">
      <header className="bg-white border-b border-green-100 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto h-[92px] px-4 flex items-center justify-between">
          <Link to={homePath} className="flex items-center gap-2 md:gap-3 font-semibold text-udec-dark text-xl md:text-3xl leading-none">
            <span className="flex h-14 w-14 md:h-16 md:w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg">
              <img
                src={logo}
                alt="Logo Movilidad Universitaria"
                className="h-full w-full object-cover object-center scale-[1.8]"
              />
            </span>
            <span>Movilidad Universitaria</span>
          </Link>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {user && <span className="text-sm text-green-800">{user.fullName}</span>}
            {user ? (
              <button
                className="btn-secondary"
                onClick={() => {
                  logout();
                  navigate('/');
                }}
              >
                Cerrar sesión
              </button>
            ) : (
              <Link className="btn-primary" to="/login">
                Iniciar sesión
              </Link>
            )}
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
