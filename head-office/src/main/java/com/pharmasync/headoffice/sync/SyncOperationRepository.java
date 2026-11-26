package com.pharmasync.headoffice.sync;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

/**
 * Repository Pattern (C8): Abstracts durable central operation deduplication.
 */
public interface SyncOperationRepository extends JpaRepository<SyncOperationEntity, String> {
    Optional<SyncOperationEntity> findByBranchIdAndOperationId(String branchId, String operationId);
}
