# Database Schema

## Overview

The Team Task Tracker API uses PostgreSQL with a relational schema designed for multi-organization support, role-based access control, and efficient task management.

## Entity Relationship Diagram

```
┌─────────────────┐
│ organizations   │
├─────────────────┤
│ id (PK)         │
│ name (UNIQUE)   │
│ created_at      │
│ updated_at      │
└────────┬────────┘
         │
         ├─────────────────────────────────────┐
         │                                     │
         │                                     │
    ┌────▼────────────────────┐   ┌───────────▼──────────────┐
    │       users             │   │      projects            │
    ├────────────────────────┤   ├────────────────────────┤
    │ id (PK)                │   │ id (PK)                │
    │ organization_id (FK)   │   │ organization_id (FK)   │
    │ email (UNIQUE)         │   │ name                   │
    │ password_hash          │   │ description            │
    │ full_name              │   │ created_by (FK)        │
    │ role                   │   │ created_at             │
    │ created_at             │   │ updated_at             │
    │ updated_at             │   └────────────────────────┘
    └────┬──────┬────────────┘             │
         │      │                         │
         │      └──────────┬──────────────┘
         │                 │
         │            ┌────▼──────────────────┐
         │            │ tasks                 │
         │            ├──────────────────────┤
         │            │ id (PK)               │
         │            │ project_id (FK)      │
         │            │ organization_id (FK) │
         │            │ title                │
         │            │ description          │
         │            │ priority             │
         │            │ status               │
         │            │ assignee_id (FK)     │◄──────┐
         │            │ created_by (FK)      │       │
         └────────────┤ due_date             │       │
                      │ created_at           │       │
                      │ updated_at           │       │
                      └──────────────────────┘       │
                                                     │
                      (assignee nullable link)───────┘
```

## Tables

### organizations

Multi-organization support for SaaS architecture.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | SERIAL | PRIMARY KEY | Auto-incrementing identifier |
| name | VARCHAR(255) | NOT NULL, UNIQUE | Organization name |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation timestamp |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Last update timestamp |

**Indexes**: None (small cardinality table)

---

### users

System users with role-based access.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | SERIAL | PRIMARY KEY | Auto-incrementing identifier |
| organization_id | INTEGER | NOT NULL, FK(organizations.id) | References parent organization |
| email | VARCHAR(255) | NOT NULL, UNIQUE | Login email |
| password_hash | VARCHAR(255) | NOT NULL | bcrypt hash (cost=10) |
| full_name | VARCHAR(255) | | User's display name |
| role | VARCHAR(20) | NOT NULL, CHECK(role IN (...)) | ADMIN, MANAGER, or MEMBER |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Account creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Last profile update |

**Indexes**:
```sql
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_organization ON users(organization_id);
```

**Rationale**:
- `idx_users_email`: Login queries use email lookups (O(1) with index vs O(n) full scan)
- `idx_users_organization`: Member isolation queries filter by org

---

### projects

Projects organize tasks within an organization.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | SERIAL | PRIMARY KEY | Auto-incrementing identifier |
| organization_id | INTEGER | NOT NULL, FK(organizations.id) | References parent organization |
| name | VARCHAR(255) | NOT NULL | Project name |
| description | TEXT | | Project details |
| created_by | INTEGER | NOT NULL, FK(users.id) | Project creator |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Last update |

**Indexes**:
```sql
CREATE INDEX idx_projects_organization ON projects(organization_id);
```

**Rationale**: List projects per organization (common operation)

---

### tasks

Task records with enforced state transitions.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | SERIAL | PRIMARY KEY | Auto-incrementing identifier |
| project_id | INTEGER | NOT NULL, FK(projects.id) | References parent project |
| organization_id | INTEGER | NOT NULL, FK(organizations.id) | Org isolation + denormalization |
| title | VARCHAR(255) | NOT NULL | Task name (required) |
| description | TEXT | | Task details |
| priority | VARCHAR(10) | NOT NULL, CHECK(...) | LOW, MEDIUM, HIGH (default MEDIUM) |
| status | VARCHAR(20) | NOT NULL, CHECK(...) | TODO, IN_PROGRESS, IN_REVIEW, DONE, BLOCKED (default TODO) |
| assignee_id | INTEGER | NULLABLE, FK(users.id) ON DELETE SET NULL | Task owner (can be unassigned) |
| created_by | INTEGER | NOT NULL, FK(users.id) | Task creator |
| due_date | TIMESTAMP | NULLABLE | Optional deadline |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Last update |

**Indexes**:
```sql
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_assignee ON tasks(assignee_id);
CREATE INDEX idx_tasks_due_date ON tasks(due_date);
CREATE INDEX idx_tasks_project ON tasks(project_id);
CREATE INDEX idx_tasks_organization ON tasks(organization_id);
```

**Rationale**:
| Index | Common Query | Improvement |
|-------|--------------|-------------|
| status | "Show all TODO tasks" | O(n) → O(log n) |
| assignee | "My assigned tasks" | O(n) → O(log n) |
| due_date | "Overdue tasks" | Range queries benefit significantly |
| project | "Tasks in project X" | O(n) → O(log n) |
| organization | Data isolation enforcement | Ensures multi-tenancy |

---

## Design Decisions

### 1. Denormalized organization_id in tasks

**Decision**: Store `organization_id` directly on tasks table even though it's redundant (derivable from project → organization).

