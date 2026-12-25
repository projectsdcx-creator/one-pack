-- Staff can pick designs for the home page (hero, photo strip, studio section).
ALTER TABLE "Design" ADD COLUMN "featured" BOOLEAN NOT NULL DEFAULT false;
