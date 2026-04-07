CREATE TABLE "ImagingStudy" (
  "id" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "clinicalRecordId" TEXT,
  "orthancStudyId" TEXT,
  "studyInstanceUid" TEXT,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "modality" TEXT NOT NULL DEFAULT 'XRAY',
  "mimeType" TEXT,
  "studyDate" TEXT,
  "previewImageUrl" TEXT NOT NULL,
  "sourceType" TEXT NOT NULL DEFAULT 'UPLOAD',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "ImagingStudy_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ImagingStudy_orthancStudyId_key" ON "ImagingStudy"("orthancStudyId");
CREATE UNIQUE INDEX "ImagingStudy_studyInstanceUid_key" ON "ImagingStudy"("studyInstanceUid");
CREATE INDEX "ImagingStudy_patientId_idx" ON "ImagingStudy"("patientId");
CREATE INDEX "ImagingStudy_clinicalRecordId_idx" ON "ImagingStudy"("clinicalRecordId");
CREATE INDEX "ImagingStudy_createdAt_idx" ON "ImagingStudy"("createdAt");

ALTER TABLE "ImagingStudy"
ADD CONSTRAINT "ImagingStudy_patientId_fkey"
FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;
