-- CreateEnum
CREATE TYPE "VehicleType" AS ENUM ('MOTO', 'CARRO');

-- AlterTable
ALTER TABLE "DriverApplication"
  ADD COLUMN "seatCount" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "driverPhotoUrl" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "cedulaFileUrl" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "licenciaFileUrl" TEXT NOT NULL DEFAULT '';

-- Convert vehicleType from text to enum
ALTER TABLE "DriverApplication"
  ALTER COLUMN "vehicleType" TYPE "VehicleType"
  USING (CASE WHEN UPPER("vehicleType") = 'MOTO' THEN 'MOTO'::"VehicleType" ELSE 'CARRO'::"VehicleType" END);

-- AlterTable
ALTER TABLE "DriverProfile"
  ADD COLUMN "seatCount" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "driverPhotoUrl" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "cedulaFileUrl" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "licenciaFileUrl" TEXT NOT NULL DEFAULT '';

-- Convert vehicleType from text to enum
ALTER TABLE "DriverProfile"
  ALTER COLUMN "vehicleType" TYPE "VehicleType"
  USING (CASE WHEN UPPER("vehicleType") = 'MOTO' THEN 'MOTO'::"VehicleType" ELSE 'CARRO'::"VehicleType" END);
