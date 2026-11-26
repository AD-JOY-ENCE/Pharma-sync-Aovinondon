# PharmaSync Architecture Diagrams (C7)

## 1. C4 Context Diagram
```mermaid
flowchart LR
    Pharmacist["Pharmacist / Cashier\n(Branch Counter)"]
    BranchMgr["Branch Manager"]
    HOMgr["Head Office Manager / Super Admin"]
    Scanner["USB HID Barcode Scanner"]
    Printer["Thermal Receipt Printer"]

    subgraph PharmaSync["PharmaSync Distributed Platform"]
        BranchPOS["Branch POS Nodes (BR-001, BR-002, BR-003)"]
        HeadOffice["Head Office Central System"]
    end

    Pharmacist --> BranchPOS
    BranchMgr --> BranchPOS
    Scanner --> BranchPOS
    BranchPOS --> Printer
    HOMgr --> HeadOffice
    BranchPOS <-->|"Operation-Based Sync (REST/JSON + Checkpoints)\nTolerates 72h Network Partitions"| HeadOffice
```

## 2. C4 Container Diagram
```mermaid
flowchart TB
    SPA["React + TypeScript SPA\n(MVVM Branch POS & HO Portal)"]

    subgraph BranchNode["Branch Node (x3 Independent Instances)"]
        BranchAPI["Spring Boot 4.x Branch POS API\n(:8081 / :8082 / :8083)"]
        BranchH2[("Embedded File-Based H2\nInventory, Sales, Outbox, Checkpoints")]
        SyncSched["OutboxSyncScheduler\n(RestClient + Backoff)"]
    end

    subgraph CentralNode["Head Office Cluster"]
        HoAPI["Spring Boot 4.x Head Office API\n(:8080)"]
        HoPG[("PostgreSQL 16\nCatalogue, Ledger, SyncLog, Conflicts")]
    end

    SPA --> BranchAPI
    SPA --> HoAPI
    BranchAPI --> BranchH2
    SyncSched --> BranchH2
    SyncSched -->|"POST /api/v1/sync/upload\nGET /api/v1/sync/updates"| HoAPI
    HoAPI --> HoPG
```

## 3. C4 Component Diagram (Branch POS Checkout & Outbox)
```mermaid
flowchart LR
    PosCtrl["PosController"] --> PosSvc["PosCheckoutService\n(@Transactional Unit of Work)"]
    PosSvc --> Fefo["FefoBatchPickingStrategy"]
    PosSvc --> RxVal["PrescriptionValidator"]
    PosSvc --> Pack["PackComposite\n(Box -> Strip -> Tablet)"]
    PosSvc --> BatchRepo["LocalBatchRepository"]
    PosSvc --> OutboxRepo["SyncOutboxRepository"]
    SyncWorker["OutboxSyncScheduler"] --> OutboxRepo
    SyncWorker --> Rest["Spring RestClient"]
```

## 4. Entity-Relationship (ER) Summary Diagram
```mermaid
erDiagram
    BRANCH ||--o{ BRANCH_DEVICE : owns
    BRANCH ||--o{ BATCH : holds
    MEDICINE ||--|| MEDICINE_PACK : defines
    MEDICINE ||--o{ REGIONAL_PRICE : priced_by
    MEDICINE ||--o{ BATCH : stocked_as
    SUPPLIER ||--o{ BATCH : supplies
    BATCH ||--|| INVENTORY_BALANCE : tracks
    SALE ||--|{ SALE_ITEM : contains
    SALE ||--o| PRESCRIPTION : requires_when_rx
    SALE_ITEM ||--|{ SALE_BATCH_ALLOCATION : allocates_fefo
    STOCK_TRANSFER ||--|{ STOCK_TRANSFER_ITEM : moves
    BRANCH ||--o{ SYNC_OPERATION : emits
    SYNC_OPERATION ||--o{ SYNC_CONFLICT : triggers
```

## 5. Deployment Diagram (8 GB RAM Docker Compose)
```mermaid
flowchart TB
    Browser["Operator Browser (:3000)"] --> Nginx["Nginx Frontend Container (128 MB)"]
    Nginx --> HO["Head Office Container :8080 (768 MB)"]
    Nginx --> B1["Branch-1 Container :8081 (512 MB)"]
    Nginx --> B2["Branch-2 Container :8082 (512 MB)"]
    Nginx --> B3["Branch-3 Container :8083 (512 MB)"]
    HO --> PG[("PostgreSQL 16 (512 MB)")]
    B1 --> H2_1[("Volume: branch1_h2")]
    B2 --> H2_2[("Volume: branch2_h2")]
    B3 --> H2_3[("Volume: branch3_h2")]
```

## 6. Offline Checkout Sequence Diagram
```mermaid
sequenceDiagram
    actor Cashier
    participant UI as Branch POS SPA
    participant POS as PosCheckoutService
    participant DB as File-Based H2
    Cashier->>UI: Scan barcode & enter Rx (if Rx-only)
    UI->>POS: POST /pos/checkout (idempotencyKey)
    POS->>DB: Begin @Transactional Unit of Work
    POS->>POS: Validate Rx & Exclude Expired/Recalled/Quarantined
    POS->>POS: Allocate earliest expiry via FEFO
    POS->>DB: Deduct Inventory + Save Sale + Save Outbox Op
    DB-->>POS: Commit Atomic Transaction
    POS-->>UI: 201 Created + Printable Receipt
```

## 7. Resumable Synchronization Sequence Diagram (Lost-ACK Safe)
```mermaid
sequenceDiagram
    participant Outbox as Branch OutboxScheduler
    participant H2 as Branch H2
    participant HO as Head Office SyncIngestionService
    participant PG as PostgreSQL
    Outbox->>H2: Read PENDING ops ordered by logicalClock
    Outbox->>HO: POST /api/v1/sync/upload (batch)
    HO->>PG: Check UNIQUE(branch_id, operation_id)
    HO->>PG: Persist new ops + Resolve Conflicts + Commit
    Note over Outbox,HO: Suppose network drops before HTTP 200 arrives
    Outbox->>HO: Retry same batch (exponential backoff)
    HO->>PG: Detect existing (branch_id, operation_id)
    HO-->>Outbox: 200 OK (DUPLICATE_ALREADY_PROCESSED + original ackSeq)
    Outbox->>H2: Mark ACKNOWLEDGED & advance SyncCheckpoint
```

## 8. Recall Propagation Sequence Diagram
```mermaid
sequenceDiagram
    actor HOMgr as Head Office Manager
    participant HO as Head Office RecallService
    participant Pub as CentralUpdatePublisher (Observer)
    participant Branch as Branch Sync Client
    participant Cart as Open POS Cart
    HOMgr->>HO: Issue Recall (batchNumber, reason, officialTimestamp)
    HO->>Pub: Publish BatchRecalledEvent (catalogueVersion++)
    Branch->>HO: Poll /api/v1/sync/updates?sinceVersion=N
    HO-->>Branch: Deliver BatchRecalledEvent
    Branch->>Branch: Set local batch status = RECALLED
    Branch->>Cart: Revalidate open cart & block future sales
    Branch->>HO: Upload RECALL_ACKNOWLEDGED operation
```
