package com.pharmasync.domain.sync;

public enum SyncStatus {
    PENDING,
    IN_FLIGHT,
    ACKNOWLEDGED,
    CONFLICT_FLAGGED,
    FAILED_RETRYABLE
}
