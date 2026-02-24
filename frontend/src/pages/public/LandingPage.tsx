import { Link, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import logo from '../../styles/logo.png';
import { useAuth } from '../../context/AuthContext';

export function LandingPage() {
  const { user } = useAuth();

  if (user?.role === 'ADMIN') return <Navigate to="/admin" replace />;
  if (user?.role === 'DRIVER') return <Navigate to="/driver" replace />;
  if (user?.role === 'STUDENT') return <Navigate to="/student" replace />;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <div className="card bg-gradient-to-r from-udec-primary to-udec-dark text-white">
        <div className="flex items-center gap-3">
          <img
            src={logo}
            alt="Logo Movilidad Universitaria"
            className="h-16 w-16 md:h-20 md:w-20 rounded-xl object-cover object-center"
          />
          <h1 className="text-3xl font-bold">Movilidad Universitaria</h1>
        </div>
        <p className="mt-2 max-w-2xl">
          Plataforma para coordinar rutas universitarias entre estudiantes y conductores,
          con control administrativo y cupos en tiempo real.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link to="/login" className="btn-secondary">Iniciar sesión</Link>
          <Link to="/register-student" className="btn-primary bg-udec-accent text-udec-dark hover:bg-lime-400">Registro estudiante</Link>
          <Link to="/apply-driver" className="btn-primary">Solicitud conductor</Link>
        </div>
      </div>
    </motion.div>
  );
}
