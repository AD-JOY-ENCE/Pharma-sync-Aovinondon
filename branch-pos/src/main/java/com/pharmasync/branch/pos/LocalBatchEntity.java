package com.pharmasync.branch.pos;

import com.pharmasync.domain.enums.BatchStatus;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "local_batches")
public class LocalBatchEntity {
    @Id
    private String id;

    @Column(name = "batch_number", nullable = false)
    private String batchNumber;

    @Column(name = "medicine_id", nullable = false)
    private String medicineId;

    @Column(name = "expiry_date", nullable = false)
    private LocalDate expiryDate;

    @Column(name = "available_base_units", nullable = false)
    private int availableBaseUnits;

    @Column(name = "selling_price_base", nullable = false, precision = 12, scale = 4)
    private BigDecimal sellingPriceBase;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private BatchStatus status;

    protected LocalBatchEntity() {}

    public LocalBatchEntity(String id, String batchNumber, String medicineId, LocalDate expiryDate, int availableBaseUnits, BigDecimal sellingPriceBase, BatchStatus status) {
        this.id = id;
        this.batchNumber = batchNumber;
        this.medicineId = medicineId;
        this.expiryDate = expiryDate;
        this.availableBaseUnits = availableBaseUnits;
        this.sellingPriceBase = sellingPriceBase;
        this.status = status;
    }

    public String getId() { return id; }
    public String getBatchNumber() { return batchNumber; }
    public String getMedicineId() { return medicineId; }
    public LocalDate getExpiryDate() { return expiryDate; }
    public int getAvailableBaseUnits() { return availableBaseUnits; }
    public BigDecimal getSellingPriceBase() { return sellingPriceBase; }
    public BatchStatus getStatus() { return status; }

    public void deductUnits(int units) {
        if (units <= 0 || units > this.availableBaseUnits) {
            throw new IllegalStateException("Cannot deduct " + units + " from batch " + batchNumber);
        }
        this.availableBaseUnits -= units;
    }

    public void transitionStatus(BatchStatus next) {
        this.status = this.status.transitionTo(next);
    }
}
