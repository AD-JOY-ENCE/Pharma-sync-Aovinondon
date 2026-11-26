package com.pharmasync.headoffice.sync;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(
    name = "sync_operations",
    uniqueConstraints = @UniqueConstraint(name = "uq_sync_branch_op", columnNames = {"branch_id", "operation_id"})
)
public class SyncOperationEntity {
    @Id
    private String id;

    @Column(name = "operation_id", nullable = false)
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

    @Column(name = "server_ack_seq", nullable = false)
    private long serverAckSeq;

    @Column(name = "processed_at", nullable = false)
    private Instant processedAt;

    protected SyncOperationEntity() {}

    public SyncOperationEntity(
        String id, String operationId, String branchId, String deviceId,
        String operationType, String entityId, String payloadJson,
        long logicalClock, Instant createdAt, int schemaVersion, long serverAckSeq
    ) {
        this.id = id;
        this.operationId = operationId;
        this.branchId = branchId;
        this.deviceId = deviceId;
        this.operationType = operationType;
        this.entityId = entityId;
        this.payloadJson = payloadJson;
        this.logicalClock = logicalClock;
        this.createdAt = createdAt;
        this.schemaVersion = schemaVersion;
        this.serverAckSeq = serverAckSeq;
        this.processedAt = Instant.now();
    }

    public String getOperationId() { return operationId; }
    public String getBranchId() { return branchId; }
    public long getLogicalClock() { return logicalClock; }
    public long getServerAckSeq() { return serverAckSeq; }
}
