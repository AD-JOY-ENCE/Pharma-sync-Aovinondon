package com.pharmasync.branch.sync;

import com.pharmasync.domain.sync.SyncStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.List;

public interface SyncOutboxRepository extends JpaRepository<SyncOutboxEntity, String> {
    List<SyncOutboxEntity> findByStatusInAndNextRetryAtIsNullOrStatusInAndNextRetryAtBeforeOrderByLogicalClockAsc(
        List<SyncStatus> statuses1, List<SyncStatus> statuses2, Instant now, Pageable pageable
    );
    long countByStatusIn(List<SyncStatus> statuses);
}
