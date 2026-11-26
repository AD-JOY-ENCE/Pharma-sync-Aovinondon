package com.pharmasync.headoffice.sync;

import com.pharmasync.domain.sync.SyncBatchAckResponse;
import com.pharmasync.domain.sync.SyncBatchRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/sync")
@Tag(name = "Synchronization", description = "Operation-based idempotent branch synchronization APIs")
public class SyncIngestionController {

    private final SyncIngestionService syncIngestionService;

    public SyncIngestionController(SyncIngestionService syncIngestionService) {
        this.syncIngestionService = syncIngestionService;
    }

    @PostMapping("/upload")
    @Operation(summary = "Ingest an ordered batch of branch outbox operations idempotently")
    public ResponseEntity<SyncBatchAckResponse> uploadOperations(@Valid @RequestBody SyncBatchRequest request) {
        return ResponseEntity.ok(syncIngestionService.ingestBatch(request));
    }
}
