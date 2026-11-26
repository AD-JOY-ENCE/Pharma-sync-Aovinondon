package com.pharmasync.domain.sync;

import java.time.Instant;
import java.util.List;

public record SyncBatchAckResponse(
    String branchId,
    long durableCheckpointClock,
    Instant acknowledgedAt,
    List<AckItem> results
) {
    public record AckItem(
        String operationId,
        String outcome, // APPLIED, DUPLICATE_ALREADY_PROCESSED, CONFLICT_LOGGED
        long serverAckSequence,
        String detail
    ) {}
}
