# Movilidad Universitaria

Aplicación full-stack con paneles por rol (`ADMIN`, `DRIVER`, `STUDENT`).

## Stack
- Backend: NestJS + Prisma + PostgreSQL + JWT + RBAC
- Frontend: React + Vite + TypeScript + TailwindCSS + Framer Motion
- Infra local: Docker Compose (PostgreSQL)
- Deploy recomendado: Vercel (frontend) + Railway (backend + Postgres)

## Base de datos inicial (cero datos)
El seed quedó configurado para crear **solo el administrador principal**:
- Usuario: `admin` (o `ADMIN_USERNAME`)
- Clave: `Admin123*` (o `ADMIN_PASSWORD`)

No crea rutas, estudiantes ni conductores demo.

## Desarrollo local

### 1) Infraestructura
```bash
docker compose up -d
```

### 2) Backend
```bash
cd backend
npm install
cp .env.example .env
npx prisma generate
npx prisma migrate dev --name init
npm run seed
npm run start:dev
```

Backend: `http://localhost:3000`

### 3) Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Frontend: `http://localhost:5173`

## Reset completo de datos (dejar todo en cero + admin)
```bash
cd backend
npm run db:reset
```

## Deploy automatizado recomendado

## A) Backend en Railway
Crear servicio en Railway apuntando al directorio `backend`.

### Variables de entorno mínimas (Railway backend)
- `DATABASE_URL` (usar la de PostgreSQL de Railway)
- `JWT_SECRET` (obligatoria, larga)
- `JWT_EXPIRES_IN` (`1d`, por ejemplo)
- `CORS_ORIGIN` (dominio frontend, ejemplo: `https://tu-app.vercel.app`)
- `ADMIN_USERNAME` (ej. `admin`)
- `ADMIN_PASSWORD` (cámbiala en producción)
- `ADMIN_FULLNAME`
- `ADMIN_PHONE`
- `PORT` (Railway lo gestiona, pero puedes dejar `3000`)

### Comportamiento de deploy
Ya quedó configurado en `backend/railway.toml` y `backend/package.json`:
- Build estándar de Node/Nest.
- Start automático:
  - `prisma generate`
  - `prisma migrate deploy`
  - `npm run seed` (solo admin)
  - `node dist/main`

## B) Frontend en Vercel
Crear proyecto en Vercel apuntando al directorio `frontend`.

### Variables de entorno (Vercel frontend)
- `VITE_API_URL` = URL pública del backend Railway  
  ejemplo: `https://tu-backend.up.railway.app`

### Configuración ya incluida
- `frontend/vercel.json` con rewrite SPA para React Router.

## C) Publicar cambios desde Visual Studio Code
Con este esquema, cada push dispara deploy automático:
```bash
git add .
git commit -m "cambios"
git push
```

Railway y Vercel reconstruyen y publican la versión nueva.

## Dominio / URL personalizada
Sí es posible:
- Vercel: dominio personalizado para frontend.
- Railway: dominio personalizado para backend/API.

Al usar dominios finales, actualiza:
- `VITE_API_URL` en Vercel
- `CORS_ORIGIN` en Railway

## Endpoints principales

### Auth
- `POST /auth/register-student`
- `POST /auth/apply-driver`
- `POST /auth/login`
- `GET /auth/me`

### Admin
- `GET /admin/driver-applications?status=PENDING`
- `GET /admin/driver-applications/:id`
- `POST /admin/driver-applications/:id/approve`
- `POST /admin/driver-applications/:id/reject`
- `GET /admin/drivers/active`

### Driver
- `GET /driver/application/status/:cedula`
- `GET /driver/application/me`
- `GET /driver/routes`
- `POST /driver/routes`
- `PATCH /driver/routes/:id`
- `PATCH /driver/routes/:id/status`
- `PATCH /driver/routes/:id/seats`
- `GET /driver/routes/:id/reservations`

### Student
- `GET /student/routes`
- `GET /student/routes/:id`
- `POST /student/routes/:id/reserve`
- `GET /student/reservations`
- `POST /student/reservations/:id/cancel`
