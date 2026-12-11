import { prisma } from "./prisma.js";

const sampleEvents = [
  {
    eventCode: "DEMO-CONCERT-001",
    name: "Harbor Lights Live",
    venue: "Foundry Hall",
    category: "CONCERT" as const,
    daysFromNow: 14,
    ticketPrice: "42.00",
    seatsAvailable: 120,
  },
  {
    eventCode: "DEMO-CONFERENCE-001",
    name: "Future of the City Forum",
    venue: "Civic Exchange",
    category: "CONFERENCE" as const,
    daysFromNow: 28,
    ticketPrice: "85.00",
    seatsAvailable: 80,
  },
  {
    eventCode: "DEMO-SPORTS-001",
    name: "Riverside United vs Northside",
    venue: "Riverside Stadium",
    category: "SPORTS" as const,
    daysFromNow: 42,
    ticketPrice: "32.50",
    seatsAvailable: 240,
  },
  {
    eventCode: "DEMO-THEATRE-001",
    name: "The Glass Orchard",
    venue: "Blue Room Theatre",
    category: "THEATRE" as const,
    daysFromNow: 56,
    ticketPrice: "36.00",
    seatsAvailable: 64,
  },
];

export async function seedSampleEvents(): Promise<void> {
  const now = new Date();

  for (const event of sampleEvents) {
    const startsAt = new Date(now);
    startsAt.setUTCDate(startsAt.getUTCDate() + event.daysFromNow);
    startsAt.setUTCHours(19, 0, 0, 0);

    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: {},
      create: {
        eventCode: event.eventCode,
        name: event.name,
        venue: event.venue,
        category: event.category,
        startsAt,
        ticketPrice: event.ticketPrice,
        seatsAvailable: event.seatsAvailable,
      },
    });
  }
}