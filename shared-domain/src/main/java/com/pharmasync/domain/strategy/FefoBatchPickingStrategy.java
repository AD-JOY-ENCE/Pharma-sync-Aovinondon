package com.pharmasync.domain.strategy;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * First-Expiry-First-Out (FEFO) Batch Picking Strategy (FR2, QA4).
 * Strictly excludes expired, recalled, and quarantined batches, then sorts
 * deterministically by earliest expiry date and batchId tie-breaker.
 */
public final class FefoBatchPickingStrategy implements BatchPickingStrategy {

    @Override
    public List<BatchAllocation> allocate(
        List<BatchCandidate> candidates,
        int requiredBaseUnits,
        LocalDate businessDate
    ) {
        if (requiredBaseUnits <= 0) {
            throw new IllegalArgumentException("requiredBaseUnits must be positive");
        }

        List<BatchCandidate> eligible = candidates.stream()
            .filter(c -> c.status().isEligibleForSale())
            .filter(c -> c.expiryDate().isAfter(businessDate))
            .filter(c -> c.availableBaseUnits() > 0)
            .sorted(Comparator
                .comparing(BatchCandidate::expiryDate)
                .thenComparing(BatchCandidate::batchId))
            .toList();

        int totalEligible = eligible.stream().mapToInt(BatchCandidate::availableBaseUnits).sum();
        if (totalEligible < requiredBaseUnits) {
            throw new IllegalStateException(
                "Insufficient eligible non-expired stock: required=" + requiredBaseUnits + ", available=" + totalEligible
            );
        }

        List<BatchAllocation> allocations = new ArrayList<>();
        int remaining = requiredBaseUnits;
        for (BatchCandidate batch : eligible) {
            if (remaining == 0) {
                break;
            }
            int take = Math.min(remaining, batch.availableBaseUnits());
            allocations.add(new BatchAllocation(batch.batchId(), batch.batchNumber(), take));
            remaining -= take;
        }
        return allocations;
    }
}
