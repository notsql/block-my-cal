ALTER TABLE "member_availability" DROP CONSTRAINT "availability_block_room_id_room_id_fkey";--> statement-breakpoint
ALTER TABLE "member_availability" DROP CONSTRAINT "member_availability_one_owner_check";--> statement-breakpoint
DROP INDEX "member_availability_room_id_starts_at_idx";--> statement-breakpoint
ALTER TABLE "member_availability" DROP COLUMN "room_id";--> statement-breakpoint
ALTER TABLE "member_availability" ALTER COLUMN "member_id" SET NOT NULL;