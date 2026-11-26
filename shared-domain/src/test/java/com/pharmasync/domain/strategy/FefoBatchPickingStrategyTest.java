package com.pharmasync.domain.strategy;

import com.pharmasync.domain.enums.BatchStatus;
import org.junit.jupiter.api.Test;
import java.time.LocalDate;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class FefoBatchPickingStrategyTest {

    private final FefoBatchPickingStrategy strategy = new FefoBatchPickingStrategy();
    private final LocalDate today = LocalDate.of(2026, 11, 26);

    @Test
    void picksEarliestExpiryAndExcludesExpiredRecalledQuarantined() {
        List<BatchCandidate> candidates = List.of(
            new BatchCandidate("B-EXP", "BN-01", "MED-1", today.minusDays(1), 100, BatchStatus.ACTIVE),
            new BatchCandidate("B-REC", "BN-02", "MED-1", today.plusMonths(2), 100, BatchStatus.RECALLED),
            new BatchCandidate("B-QUA", "BN-03", "MED-1", today.plusMonths(3), 100, BatchStatus.QUARANTINED),
            new BatchCandidate("B-SOON", "BN-04", "MED-1", today.plusMonths(4), 15, BatchStatus.ACTIVE),
            new BatchCandidate("B-LATE", "BN-05", "MED-1", today.plusMonths(12), 50, BatchStatus.ACTIVE)
        );

        List<BatchAllocation> result = strategy.allocate(candidates, 25, today);
        assertEquals(2, result.size());
        assertEquals("B-SOON", result.get(0).batchId());
        assertEquals(15, result.get(0).allocatedBaseUnits());
        assertEquals("B-LATE", result.get(1).batchId());
        assertEquals(10, result.get(1).allocatedBaseUnits());
    }
}
