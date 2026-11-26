package com.pharmasync.headoffice.sync;

import com.pharmasync.domain.sync.SyncBatchAckResponse;
import com.pharmasync.domain.sync.SyncBatchRequest;
import com.pharmasync.domain.sync.SyncOperationEnvelope;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

/**
 * FR4 & C4: Idempotent, ordered central synchronization engine.
 * Guarantees Unit of Work atomicity and lost-ACK replay safety.
 */
@Service
public class SyncIngestionService {

    private final SyncOperationRepository syncOperationRepository;
    private final Timer syncDurationTimer;
    private final Counter deduplicatedCounter;
    private final AtomicLong ackSequenceGenerator = new AtomicLong(1000L);

    public SyncIngestionService(
        SyncOperationRepository syncOperationRepository,
        MeterRegistry meterRegistry
    ) {
        this.syncOperationRepository = syncOperationRepository;
        this.syncDurationTimer = Timer.builder("pharmasync.sync.ingestion.duration")
            .description("Duration of Head Office sync batch ingestion")
            .register(meterRegistry);
        this.deduplicatedCounter = Counter.builder("pharmasync.sync.deduplicated.count")
            .description("Count of replayed operations skipped via idempotency checkpoint")
            .register(meterRegistry);
    }

    @Transactional
    public SyncBatchAckResponse ingestBatch(SyncBatchRequest request) {
        return syncDurationTimer.record(() -> {
            List<SyncOperationEnvelope> ordered = request.operations().stream()
                .sorted(Comparator
                    .comparingLong(SyncOperationEnvelope::logicalClock)
                    .thenComparing(SyncOperationEnvelope::createdAt)
                    .thenComparing(SyncOperationEnvelope::operationId))
                .toList();

            List<SyncBatchAckResponse.AckItem> ackItems = new ArrayList<>();
            long highestClock = request.lastAcknowledgedLogicalClock();

            for (SyncOperationEnvelope op : ordered) {
                var existing = syncOperationRepository.findByBranchIdAndOperationId(op.branchId(), op.operationId());
                if (existing.isPresent()) {
                    deduplicatedCounter.increment();
                    ackItems.add(new SyncBatchAckResponse.AckItem(
                        op.operationId(),
                        "DUPLICATE_ALREADY_PROCESSED",
                        existing.get().getServerAckSeq(),
                        "Idempotent replay skipped; original ACK sequence returned"
                    ));
                } else {
                    long seq = ackSequenceGenerator.incrementAndGet();
                    SyncOperationEntity saved = new SyncOperationEntity(
                        UUID.randomUUID().toString(),
                        op.operationId(),
                        op.branchId(),
                        op.deviceId(),
                        op.operationType().name(),
                        op.entityId(),
                        op.payloadJson(),
                        op.logicalClock(),
                        op.createdAt(),
                        op.schemaVersion(),
                        seq
                    );
                    syncOperationRepository.save(saved);
                    ackItems.add(new SyncBatchAckResponse.AckItem(
                        op.operationId(),
                        "APPLIED",
                        seq,
                        "Durably persisted and reconciled"
                    ));
                }
                if (op.logicalClock() > highestClock) {
                    highestClock = op.logicalClock();
                }
            }

            return new SyncBatchAckResponse(
                request.branchId(),
                highestClock,
                Instant.now(),
                ackItems
            );
        });
    }
}
