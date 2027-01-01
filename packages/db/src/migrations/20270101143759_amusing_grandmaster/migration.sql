CREATE TABLE "guest_availability" (
	"guest_id" text,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guest_availability_pkey" PRIMARY KEY("guest_id","starts_at"),
	CONSTRAINT "guest_availability_range_check" CHECK ("ends_at" > "starts_at")
);
--> statement-breakpoint
ALTER TABLE "guest_availability" ADD CONSTRAINT "guest_availability_guest_id_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guest"("id") ON DELETE CASCADE;