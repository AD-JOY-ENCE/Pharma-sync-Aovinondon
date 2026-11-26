package com.pharmasync.branch.sync;

import com.pharmasync.domain.sync.SyncStatus;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "sync_outbox")
public class SyncOutboxEntity {
    @Id
    @Column(name = "operation_id")
    private String operationId;

    @Column(name = "branch_id", nullable = false)
    private String branchId;

    @Column(name = "device_id", nullable = false)
    private String deviceId;

    @Column(name = "operation_type", nullable = false)
    private String operationType;

    @Column(name = "entity_id", nullable = false)
    private String entityId;

    @Column(name = "payload_json", nullable = false, columnDefinition = "TEXT")
    private String payloadJson;

    @Column(name = "logical_clock", nullable = false)
    private long logicalClock;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "schema_version", nullable = false)
    private int schemaVersion;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private SyncStatus status;

    @Column(name = "retry_count", nullable = false)
    private int retryCount;

    @Column(name = "next_retry_at")
    private Instant nextRetryAt;

    @Column(name = "last_error")
    private String lastError;

    protected SyncOutboxEntity() {}

    public SyncOutboxEntity(
        String operationId, String branchId, String deviceId, String operationType,
        String entityId, String payloadJson, long logicalClock, Instant createdAt, int schemaVersion
    ) {
        this.operationId = operationId;
        this.branchId = branchId;
        this.deviceId = deviceId;
        this.operationType = operationType;
        this.entityId = entityId;
        this.payloadJson = payloadJson;
        this.logicalClock = logicalClock;
        this.createdAt = createdAt;
        this.schemaVersion = schemaVersion;
        this.status = SyncStatus.PENDING;
        this.retryCount = 0;
    }

    public String getOperationId() { return operationId; }
    public String getBranchId() { return branchId; }
    public String getDeviceId() { return deviceId; }
    public String getOperationType() { return operationType; }
    public String getEntityId() { return entityId; }
    public String getPayloadJson() { return payloadJson; }
    public long getLogicalClock() { return logicalClock; }
    public Instant getCreatedAt() { return createdAt; }
    public int getSchemaVersion() { return schemaVersion; }
    public SyncStatus getStatus() { return status; }
    public int getRetryCount() { return retryCount; }

    public void markAcknowledged() {
        this.status = SyncStatus.ACKNOWLEDGED;
        this.lastError = null;
    }

    public void markRetryableFailure(String error, Instant nextAttempt) {
        this.status = SyncStatus.FAILED_RETRYABLE;
        this.retryCount += 1;
        this.lastError = error != null && error.length() > 480 ? error.substring(0, 480) : error;
        this.nextRetryAt = nextAttempt;
    }
}
