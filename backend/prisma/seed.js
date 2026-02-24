const { PrismaClient, Role, UserStatus } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  const adminUsername = process.env.ADMIN_USERNAME || 'admin';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin123*';
  const adminFullName = process.env.ADMIN_FULLNAME || 'Administrador General';
  const adminPhone = process.env.ADMIN_PHONE || '3000000000';

  const adminHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { username: adminUsername },
    update: {
      passwordHash: adminHash,
      passwordPlain: adminPassword,
      role: Role.ADMIN,
      status: UserStatus.ACTIVE,
      fullName: adminFullName,
      phone: adminPhone
    },
    create: {
      username: adminUsername,
      passwordHash: adminHash,
      passwordPlain: adminPassword,
      role: Role.ADMIN,
      status: UserStatus.ACTIVE,
      fullName: adminFullName,
      phone: adminPhone
    }
  });

  console.log('Seed completado: solo administrador principal.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
