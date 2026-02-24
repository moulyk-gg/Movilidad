-- CreateEnum
CREATE TYPE "Role" AS ENUM ('STUDENT', 'DRIVER', 'ADMIN');

-- CreateEnum
CREATE TYPE "DriverApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "DriverProfileStatus" AS ENUM ('APPROVED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "RouteStatus" AS ENUM ('AVAILABLE', 'NOT_AVAILABLE', 'FULL');

-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('ACTIVE', 'CANCELLED');

-- CreateTable
CREATE TABLE "User" (
  "id" SERIAL NOT NULL,
  "role" "Role" NOT NULL,
  "username" TEXT,
  "passwordHash" TEXT,
  "fullName" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DriverApplication" (
  "id" SERIAL NOT NULL,
  "fullName" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "cedula" TEXT NOT NULL,
  "licencia" TEXT NOT NULL,
  "placa" TEXT NOT NULL,
  "vehicleType" TEXT NOT NULL,
  "vehicleDescription" TEXT NOT NULL,
  "vehiclePhotoUrl" TEXT NOT NULL,
  "status" "DriverApplicationStatus" NOT NULL DEFAULT 'PENDING',
  "reviewedAt" TIMESTAMP(3),
  "reviewedByAdminId" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DriverApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DriverProfile" (
  "id" SERIAL NOT NULL,
  "userId" INTEGER NOT NULL,
  "applicationId" INTEGER,
  "cedula" TEXT NOT NULL,
  "licencia" TEXT NOT NULL,
  "placa" TEXT NOT NULL,
  "vehicleType" TEXT NOT NULL,
  "vehicleDescription" TEXT NOT NULL,
  "vehiclePhotoUrl" TEXT NOT NULL,
  "status" "DriverProfileStatus" NOT NULL DEFAULT 'APPROVED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DriverProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Route" (
  "id" SERIAL NOT NULL,
  "driverUserId" INTEGER NOT NULL,
  "origin" TEXT NOT NULL,
  "destination" TEXT NOT NULL,
  "dayDate" TIMESTAMP(3) NOT NULL,
  "time" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "capacityMax" INTEGER NOT NULL,
  "seatsAvailable" INTEGER NOT NULL,
  "status" "RouteStatus" NOT NULL DEFAULT 'AVAILABLE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Route_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reservation" (
  "id" SERIAL NOT NULL,
  "routeId" INTEGER NOT NULL,
  "studentUserId" INTEGER NOT NULL,
  "status" "ReservationStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "cancelledAt" TIMESTAMP(3),
  CONSTRAINT "Reservation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE INDEX "DriverApplication_status_idx" ON "DriverApplication"("status");

-- CreateIndex
CREATE UNIQUE INDEX "DriverProfile_userId_key" ON "DriverProfile"("userId");
CREATE UNIQUE INDEX "DriverProfile_applicationId_key" ON "DriverProfile"("applicationId");
CREATE INDEX "DriverProfile_placa_idx" ON "DriverProfile"("placa");

-- CreateIndex
CREATE INDEX "Route_status_idx" ON "Route"("status");
CREATE INDEX "Route_dayDate_idx" ON "Route"("dayDate");

-- CreateIndex
CREATE INDEX "Reservation_routeId_status_idx" ON "Reservation"("routeId", "status");
CREATE INDEX "Reservation_studentUserId_status_idx" ON "Reservation"("studentUserId", "status");

-- AddForeignKey
ALTER TABLE "DriverApplication"
ADD CONSTRAINT "DriverApplication_reviewedByAdminId_fkey"
FOREIGN KEY ("reviewedByAdminId") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DriverProfile"
ADD CONSTRAINT "DriverProfile_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DriverProfile"
ADD CONSTRAINT "DriverProfile_applicationId_fkey"
FOREIGN KEY ("applicationId") REFERENCES "DriverApplication"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Route"
ADD CONSTRAINT "Route_driverUserId_fkey"
FOREIGN KEY ("driverUserId") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reservation"
ADD CONSTRAINT "Reservation_routeId_fkey"
FOREIGN KEY ("routeId") REFERENCES "Route"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reservation"
ADD CONSTRAINT "Reservation_studentUserId_fkey"
FOREIGN KEY ("studentUserId") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
