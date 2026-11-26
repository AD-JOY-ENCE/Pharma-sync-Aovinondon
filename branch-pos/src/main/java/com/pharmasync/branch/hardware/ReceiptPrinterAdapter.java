package com.pharmasync.branch.hardware;

import java.math.BigDecimal;
import java.util.List;

/**
 * Adapter Pattern (FR3, C8): Abstracts ESC/POS thermal receipt printers.
 */
public interface ReceiptPrinterAdapter {
    record ReceiptLine(String description, int qty, String unit, BigDecimal lineTotal) {}
    record ReceiptPayload(String branchName, String saleId, List<ReceiptLine> lines, BigDecimal total) {}

    String formatEscPosText(ReceiptPayload payload);
}
