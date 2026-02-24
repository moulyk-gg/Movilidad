import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaClient, Role, RouteStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Movilidad Universitaria E2E', () => {
  let app: INestApplication;
  const prisma = new PrismaClient();

  beforeAll(async () => {
    await resetDatabase();
    await seedMinimumData();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule]
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true
      })
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('Auth: register student -> login -> me', async () => {
    const username = `student_${Date.now()}`;

    await request(app.getHttpServer())
      .post('/auth/register-student')
      .send({
        fullName: 'Student Test',
        phone: '3001002000',
        username,
        password: 'Student123*'
      })
      .expect(201);

    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username, password: 'Student123*' })
      .expect(201);

    const token = loginRes.body.accessToken as string;
    expect(token).toBeDefined();

    const meRes = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(meRes.body.role).toBe('STUDENT');
    expect(meRes.body.username).toBe(username);
  });

  it('Admin: approve driver application and generated credentials can login', async () => {
    await request(app.getHttpServer())
      .post('/auth/apply-driver')
      .send({
        fullName: 'Conductor Test',
        phone: '3001112233',
        cedula: `99${Date.now()}`,
        licencia: 'LIC-T-E2E',
        placa: `E2E${Math.floor(Math.random() * 900 + 100)}`,
        vehicleType: 'Auto',
        vehicleDescription: 'Auto de pruebas',
        vehiclePhotoUrl: 'https://picsum.photos/640/362'
      })
      .expect(201);

    const adminLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'admin', password: 'Admin123*' })
      .expect(201);

    const adminToken = adminLogin.body.accessToken as string;

    const pendingRes = await request(app.getHttpServer())
      .get('/admin/driver-applications?status=PENDING')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(Array.isArray(pendingRes.body)).toBe(true);
    expect(pendingRes.body.length).toBeGreaterThan(0);

    const latestApp = pendingRes.body[0];

    const approveRes = await request(app.getHttpServer())
      .post(`/admin/driver-applications/${latestApp.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    expect(approveRes.body.credentials.username).toBeDefined();
    expect(approveRes.body.credentials.password).toBeDefined();

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        username: approveRes.body.credentials.username,
        password: approveRes.body.credentials.password
      })
      .expect(201);
  });

  it('Student: reserve route decrements seats and duplicate reserve is rejected', async () => {
    const studentUsername = `reserve_${Date.now()}`;

    await request(app.getHttpServer())
      .post('/auth/register-student')
      .send({
        fullName: 'Reserva Student',
        phone: '3004445566',
        username: studentUsername,
        password: 'Student123*'
      })
      .expect(201);

    const studentLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: studentUsername, password: 'Student123*' })
      .expect(201);

    const studentToken = studentLogin.body.accessToken as string;

    const routesRes = await request(app.getHttpServer())
      .get('/student/routes')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(200);

    expect(Array.isArray(routesRes.body)).toBe(true);
    expect(routesRes.body.length).toBeGreaterThan(0);

    const route = routesRes.body[0];
    const seatsBefore = route.seatsAvailable as number;

    await request(app.getHttpServer())
      .post(`/student/routes/${route.id}/reserve`)
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(201);

    const detailAfter = await request(app.getHttpServer())
      .get(`/student/routes/${route.id}`)
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(200);

    expect(detailAfter.body.seatsAvailable).toBe(seatsBefore - 1);

    await request(app.getHttpServer())
      .post(`/student/routes/${route.id}/reserve`)
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(409);
  });

  async function resetDatabase() {
    await prisma.$transaction([
      prisma.reservation.deleteMany(),
      prisma.route.deleteMany(),
      prisma.driverProfile.deleteMany(),
      prisma.driverApplication.deleteMany(),
      prisma.user.deleteMany()
    ]);
  }

  async function seedMinimumData() {
    const adminHash = await bcrypt.hash('Admin123*', 10);

    await prisma.user.create({
      data: {
        role: Role.ADMIN,
        username: 'admin',
        passwordHash: adminHash,
        fullName: 'Admin E2E',
        phone: '3000000000'
      }
    });

    const driverHash = await bcrypt.hash('Driver123*', 10);
    const driver = await prisma.user.create({
      data: {
        role: Role.DRIVER,
        username: 'driver_e2e',
        passwordHash: driverHash,
        fullName: 'Driver E2E',
        phone: '3112223344'
      }
    });

    await prisma.driverProfile.create({
      data: {
        userId: driver.id,
        cedula: '123456789',
        licencia: 'LIC-E2E-01',
        placa: 'EEE222',
        vehicleType: 'Automovil',
        vehicleDescription: 'Vehiculo test',
        vehiclePhotoUrl: 'https://picsum.photos/640/363'
      }
    });

    await prisma.route.create({
      data: {
        driverUserId: driver.id,
        origin: 'Campus UdeC',
        destination: 'Centro',
        dayDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
        time: '08:00',
        description: 'Ruta e2e',
        capacityMax: 2,
        seatsAvailable: 2,
        status: RouteStatus.AVAILABLE
      }
    });
  }
});

