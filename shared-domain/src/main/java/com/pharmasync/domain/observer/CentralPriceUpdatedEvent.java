package com.pharmasync.domain.observer;

import java.math.BigDecimal;
import java.time.Instant;

public record CentralPriceUpdatedEvent(
    String eventId,
    long catalogueVersion,
    Instant publishedAt,
    String medicineId,
    String regionCode,
    BigDecimal previousPrice,
    BigDecimal newPrice
) implements CentralUpdateEvent {}
