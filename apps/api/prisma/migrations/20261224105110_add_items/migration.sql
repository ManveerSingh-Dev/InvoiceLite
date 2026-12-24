-- CreateEnum
CREATE TYPE "ItemType" AS ENUM ('PRODUCT', 'SERVICE');

-- CreateEnum
CREATE TYPE "ItemStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "TaxTreatment" AS ENUM ('TAXABLE', 'EXEMPT', 'NIL_RATED', 'NON_GST');

-- CreateTable
CREATE TABLE "items" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "type" "ItemType" NOT NULL DEFAULT 'SERVICE',
    "sku" VARCHAR(64),
    "unit" VARCHAR(32),
    "unit_price" DECIMAL(14,2) NOT NULL,
    "hsn_code" VARCHAR(8),
    "sac_code" VARCHAR(6),
    "gst_rate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "tax_treatment" "TaxTreatment" NOT NULL DEFAULT 'TAXABLE',
    "is_tax_inclusive" BOOLEAN NOT NULL DEFAULT false,
    "status" "ItemStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "items_organization_id_status_idx" ON "items"("organization_id", "status");

-- CreateIndex
CREATE INDEX "items_organization_id_type_idx" ON "items"("organization_id", "type");

-- CreateIndex
CREATE INDEX "items_organization_id_name_idx" ON "items"("organization_id", "name");

-- CreateIndex
CREATE INDEX "items_organization_id_created_at_idx" ON "items"("organization_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "items_organization_id_sku_key" ON "items"("organization_id", "sku");

-- AddForeignKey
ALTER TABLE "items" ADD CONSTRAINT "items_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