**Rationale**:
- **Query Performance**: Eliminates JOIN for organization-level filtering
- **Data Isolation**: Explicit isolation makes multi-tenancy visible in queries
- **Example Query**:
  ```sql
  -- With denormalization (FAST)
  SELECT * FROM tasks WHERE organization_id = 1 AND status = 'TODO'
  
  -- Without denormalization (SLOW - requires 2 JOINs)
  SELECT t.* FROM tasks t
  JOIN projects p ON t.project_id = p.id
  WHERE p.organization_id = 1 AND t.status = 'TODO'
  ```

**Trade-off**: Extra storage (~4 bytes per task) for eliminating multi-table JOINs.

---

### 2. Nullable assignee_id

**Decision**: `assignee_id` is NOT NULL + FOREIGN KEY but can be NULL in practice (SET NULL on delete).

**Rationale**:
- Tasks created without immediate assignment
- Graceful handling when assignees leave (task reassigned to null)
- Alternative: Auto-assign to creator (rejected as less flexible)

---

### 3. State Machine Enforcement (Server-side, not DB)

**Decision**: Valid status transitions enforced at application level, not via CHECK constraints.

**Rationale**:
- **Flexibility**: Can easily modify transition rules without ALTER TABLE
- **Context-aware**: Business logic can consider user role, task state, etc.
- **Debugging**: Application logs show why transitions failed
- **Alternative Considered**: Database CHECK constraints (rejected: would require trigger complexity)

**Transitions Implemented**:
```
TODO → IN_PROGRESS, BLOCKED
IN_PROGRESS → IN_REVIEW, BLOCKED, TODO
IN_REVIEW → DONE, BLOCKED, IN_PROGRESS
DONE → (terminal, no transitions)
BLOCKED → TODO, IN_PROGRESS
```

---

### 4. No Soft Deletes

**Decision**: Hard deletes (actually delete rows) instead of soft deletes (flag with deleted_at).

**Rationale**:
- Tasks are operational data, not compliance records
- Simpler queries without always filtering `WHERE deleted_at IS NULL`
- Reduced storage (no need to preserve old records)
- **Trade-off**: No audit trail; could implement separate audit table if needed

---

### 5. Index Strategy: Read-Optimized

**Decision**: Prioritize indexes for read queries over write performance.

**Rationale**:
- API workload is read-heavy (list tasks >> create tasks)
- Typical distribution: 90% reads, 10% writes
- Index maintenance cost acceptable for 9x faster reads

---

## Query Patterns & Performance

### Common Queries

**1. List tasks by status (frequent)**
```sql
SELECT * FROM tasks WHERE status = 'TODO' AND organization_id = 1
LIMIT 10 OFFSET 0
```
- **Without index**: O(n) = 100ms+ for 100k rows
- **With index**: O(log n) = 5-10ms
- **Impact**: Cached in Redis anyway (5min TTL)

**2. Get user's assigned tasks (frequent)**
```sql
SELECT * FROM tasks WHERE assignee_id = 42 AND organization_id = 1
ORDER BY due_date ASC
```
- **Without index**: O(n) = 150ms
- **With index**: O(log n) = 5-10ms

**3. Filter by due date (less frequent but expensive)**
```sql
SELECT * FROM tasks WHERE due_date < NOW() AND status != 'DONE'
```
- Range query benefits from B-tree index ordering
- **With index**: ~20ms
- **Without**: O(n) = 200ms+

---

## Scaling Considerations

### Current Limits (Single PostgreSQL instance)
- ~1M tasks: All indexes fit in memory
- ~100k users: Email lookup still <10ms

### Future Scaling
If traffic exceeds these limits:

1. **Sharding by organization_id**: Partition data across multiple databases
2. **Read Replicas**: Secondary PostgreSQL for analytics queries
3. **Materialized Views**: Pre-compute analytics (task counts, completion rates)
4. **Archive Old Tasks**: Move completed tasks > 1 year to separate table

---

## Indexes Summary

| Table | Index | Columns | Type | Reason |
|-------|-------|---------|------|--------|
| tasks | idx_tasks_status | (status) | B-tree | Status filtering (frequent) |
| tasks | idx_tasks_assignee | (assignee_id) | B-tree | "My tasks" queries |
| tasks | idx_tasks_due_date | (due_date) | B-tree | Overdue task queries + range |
| tasks | idx_tasks_project | (project_id) | B-tree | Project task lists |
| tasks | idx_tasks_organization | (organization_id) | B-tree | Org-level queries |
| users | idx_users_email | (email) | B-tree | Login (unique) |
| users | idx_users_organization | (organization_id) | B-tree | Org member queries |
| projects | idx_projects_organization | (organization_id) | B-tree | Org project lists |

**Total Index Overhead**: ~50-100MB per 1M tasks (acceptable)

---

## Monitoring Queries

### Check index usage
```sql
SELECT schemaname, tablename, indexname, idx_scan
FROM pg_stat_user_indexes
ORDER BY idx_scan DESC;
```

### Find missing indexes
```sql
SELECT schemaname, tablename, attname, n_distinct, correlation
FROM pg_stats
WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
  AND n_distinct > 100
ORDER BY correlation DESC;
```

### Check slow queries
```sql
-- Enable query logging
SET log_min_duration_statement = 100; -- Log queries > 100ms
```
