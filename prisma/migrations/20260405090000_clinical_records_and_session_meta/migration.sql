ALTER TABLE "Patient"
ADD COLUMN "clinicalRecords" JSONB;

ALTER TABLE "Session"
ADD COLUMN "sessionDate" TEXT,
ADD COLUMN "clinicianName" TEXT,
ADD COLUMN "recordId" TEXT;
