ALTER TABLE "availability_block" RENAME TO "member_availability";--> statement-breakpoint
DROP TABLE "guest_slot_choice";--> statement-breakpoint
ALTER TABLE "member_availability" RENAME CONSTRAINT "availability_block_one_owner_check" TO "member_availability_one_owner_check";--> statement-breakpoint
ALTER TABLE "member_availability" RENAME CONSTRAINT "availability_block_range_check" TO "member_availability_range_check";--> statement-breakpoint
ALTER INDEX "availability_block_event_id_idx" RENAME TO "member_availability_event_id_idx";--> statement-breakpoint
ALTER INDEX "availability_block_member_id_starts_at_idx" RENAME TO "member_availability_member_id_starts_at_idx";--> statement-breakpoint
ALTER INDEX "availability_block_room_id_starts_at_idx" RENAME TO "member_availability_room_id_starts_at_idx";