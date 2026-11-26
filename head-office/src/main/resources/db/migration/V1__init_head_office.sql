-- Head Office Normalized PostgreSQL Schema (FR1-FR10, C3, Section 15)

CREATE TABLE roles (
    id VARCHAR(32) PRIMARY KEY,
    name VARCHAR(64) NOT NULL UNIQUE
);

CREATE TABLE branches (
    id VARCHAR(32) PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(160) NOT NULL,
    region_code VARCHAR(32) NOT NULL,
    city VARCHAR(80) NOT NULL,
    address VARCHAR(255) NOT NULL,
    status VARCHAR(32) NOT NULL,
    last_sync_at TIMESTAMPTZ,
    pending_ops_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE users (
    id VARCHAR(36) PRIMARY KEY,
    username VARCHAR(80) NOT NULL UNIQUE,
    full_name VARCHAR(160) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role_id VARCHAR(32) NOT NULL REFERENCES roles(id),
    branch_id VARCHAR(32) REFERENCES branches(id),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE branch_devices (
    id VARCHAR(64) PRIMARY KEY,
    branch_id VARCHAR(32) NOT NULL REFERENCES branches(id),
    device_label VARCHAR(120) NOT NULL,
    device_token_hash VARCHAR(255) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    last_seen_at TIMESTAMPTZ
);

CREATE TABLE medicine_categories (
    id VARCHAR(32) PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE
);

CREATE TABLE suppliers (
    id VARCHAR(32) PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    lead_time_days INTEGER NOT NULL,
    contact_email VARCHAR(160)
);

CREATE TABLE medicines (
    id VARCHAR(36) PRIMARY KEY,
    sku VARCHAR(48) NOT NULL UNIQUE,
    barcode VARCHAR(64) NOT NULL UNIQUE,
    generic_name VARCHAR(160) NOT NULL,
    brand_name VARCHAR(160) NOT NULL,
    strength VARCHAR(64) NOT NULL,
    dosage_form VARCHAR(64) NOT NULL,
    manufacturer VARCHAR(160) NOT NULL,
    category_id VARCHAR(32) NOT NULL REFERENCES medicine_categories(id),
    prescription_only BOOLEAN NOT NULL DEFAULT FALSE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    catalogue_version BIGINT NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_medicines_barcode ON medicines(barcode);
CREATE INDEX idx_medicines_generic ON medicines(generic_name);

CREATE TABLE medicine_packs (
    id VARCHAR(36) PRIMARY KEY,
    medicine_id VARCHAR(36) NOT NULL REFERENCES medicines(id),
    strips_per_box INTEGER NOT NULL CHECK (strips_per_box > 0),
    tablets_per_strip INTEGER NOT NULL CHECK (tablets_per_strip > 0),
    base_unit_name VARCHAR(32) NOT NULL DEFAULT 'Tablet'
);

CREATE TABLE regional_prices (
    id VARCHAR(36) PRIMARY KEY,
    medicine_id VARCHAR(36) NOT NULL REFERENCES medicines(id),
    region_code VARCHAR(32) NOT NULL,
    unit_price_base NUMERIC(12,4) NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    effective_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (medicine_id, region_code)
);

CREATE TABLE batches (
    id VARCHAR(36) PRIMARY KEY,
    batch_number VARCHAR(64) NOT NULL,
    medicine_id VARCHAR(36) NOT NULL REFERENCES medicines(id),
    branch_id VARCHAR(32) NOT NULL REFERENCES branches(id),
    supplier_id VARCHAR(32) NOT NULL REFERENCES suppliers(id),
    manufacturing_date DATE NOT NULL,
    expiry_date DATE NOT NULL,
    received_base_units INTEGER NOT NULL,
    purchase_price_base NUMERIC(12,4) NOT NULL,
    selling_price_base NUMERIC(12,4) NOT NULL,
    status VARCHAR(24) NOT NULL,
    UNIQUE (branch_id, batch_number, medicine_id)
);
CREATE INDEX idx_batches_expiry ON batches(expiry_date);
CREATE INDEX idx_batches_branch_med ON batches(branch_id, medicine_id);

CREATE TABLE inventory_balances (
    id VARCHAR(64) PRIMARY KEY,
    branch_id VARCHAR(32) NOT NULL REFERENCES branches(id),
    batch_id VARCHAR(36) NOT NULL REFERENCES batches(id),
    medicine_id VARCHAR(36) NOT NULL REFERENCES medicines(id),
    available_base_units INTEGER NOT NULL,
    reserved_in_transit_units INTEGER NOT NULL DEFAULT 0,
    negative_flag BOOLEAN NOT NULL DEFAULT FALSE,
    version BIGINT NOT NULL DEFAULT 0,
    UNIQUE (branch_id, batch_id)
);

CREATE TABLE stock_transfers (
    id VARCHAR(36) PRIMARY KEY,
    from_branch_id VARCHAR(32) NOT NULL REFERENCES branches(id),
    to_branch_id VARCHAR(32) NOT NULL REFERENCES branches(id),
    status VARCHAR(24) NOT NULL,
    dispatched_at TIMESTAMPTZ,
    received_at TIMESTAMPTZ,
    has_discrepancy BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE stock_transfer_items (
    id VARCHAR(36) PRIMARY KEY,
    transfer_id VARCHAR(36) NOT NULL REFERENCES stock_transfers(id),
    medicine_id VARCHAR(36) NOT NULL REFERENCES medicines(id),
    batch_id VARCHAR(36) NOT NULL REFERENCES batches(id),
    dispatched_base_units INTEGER NOT NULL,
    received_base_units INTEGER
);

CREATE TABLE medicine_recalls (
    id VARCHAR(36) PRIMARY KEY,
    batch_number VARCHAR(64) NOT NULL,
    medicine_id VARCHAR(36) NOT NULL REFERENCES medicines(id),
    reason VARCHAR(500) NOT NULL,
    official_recall_at TIMESTAMPTZ NOT NULL,
    created_by VARCHAR(36) NOT NULL
);

CREATE TABLE sync_operations (
    id VARCHAR(64) PRIMARY KEY,
    operation_id VARCHAR(64) NOT NULL,
    branch_id VARCHAR(32) NOT NULL REFERENCES branches(id),
    device_id VARCHAR(64) NOT NULL,
    operation_type VARCHAR(48) NOT NULL,
    entity_id VARCHAR(64) NOT NULL,
    payload_json TEXT NOT NULL,
    logical_clock BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    schema_version INTEGER NOT NULL,
    server_ack_seq BIGSERIAL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_sync_branch_op UNIQUE (branch_id, operation_id)
);
CREATE INDEX idx_sync_ops_branch_clock ON sync_operations(branch_id, logical_clock);

CREATE TABLE sync_conflicts (
    id VARCHAR(36) PRIMARY KEY,
    branch_id VARCHAR(32) NOT NULL REFERENCES branches(id),
    operation_id VARCHAR(64) NOT NULL,
    conflict_type VARCHAR(48) NOT NULL,
    resolution_strategy VARCHAR(64) NOT NULL,
    detail TEXT NOT NULL,
    variance_amount NUMERIC(12,4),
    resolved BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE stock_count_tasks (
    id VARCHAR(36) PRIMARY KEY,
    branch_id VARCHAR(32) NOT NULL REFERENCES branches(id),
    medicine_id VARCHAR(36) NOT NULL REFERENCES medicines(id),
    batch_id VARCHAR(36) NOT NULL REFERENCES batches(id),
    reason VARCHAR(255) NOT NULL,
    status VARCHAR(32) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE reorder_recommendations (
    id VARCHAR(36) PRIMARY KEY,
    branch_id VARCHAR(32) NOT NULL REFERENCES branches(id),
    medicine_id VARCHAR(36) NOT NULL REFERENCES medicines(id),
    avg_daily_sales NUMERIC(10,2) NOT NULL,
    lead_time_days INTEGER NOT NULL,
    safety_stock_units INTEGER NOT NULL,
    inventory_position_units INTEGER NOT NULL,
    reorder_point_units INTEGER NOT NULL,
    suggested_order_units INTEGER NOT NULL,
    calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
    id VARCHAR(36) PRIMARY KEY,
    actor_id VARCHAR(64) NOT NULL,
    branch_id VARCHAR(32),
    action VARCHAR(80) NOT NULL,
    entity_type VARCHAR(64) NOT NULL,
    entity_id VARCHAR(64) NOT NULL,
    summary TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
