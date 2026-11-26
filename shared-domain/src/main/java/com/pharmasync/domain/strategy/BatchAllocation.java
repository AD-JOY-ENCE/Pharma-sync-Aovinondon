package com.pharmasync.domain.strategy;

public record BatchAllocation(
    String batchId,
    String batchNumber,
    int allocatedBaseUnits
) {}
