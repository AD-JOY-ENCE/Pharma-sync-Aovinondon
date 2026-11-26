package com.pharmasync.domain.conflict;

import java.math.BigDecimal;
import java.time.Instant;

public enum ConflictType {
    OUTDATED_PRICE,
    NEGATIVE_STOCK,
    OFFLINE_POST_RECALL_SALE,
    TRANSFER_QUANTITY_DISCREPANCY
}
