package com.pharmasync.headoffice.reorder;

import org.springframework.stereotype.Service;
import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * FR9: Transparent Reorder Point & Inventory Position calculation.
 * Prevents double-counting incoming stock by including only DISPATCHED / IN_TRANSIT units.
 */
@Service
public class ReorderCalculatorService {

    public record ReorderInput(
        String branchId,
        String medicineId,
        int totalUnitsSoldLast30Days,
        int supplierLeadTimeDays,
        int safetyStockUnits,
        int availableOnHandUnits,
        int inTransitIncomingUnits
    ) {}

    public record ReorderOutput(
        BigDecimal avgDailySales,
        int reorderPointUnits,
        int inventoryPositionUnits,
        int suggestedOrderUnits,
        boolean urgent
    ) {}

    public ReorderOutput calculate(ReorderInput input) {
        BigDecimal avgDaily = BigDecimal.valueOf(input.totalUnitsSoldLast30Days())
            .divide(BigDecimal.valueOf(30), 2, RoundingMode.HALF_UP);

        int reorderPoint = avgDaily
            .multiply(BigDecimal.valueOf(input.supplierLeadTimeDays()))
            .setScale(0, RoundingMode.CEILING)
            .intValue() + input.safetyStockUnits();

        int inventoryPosition = input.availableOnHandUnits() + input.inTransitIncomingUnits();
        int suggestedOrder = Math.max(0, reorderPoint - inventoryPosition);
        boolean urgent = input.availableOnHandUnits() <= input.safetyStockUnits() || suggestedOrder > 0;

        return new ReorderOutput(avgDaily, reorderPoint, inventoryPosition, suggestedOrder, urgent);
    }
}
