package com.pharmasync.branch.pos;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LocalBatchRepository extends JpaRepository<LocalBatchEntity, String> {
    List<LocalBatchEntity> findByMedicineIdOrderByExpiryDateAsc(String medicineId);
}
