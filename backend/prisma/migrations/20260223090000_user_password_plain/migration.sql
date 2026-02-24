-- Add plain password field for admin-visible credentials management
ALTER TABLE "User"
ADD COLUMN "passwordPlain" TEXT;

