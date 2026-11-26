-- Branch POS Embedded File-Based H2 Schema (FR2, FR3, FR4, FR8)

CREATE TABLE local_users (
    id VARCHAR(36) PRIMARY KEY,
    username VARCHAR(80) NOT NULL UNIQUE,
    full_name VARCHAR(160) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(32) NOT NULL,
    branch_id VARCHAR(32) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE local_medicines (
    id VARCHAR(36) PRIMARY KEY,
    sku VARCHAR(48) NOT NULL UNIQUE,
    barcode VARCHAR(64) NOT NULL UNIQUE,
    generic_name VARCHAR(160) NOT NULL,
    brand_name VARCHAR(160) NOT NULL,
    strength VARCHAR(64) NOT NULL,
    category VARCHAR(80) NOT NULL,
    prescription_only BOOLEAN NOT NULL DEFAULT FALSE,
    strips_per_box INTEGER NOT NULL,
    tablets_per_strip INTEGER NOT NULL,
    unit_price_base DECIMAL(12,4) NOT NULL,
    catalogue_version BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX idx_local_med_barcode ON local_medicines(barcode);

CREATE TABLE local_batches (
    id VARCHAR(36) PRIMARY KEY,
    batch_number VARCHAR(64) NOT NULL,
    medicine_id VARCHAR(36) NOT NULL,
    expiry_date DATE NOT NULL,
    available_base_units INTEGER NOT NULL,
    selling_price_base DECIMAL(12,4) NOT NULL,
    status VARCHAR(24) NOT NULL,
    recalled_at TIMESTAMP WITH TIME ZONE
);
CREATE INDEX idx_local_batches_med_exp ON local_batches(medicine_id, expiry_date);

CREATE TABLE sales (
    id VARCHAR(36) PRIMARY KEY,
    checkout_idempotency_key VARCHAR(64) NOT NULL UNIQUE,
    branch_id VARCHAR(32) NOT NULL,
    cashier_id VARCHAR(36) NOT NULL,
    subtotal_amount DECIMAL(12,2) NOT NULL,
    discount_amount DECIMAL(12,2) NOT NULL,
    total_amount DECIMAL(12,2) NOT NULL,
    payment_method VARCHAR(32) NOT NULL,
    sold_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE prescriptions (
    id VARCHAR(36) PRIMARY KEY,
    sale_id VARCHAR(36) NOT NULL REFERENCES sales(id),
    prescriber_reg_number VARCHAR(64) NOT NULL,
    patient_name VARCHAR(160) NOT NULL,
    prescription_date DATE NOT NULL,
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE sale_items (
    id VARCHAR(36) PRIMARY KEY,
    sale_id VARCHAR(36) NOT NULL REFERENCES sales(id),
    medicine_id VARCHAR(36) NOT NULL,
    unit_sold VARCHAR(24) NOT NULL,
    quantity_in_unit INTEGER NOT NULL,
    base_units_deducted INTEGER NOT NULL,
    unit_price DECIMAL(12,4) NOT NULL,
    line_total DECIMAL(12,2) NOT NULL
);

CREATE TABLE sale_batch_allocations (
    id VARCHAR(36) PRIMARY KEY,
    sale_item_id VARCHAR(36) NOT NULL REFERENCES sale_items(id),
    batch_id VARCHAR(36) NOT NULL,
    allocated_base_units INTEGER NOT NULL
);

CREATE TABLE sync_outbox (
    operation_id VARCHAR(64) PRIMARY KEY,
    branch_id VARCHAR(32) NOT NULL,
    device_id VARCHAR(64) NOT NULL,
    operation_type VARCHAR(48) NOT NULL,
    entity_id VARCHAR(64) NOT NULL,
    payload_json TEXT NOT NULL,
    logical_clock BIGINT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    schema_version INTEGER NOT NULL,
    status VARCHAR(24) NOT NULL,
    retry_count INTEGER NOT NULL DEFAULT 0,
    next_retry_at TIMESTAMP WITH TIME ZONE,
    last_error VARCHAR(500)
);
CREATE INDEX idx_outbox_status_clock ON sync_outbox(status, logical_clock);

CREATE TABLE sync_checkpoint (
    id VARCHAR(32) PRIMARY KEY,
    last_acknowledged_clock BIGINT NOT NULL DEFAULT 0,
    last_central_catalogue_version BIGINT NOT NULL DEFAULT 0,
    last_successful_sync_at TIMESTAMP WITH TIME ZONE
);
