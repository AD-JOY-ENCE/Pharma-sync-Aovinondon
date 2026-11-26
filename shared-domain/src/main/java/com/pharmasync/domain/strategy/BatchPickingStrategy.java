package com.pharmasync.domain.strategy;

import java.time.LocalDate;
import java.util.List;

/**
 * Strategy Pattern (FR2): Selects and allocates batches for dispensing.
 */
public interface BatchPickingStrategy {
    List<BatchAllocation> allocate(
        List<BatchCandidate> candidates,
        int requiredBaseUnits,
        LocalDate businessDate
    );
}
