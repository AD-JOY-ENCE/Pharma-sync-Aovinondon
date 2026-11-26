package com.pharmasync.domain.sync;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;

/**
 * Command / Outbox Envelope (FR4): Every branch mutation is serialized as an
 * idempotent, ordered command with a branch logical clock and schema version.
 */
public record SyncOperationEnvelope(
    @NotBlank String operationId,
    @NotBlank String branchId,
    @NotBlank String deviceId,
    @NotNull OperationType operationType,
    @NotBlank String entityId,
    @NotBlank String payloadJson,
    @Min(1) long logicalClock,
    @NotNull Instant createdAt,
    @Min(1) int schemaVersion
) {}
