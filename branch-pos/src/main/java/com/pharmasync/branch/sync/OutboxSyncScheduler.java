package com.pharmasync.branch.sync;

import com.pharmasync.branch.config.BranchProperties;
import com.pharmasync.domain.sync.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;

import java.time.Clock;
import java.time.Instant;
import java.util.List;

/**
 * FR4 & QA5: Background synchronization scheduler using Spring RestClient,
 * exponential backoff, batched uploads, and durable checkpoint acknowledgments.
 */
@Component
public class OutboxSyncScheduler {
    private static final Logger log = LoggerFactory.getLogger(OutboxSyncScheduler.class);

    private final SyncOutboxRepository outboxRepository;
    private final BranchProperties properties;
    private final RestClient restClient;
    private final Clock clock;

    public OutboxSyncScheduler(
        SyncOutboxRepository outboxRepository,
        BranchProperties properties,
        RestClient.Builder restClientBuilder,
        Clock clock
    ) {
        this.outboxRepository = outboxRepository;
        this.properties = properties;
        this.restClient = restClientBuilder.baseUrl(properties.headOfficeBaseUrl()).build();
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${pharmasync.branch.sync-interval-ms:15000}")
    @Transactional
    public void flushPendingOutbox() {
        Instant now = clock.instant();
        List<SyncStatus> eligibleStatuses = List.of(SyncStatus.PENDING, SyncStatus.FAILED_RETRYABLE);
        List<SyncOutboxEntity> batch = outboxRepository
            .findByStatusInAndNextRetryAtIsNullOrStatusInAndNextRetryAtBeforeOrderByLogicalClockAsc(
                eligibleStatuses, eligibleStatuses, now, PageRequest.of(0, properties.syncBatchSize())
            );

        if (batch.isEmpty()) {
            return;
        }

        List<SyncOperationEnvelope> envelopes = batch.stream()
            .map(e -> new SyncOperationEnvelope(
                e.getOperationId(), e.getBranchId(), e.getDeviceId(),
                OperationType.valueOf(e.getOperationType()), e.getEntityId(),
                e.getPayloadJson(), e.getLogicalClock(), e.getCreatedAt(), e.getSchemaVersion()
            ))
            .toList();

        try {
            SyncBatchAckResponse ack = restClient.post()
                .uri("/api/v1/sync/upload")
                .header("X-Branch-Device-Token", properties.deviceToken())
                .body(new SyncBatchRequest(properties.branchId(), properties.deviceId(), 0L, envelopes))
                .retrieve()
                .body(SyncBatchAckResponse.class);

            if (ack != null) {
                batch.forEach(SyncOutboxEntity::markAcknowledged);
                outboxRepository.saveAll(batch);
            }
        } catch (Exception ex) {
            log.warn("Sync batch deferred due to connectivity/server error: {}", ex.getMessage());
            for (SyncOutboxEntity item : batch) {
                long backoffSeconds = Math.min(300L, (long) Math.pow(2, Math.min(8, item.getRetryCount())) * 5L);
                item.markRetryableFailure(ex.getMessage(), now.plusSeconds(backoffSeconds));
            }
            outboxRepository.saveAll(batch);
        }
    }
}
