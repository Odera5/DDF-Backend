ALTER TABLE "Patient"
ADD COLUMN "color" JSONB,
ADD COLUMN "visits" JSONB,
ADD COLUMN "plan" JSONB,
ADD COLUMN "billingSummary" JSONB,
ADD COLUMN "billingRows" JSONB,
ADD COLUMN "chartDetails" JSONB,
ADD COLUMN "labFiles" JSONB;
