# PACS Integration Plan

This project is not a PACS yet. The current image workflow is a browser image viewer attached to patient records. A proper PACS should be built by integrating a dedicated DICOM server instead of trying to store everything directly inside the React app or Prisma JSON fields.

## Recommended Architecture

Use three layers:

1. `Orthanc` as the DICOM/PACS server
2. `HDB-api` as the clinic workflow and authorization layer
3. `HDB-react` as the user-facing clinical dashboard

## What Each Layer Does

### Orthanc

- Stores DICOM studies, series, and instances
- Receives images from scanners or upload pipelines
- Exposes REST endpoints for study search and retrieval
- Handles DICOM metadata and image archive concerns

### HDB-api

- Maps PACS studies to local patients and dated visit records
- Enforces clinic auth and role permissions
- Stores workflow metadata that Orthanc does not own
- Exposes app-friendly routes for the frontend

### HDB-react

- Lets staff open a patient
- Shows all imaging studies by visit date
- Opens the viewer for a study or instance
- Links imaging to the active clinical visit record

## Data Model To Add In Prisma

These models should be added when implementation starts:

```prisma
model ImagingStudy {
  id                 String   @id @default(cuid())
  patientId          String
  clinicalRecordId   String?
  orthancStudyId     String   @unique
  accessionNumber    String?
  studyInstanceUid   String   @unique
  modality           String?
  studyDate          DateTime?
  description        String?
  referringDoctor    String?
  bodyPart           String?
  previewImageUrl    String?
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt
}

model ImagingSeries {
  id                 String   @id @default(cuid())
  imagingStudyId     String
  orthancSeriesId    String   @unique
  seriesInstanceUid  String   @unique
  description        String?
  modality           String?
  instanceCount      Int      @default(0)
  createdAt          DateTime @default(now())
}

model ImagingInstance {
  id                  String   @id @default(cuid())
  imagingSeriesId     String
  orthancInstanceId   String   @unique
  sopInstanceUid      String   @unique
  instanceNumber      Int?
  previewImageUrl     String?
  createdAt           DateTime @default(now())
}
```

Also replace the current JSON-only imaging pattern in patient clinical records with linked study references:

- each dated clinical record should be able to hold `imagingStudyIds`
- uploaded X-rays for a visit should link to that visit record

## Backend Routes To Add

Recommended `HDB-api` routes:

- `GET /api/imaging/patients/:patientId/studies`
- `GET /api/imaging/studies/:studyId`
- `POST /api/imaging/upload`
- `POST /api/imaging/attach-to-record`
- `GET /api/imaging/instances/:instanceId/preview`
- `GET /api/imaging/instances/:instanceId/dicom`

Optional admin/sync routes:

- `POST /api/imaging/sync/orthanc`
- `POST /api/imaging/import/local`

## Frontend Workflow

### Patient Directory

- open patient
- view all dated clinical records
- for each visit, see linked studies and image counts

### Active Visit

- start visit
- upload X-ray or import DICOM study
- attach study to today’s clinical record
- open study in viewer

### Viewer Features

Minimum:

- zoom in
- zoom out
- pan
- reset view
- brightness or window adjustment
- series navigation

Later:

- measurements
- annotations
- side-by-side comparison
- report linking

## Orthanc Integration Notes

Orthanc should run as a separate service. `HDB-api` should call Orthanc through REST using service credentials, not expose Orthanc directly to the browser for all operations.

Typical environment variables:

- `ORTHANC_BASE_URL`
- `ORTHANC_USERNAME`
- `ORTHANC_PASSWORD`
- `ORTHANC_DICOM_AET`

## Security Requirements

- all imaging access should pass through clinic auth
- only authorized roles should upload or view imaging
- keep audit logs for image upload, attach, and view actions
- avoid storing raw DICOM blobs in PostgreSQL
- use Orthanc or object storage for binary image files

## Rollout Phases

### Phase 1

- add imaging study tables
- add Orthanc config to API
- attach uploaded image files to dated clinical records
- support zoom in, zoom out, and reset in frontend viewer

### Phase 2

- deploy Orthanc locally
- build study sync and attachment routes
- show studies in patient directory by date

### Phase 3

- DICOM instance viewer
- series navigation
- preview generation
- report metadata

### Phase 4

- scanner integration
- measurements and annotations
- audit and backup workflows

## Recommended Next Build Step

The fastest serious next step is:

1. add `ImagingStudy`-style Prisma models
2. attach uploaded X-rays to the active clinical record
3. add `Zoom -`, `Reset`, and `View Study` behavior in the React app
4. stand up a local Orthanc instance after that

This keeps progress real while moving toward a proper PACS instead of a fake PACS label.
