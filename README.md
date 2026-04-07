# HDB API

Backend service for the dental dashboard.

## PACS Roadmap

This project can grow into a real imaging workflow by integrating a dedicated DICOM server such as Orthanc.

See [PACS_INTEGRATION_PLAN.md](c:/Users/USER/TOP/HDB-api/PACS_INTEGRATION_PLAN.md) for the recommended architecture and rollout plan.

## Stack

- Node.js
- Express
- Prisma
- PostgreSQL

## Quick Start

1. Copy `.env.example` to `.env`
2. Install dependencies with `npm install`
3. Run `npx prisma generate`
4. Run `npm run db:setup`
5. Start the API with `npm run dev`

## Routes

- `GET /api/health`
- `GET /api/auth/me`
- `POST /api/auth/sign-in`
- `POST /api/auth/sign-out`
- `GET /api/clinic/snapshot`
- `GET /api/patients`
- `POST /api/patients`
- `PUT /api/patients/:id`
- `POST /api/patients/:id/notes`
- `DELETE /api/patients/:patientId/notes/:noteId`
- `GET /api/appointments`
- `POST /api/appointments`
- `PUT /api/appointments/:id`
- `DELETE /api/appointments/:id`
- `GET /api/messages`
- `POST /api/messages`
- `GET /api/communications`
- `POST /api/communications/send`
- `POST /api/communications/reminders/send`
- `GET /api/sessions/active`
- `PUT /api/sessions/active`

## Demo Users

- `admin@hdb.local` / `admin123` (`ADMIN`)
- `dentist@hdb.local` / `dentist123` (`DENTIST`)
- `frontdesk@hdb.local` / `frontdesk123` (`RECEPTIONIST`)
