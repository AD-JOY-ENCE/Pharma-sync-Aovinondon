package com.pharmasync.branch.hardware;

import org.springframework.stereotype.Component;

@Component
public class ThermalReceiptPrinterMockAdapter implements ReceiptPrinterAdapter {
    @Override
    public String formatEscPosText(ReceiptPayload payload) {
        StringBuilder sb = new StringBuilder();
        sb.append("================================\n");
        sb.append("PHARMASYNC POS - ").append(payload.branchName()).append("\n");
        sb.append("Sale ID: ").append(payload.saleId()).append("\n");
        sb.append("--------------------------------\n");
        for (ReceiptLine line : payload.lines()) {
            sb.append(line.description())
              .append(" x").append(line.qty()).append(" ").append(line.unit())
              .append("  ").append(line.lineTotal()).append("\n");
        }
        sb.append("--------------------------------\n");
        sb.append("TOTAL: ").append(payload.total()).append("\n");
        sb.append("================================\n");
        return sb.toString();
    }
}
