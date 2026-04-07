import { PrismaClient } from "@prisma/client";
import { hashPassword, USER_ROLES } from "../src/lib/auth.js";

const prisma = new PrismaClient();

async function main() {
  const todayLabel = formatMonthDay(0);
  const todayLongLabel = formatLongDate(0);
  const nextWeekLongLabel = formatLongDate(7);

  await prisma.authSession.deleteMany();
  await prisma.user.deleteMany();
  await prisma.sessionEvent.deleteMany();
  await prisma.session.deleteMany();
  await prisma.clinicalNote.deleteMany();
  await prisma.message.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.patient.deleteMany();

  await prisma.user.createMany({
    data: [
      {
        email: "admin@hdb.local",
        name: "Ada Admin",
        passwordHash: hashPassword("admin123"),
        role: USER_ROLES.ADMIN,
      },
      {
        email: "dentist@hdb.local",
        name: "Dr. Bayo",
        passwordHash: hashPassword("dentist123"),
        role: USER_ROLES.DENTIST,
      },
      {
        email: "frontdesk@hdb.local",
        name: "Tomi Front Desk",
        passwordHash: hashPassword("frontdesk123"),
        role: USER_ROLES.RECEPTIONIST,
      },
    ],
  });

  const amaka = await prisma.patient.create({
    data: {
      key: "amaka",
      name: "Amaka Osei",
      initials: "AO",
      gender: "Female",
      age: "32",
      patientId: "P-1042",
      chair: "Chair 2",
      time: "9:00 AM",
      phone: "+234 803 555 0112",
      email: "amaka.osei@example.com",
      location: "Ikoyi, Lagos",
      flags: ["Allergy: Penicillin"],
      reminders: ["Insurance", "Consent"],
      status: "Attention",
      estimate: "N45,000",
      insuranceCover: "N15,000",
      color: { bg: "var(--teal-l)", text: "var(--teal-d)" },
      visits: [
        { title: "Scaling and polishing", date: todayLongLabel, note: "Sensitivity improving", color: "var(--teal)" },
      ],
      plan: [
        { tooth: "#14", procedure: "Zirconia Crown Delivery", date: nextWeekLongLabel, cost: "N85,000", status: "Pending Lab", tone: "pending" },
      ],
      billingSummary: [
        { label: "Outstanding", value: "N45,000", color: "var(--red)" },
        { label: "Paid (YTD)", value: "N0", color: "var(--teal)" },
        { label: "Insurance", value: "N15,000", color: "var(--blue)" },
      ],
      billingRows: [
        { description: "Scaling and polishing", date: todayLabel, amount: "N45,000", status: "Unpaid", tone: "unpaid" },
      ],
      chartDetails: {
        defaultTooth: "14",
        summary: "Crown preparation in progress. Zirconia pending from lab.",
        entries: [
          { label: "Review completed", date: todayLongLabel },
          { label: "Sensitivity monitoring", date: todayLongLabel },
        ],
      },
      labFiles: [
        { label: "PDF", title: "Insurance Approval", sub: `Coverage confirmed | ${todayLongLabel}`, tone: "ready", color: { bg: "var(--blue-l)", text: "var(--blue-d)" } },
      ],
      notes: {
        create: [
          {
            title: "Review - Dr. Bayo",
            body: "Scaling completed. Monitor sensitivity around UL4.",
            dateLabel: todayLongLabel,
            tone: "var(--teal)",
            textColor: "var(--teal-d)",
          },
        ],
      },
    },
  });

  const emeka = await prisma.patient.create({
    data: {
      key: "emeka",
      name: "Emeka Nwosu",
      initials: "EN",
      gender: "Male",
      age: "41",
      patientId: "P-1118",
      chair: "Chair 1",
      time: "11:30 AM",
      phone: "+234 802 555 0148",
      email: "emeka.nwosu@example.com",
      location: "Lekki Phase 1, Lagos",
      flags: ["Diabetic"],
      reminders: ["Treatment Plan"],
      status: "Active",
      estimate: "N80,000",
      insuranceCover: "N20,000",
      color: { bg: "var(--blue-l)", text: "var(--blue-d)" },
      visits: [
        { title: "Crown prep consult", date: todayLongLabel, note: "Shade photos submitted to lab", color: "var(--purple)" },
      ],
      plan: [
        { tooth: "#16", procedure: "Crown delivery", date: nextWeekLongLabel, cost: "N80,000", status: "Scheduled", tone: "scheduled" },
      ],
      billingSummary: [
        { label: "Outstanding", value: "N80,000", color: "var(--red)" },
        { label: "Paid (YTD)", value: "N0", color: "var(--teal)" },
        { label: "Insurance", value: "N20,000", color: "var(--blue)" },
      ],
      billingRows: [
        { description: "Crown prep consult", date: todayLabel, amount: "N80,000", status: "Unpaid", tone: "unpaid" },
      ],
      chartDetails: {
        defaultTooth: "16",
        summary: "Final crown case active. Delivery visit booked next week.",
        entries: [
          { label: "Prep completed", date: todayLongLabel },
        ],
      },
      labFiles: [
        { label: "LAB", title: "Shade Photos", sub: `Received by lab | ${todayLongLabel}`, tone: "ready", color: { bg: "var(--purple-l)", text: "var(--purple-d)" } },
      ],
    },
  });

  await prisma.appointment.createMany({
    data: [
      {
        patientId: amaka.id,
        patientName: amaka.name,
        chair: amaka.chair,
        type: "cleaning",
        procedure: "Scaling and polishing",
        time: "9:00 - 9:45",
        dateLabel: todayLabel,
        height: 56,
        status: "Confirmed",
      },
      {
        patientId: emeka.id,
        patientName: emeka.name,
        chair: emeka.chair,
        type: "restorative",
        procedure: "Crown prep consult",
        time: "11:30 - 12:15",
        dateLabel: todayLabel,
        height: 56,
        status: "Confirmed",
      },
    ],
  });

  await prisma.message.createMany({
    data: [
      {
        patientId: amaka.id,
        from: "Front Desk",
        text: "Insurance pre-auth confirmed for today.",
        time: "8:42 AM",
        highlight: true,
      },
      {
        patientId: emeka.id,
        from: "Lab",
        text: "Shade photos received for case EN-22.",
        time: "10:08 AM",
        highlight: false,
      },
    ],
  });

  await prisma.session.create({
    data: {
      patientId: amaka.id,
      patientName: amaka.name,
      chair: amaka.chair,
      startedAt: "9:05 AM",
      isActive: true,
      events: {
        create: [
          { label: "Session seeded for frontend integration", time: "9:05 AM" },
          { label: "Patient seated and vitals confirmed", time: "9:09 AM" },
        ],
      },
    },
  });
}

function formatMonthDay(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(date);
}

function formatLongDate(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
