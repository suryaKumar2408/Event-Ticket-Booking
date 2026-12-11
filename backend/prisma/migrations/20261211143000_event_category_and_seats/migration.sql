CREATE TYPE "EventCategory" AS ENUM ('CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE');

ALTER TABLE "Event" RENAME COLUMN "availableSeats" TO "seatsAvailable";

ALTER TABLE "Event"
ALTER COLUMN "category" TYPE "EventCategory"
USING upper("category")::"EventCategory";

ALTER TABLE "Event"
ADD CONSTRAINT "Event_seatsAvailable_nonnegative_check"
CHECK ("seatsAvailable" >= 0),
ADD CONSTRAINT "Event_ticketPrice_nonnegative_check"
CHECK ("ticketPrice" >= 0);