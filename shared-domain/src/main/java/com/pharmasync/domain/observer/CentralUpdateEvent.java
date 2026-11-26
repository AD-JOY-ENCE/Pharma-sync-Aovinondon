package com.pharmasync.domain.observer;

import java.time.Instant;

/**
 * Observer Pattern (FR4, FR7, C8): Domain event published centrally and
 * propagated via durable feed to branch listeners (Price updates, Batch recalls).
 */
public sealed interface CentralUpdateEvent permits CentralPriceUpdatedEvent, BatchRecalledEvent {
    String eventId();
    long catalogueVersion();
    Instant publishedAt();
}
