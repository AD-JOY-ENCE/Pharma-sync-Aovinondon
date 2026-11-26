package com.pharmasync.domain.observer;

import java.time.Instant;

public record BatchRecalledEvent(
    String eventId,
    long catalogueVersion,
    Instant publishedAt,
    String recallId,
    String batchId,
    String batchNumber,
    String medicineId,
    String reason,
    Instant officialRecallTimestamp
) implements CentralUpdateEvent {}
