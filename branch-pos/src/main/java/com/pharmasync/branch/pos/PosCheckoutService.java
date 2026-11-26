package com.pharmasync.branch.pos;

import com.pharmasync.branch.config.BranchProperties;
import com.pharmasync.branch.sync.SyncOutboxEntity;
import com.pharmasync.branch.sync.SyncOutboxRepository;
import com.pharmasync.domain.strategy.BatchAllocation;
import com.pharmasync.domain.strategy.BatchCandidate;
import com.pharmasync.domain.strategy.FefoBatchPickingStrategy;
import com.pharmasync.domain.sync.OperationType;
import com.pharmasync.domain.validation.PrescriptionValidator;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

/**
 * FR2, FR3, FR8, QA3, QA4, Unit of Work Pattern:
 * Executes offline-capable POS checkout inside a single local database transaction
 * (inventory deduction + sale + prescription validation + durable outbox enqueue).
 */
@Service
public class PosCheckoutService {

    public record CheckoutLineRequest(
        String medicineId,
        boolean prescriptionOnly,
        int baseUnitsRequested,
        BigDecimal unitPriceBase
    ) {}

    public record PrescriptionInput(
        String prescriberRegNumber,
        String patientName,
        LocalDate prescriptionDate
    ) {}

    public record CheckoutRequest(
        String idempotencyKey,
        String cashierId,
        BigDecimal discountAmount,
        String paymentMethod,
        List<CheckoutLineRequest> items,
        PrescriptionInput prescription
    ) {}

    public record CheckoutResult(
        String saleId,
        String operationId,
        BigDecimal totalAmount,
        List<BatchAllocation> allocations
    ) {}

    private final LocalBatchRepository batchRepository;
    private final SyncOutboxRepository outboxRepository;
    private final BranchProperties branchProperties;
    private final Clock clock;
    private final FefoBatchPickingStrategy fefoStrategy = new FefoBatchPickingStrategy();
    private final AtomicLong logicalClock = new AtomicLong(1L);
    private final Timer checkoutTimer;
    private final Counter rejectedUnsafeCounter;

    public PosCheckoutService(
        LocalBatchRepository batchRepository,
        SyncOutboxRepository outboxRepository,
        BranchProperties branchProperties,
        Clock clock,
        MeterRegistry meterRegistry
    ) {
        this.batchRepository = batchRepository;
        this.outboxRepository = outboxRepository;
        this.branchProperties = branchProperties;
        this.clock = clock;
        this.checkoutTimer = Timer.builder("pharmasync.pos.checkout.duration").register(meterRegistry);
        this.rejectedUnsafeCounter = Counter.builder("pharmasync.pos.unsafe_rejected.count").register(meterRegistry);
    }

    @Transactional
    public CheckoutResult processCheckout(CheckoutRequest request) {
        return checkoutTimer.record(() -> {
            LocalDate today = LocalDate.now(clock);
            boolean requiresRx = request.items().stream().anyMatch(CheckoutLineRequest::prescriptionOnly);
            if (requiresRx) {
                try {
                    PrescriptionInput rx = request.prescription();
                    PrescriptionValidator.validateRequired(
                        true,
                        rx != null ? rx.prescriberRegNumber() : null,
                        rx != null ? rx.patientName() : null,
                        rx != null ? rx.prescriptionDate() : null,
                        today
                    );
                } catch (IllegalArgumentException ex) {
                    rejectedUnsafeCounter.increment();
                    throw ex;
                }
            }

            BigDecimal subtotal = BigDecimal.ZERO;
            List<BatchAllocation> allAllocations = new java.util.ArrayList<>();

            for (CheckoutLineRequest line : request.items()) {
                List<LocalBatchEntity> batches = batchRepository.findByMedicineIdOrderByExpiryDateAsc(line.medicineId());
                List<BatchCandidate> candidates = batches.stream()
                    .map(b -> new BatchCandidate(
                        b.getId(), b.getBatchNumber(), b.getMedicineId(),
                        b.getExpiryDate(), b.getAvailableBaseUnits(), b.getStatus()
                    ))
                    .toList();

                List<BatchAllocation> allocations;
                try {
                    allocations = fefoStrategy.allocate(candidates, line.baseUnitsRequested(), today);
                } catch (IllegalStateException ex) {
                    rejectedUnsafeCounter.increment();
                    throw ex;
                }

                Map<String, LocalBatchEntity> byId = batches.stream()
                    .collect(java.util.stream.Collectors.toMap(LocalBatchEntity::getId, b -> b));
                for (BatchAllocation alloc : allocations) {
                    byId.get(alloc.batchId()).deductUnits(alloc.allocatedBaseUnits());
                }
                batchRepository.saveAll(batches);
                allAllocations.addAll(allocations);

                BigDecimal lineTotal = line.unitPriceBase()
                    .multiply(BigDecimal.valueOf(line.baseUnitsRequested()))
                    .setScale(2, RoundingMode.HALF_UP);
                subtotal = subtotal.add(lineTotal);
            }

            BigDecimal discount = request.discountAmount() != null ? request.discountAmount() : BigDecimal.ZERO;
            BigDecimal total = subtotal.subtract(discount).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
            String saleId = "SALE-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
            String opId = "OP-" + request.idempotencyKey();

            String payload = "{\"saleId\":\"" + saleId + "\",\"total\":" + total + "}";
            SyncOutboxEntity outbox = new SyncOutboxEntity(
                opId,
                branchProperties.branchId(),
                branchProperties.deviceId(),
                OperationType.SALE_COMPLETED.name(),
                saleId,
                payload,
                logicalClock.getAndIncrement(),
                clock.instant(),
                1
            );
            outboxRepository.save(outbox);

            return new CheckoutResult(saleId, opId, total, allAllocations);
        });
    }
}
