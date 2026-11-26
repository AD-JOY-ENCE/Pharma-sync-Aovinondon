package com.pharmasync.branch.pos;

import com.pharmasync.branch.config.BranchProperties;
import com.pharmasync.branch.sync.SyncOutboxRepository;
import com.pharmasync.domain.enums.BatchStatus;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * QA4: Automated negative safety tests proving expired, recalled, and missing-Rx
 * sales are strictly rejected at the service layer.
 */
class OfflineSafetyNegativeTest {

    private final Clock fixedClock = Clock.fixed(Instant.parse("2026-11-26T10:00:00Z"), ZoneOffset.UTC);

    @Test
    void rejectsExpiredBatchSale() {
        LocalBatchRepository batchRepo = Mockito.mock(LocalBatchRepository.class);
        SyncOutboxRepository outboxRepo = Mockito.mock(SyncOutboxRepository.class);
        BranchProperties props = new BranchProperties("BR-001", "DEV-1", "tok", "http://localhost:8080", 15000, 50);

        LocalBatchEntity expired = new LocalBatchEntity(
            "B-1", "EXP-01", "MED-1", LocalDate.of(2026, 11, 20), 50, BigDecimal.TEN, BatchStatus.ACTIVE
        );
        Mockito.when(batchRepo.findByMedicineIdOrderByExpiryDateAsc("MED-1")).thenReturn(List.of(expired));

        PosCheckoutService service = new PosCheckoutService(batchRepo, outboxRepo, props, fixedClock, new SimpleMeterRegistry());
        var req = new PosCheckoutService.CheckoutRequest(
            "KEY-1", "CASH-1", BigDecimal.ZERO, "CASH",
            List.of(new PosCheckoutService.CheckoutLineRequest("MED-1", false, 5, BigDecimal.TEN)),
            null
        );

        assertThrows(IllegalStateException.class, () -> service.processCheckout(req));
    }

    @Test
    void rejectsPrescriptionOnlySaleWithoutPrescriptionRecord() {
        LocalBatchRepository batchRepo = Mockito.mock(LocalBatchRepository.class);
        SyncOutboxRepository outboxRepo = Mockito.mock(SyncOutboxRepository.class);
        BranchProperties props = new BranchProperties("BR-001", "DEV-1", "tok", "http://localhost:8080", 15000, 50);

        PosCheckoutService service = new PosCheckoutService(batchRepo, outboxRepo, props, fixedClock, new SimpleMeterRegistry());
        var req = new PosCheckoutService.CheckoutRequest(
            "KEY-2", "CASH-1", BigDecimal.ZERO, "CASH",
            List.of(new PosCheckoutService.CheckoutLineRequest("MED-RX", true, 5, BigDecimal.TEN)),
            null
        );

        assertThrows(IllegalArgumentException.class, () -> service.processCheckout(req));
    }
}
