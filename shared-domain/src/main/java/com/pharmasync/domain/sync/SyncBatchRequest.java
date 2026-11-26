package com.pharmasync.domain.sync;

import java.time.Instant;
import java.util.List;

public record SyncBatchRequest(
    String branchId,
    String deviceId,
    long lastAcknowledgedLogicalClock,
    List<SyncOperationEnvelope> operations
) {}
