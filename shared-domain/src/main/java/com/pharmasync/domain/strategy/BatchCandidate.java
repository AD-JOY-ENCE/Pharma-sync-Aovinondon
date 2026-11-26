package com.pharmasync.domain.strategy;

import com.pharmasync.domain.enums.BatchStatus;
import java.time.LocalDate;

public record BatchCandidate(
    String batchId,
    String batchNumber,
    String medicineId,
    LocalDate expiryDate,
    int availableBaseUnits,
    BatchStatus status
) {}
