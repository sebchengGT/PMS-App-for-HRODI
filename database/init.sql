-- Enable Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS ltree;

-- 0. Tenants Table (Multi-Tenancy)
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed Default Tenant
INSERT INTO tenants (id, name) VALUES ('00000000-0000-0000-0000-000000000000', 'Default Tenant');

-- 1. Employees Table
CREATE TABLE employees (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) DEFAULT '00000000-0000-0000-0000-000000000000',
    mock_auth_id TEXT UNIQUE NOT NULL, -- Simulates Firebase UID
    email TEXT NOT NULL,
    office TEXT, -- e.g., 'Finance', 'IT'
    position TEXT,
    employment_status TEXT CHECK (employment_status IN ('Plantilla', 'Non-Plantilla'))
);

ALTER TABLE employees ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_employees ON employees
    USING (tenant_id = current_setting('app.current_tenant', true)::uuid);

-- 2. Projects Table
CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) DEFAULT '00000000-0000-0000-0000-000000000000',
    name TEXT NOT NULL,
    description TEXT,
    owner_id UUID REFERENCES employees(id),
    status VARCHAR(50) DEFAULT 'Not Started',
    activity_categories JSONB DEFAULT '[]'::jsonb,
    
    -- New Strategic & Financial Data
    strategic_alignment_score INTEGER CHECK (strategic_alignment_score BETWEEN 1 AND 10),
    priority VARCHAR(20) CHECK (priority IN ('Critical', 'High', 'Normal')),
    billing_type VARCHAR(20) CHECK (billing_type IN ('Fixed', 'Time & Material')),
    total_budget_cap NUMERIC(15, 2),
    currency VARCHAR(10) DEFAULT 'PHP',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_projects ON projects
    USING (tenant_id = current_setting('app.current_tenant', true)::uuid);

-- 3. Projects Updates (Associated with Projects)
CREATE TABLE project_updates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    update_date DATE DEFAULT CURRENT_DATE,
    accomplishments JSONB DEFAULT '[]'::jsonb,
    bottlenecks TEXT,
    spillovers JSONB DEFAULT '[]'::jsonb,
    catch_up_plan JSONB DEFAULT '[]'::jsonb,
    milestones JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Note: project_updates relies on project_id, which is secured by RLS on projects table. 
-- However, for strict RLS, we should add tenant_id to all tables or use joins in policies. 
-- For simplicity in this prototype upgrade, we'll rely on application logic or join-based policies if needed. 
-- Adding tenant_id here is safer.
ALTER TABLE project_updates ADD COLUMN tenant_id UUID REFERENCES tenants(id) DEFAULT '00000000-0000-0000-0000-000000000000';
ALTER TABLE project_updates ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_project_updates ON project_updates
    USING (tenant_id = current_setting('app.current_tenant', true)::uuid);


-- 4. Tasks Table (Hierarchical - LTREE) - aka Activities
CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) DEFAULT '00000000-0000-0000-0000-000000000000',
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    status TEXT DEFAULT 'Pending',
    path ltree, -- format: root_id.child_id.grandchild_id
    
    -- Timeline Data (Baseline vs Actual)
    start_date DATE NOT NULL DEFAULT CURRENT_DATE, -- Current Plan Start
    due_date DATE NOT NULL DEFAULT CURRENT_DATE + INTERVAL '7 days', -- Current Plan End
    planned_start DATE, -- Baseline Start
    planned_end DATE, -- Baseline End
    actual_start DATE,
    actual_end DATE,
    
    assigned_to UUID REFERENCES employees(id),
    estimated_hours NUMERIC(5, 2) DEFAULT 0,
    actual_hours NUMERIC(5, 2) DEFAULT 0,
    
    estimated_cost NUMERIC(12, 2) DEFAULT 0,
    actual_cost NUMERIC(12, 2) DEFAULT 0,

    dependencies UUID[] DEFAULT '{}',
    dependency_type VARCHAR(20) DEFAULT 'Finish-to-Start',
    
    version INTEGER DEFAULT 1, -- Optimistic Locking

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX tasks_path_idx ON tasks USING GIST (path);
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_tasks ON tasks
    USING (tenant_id = current_setting('app.current_tenant', true)::uuid);


-- 5. Progress Logs & History (Existing)
CREATE TABLE progress_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) DEFAULT '00000000-0000-0000-0000-000000000000',
    employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
    week_start_date DATE NOT NULL,
    accomplishments TEXT,
    milestones JSONB DEFAULT '[]'::jsonb,
    bottlenecks TEXT,
    spillovers TEXT,
    catch_up_plan TEXT,
    version INTEGER DEFAULT 1
);

ALTER TABLE progress_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_progress_logs ON progress_logs
    USING (tenant_id = current_setting('app.current_tenant', true)::uuid);

CREATE TABLE progress_log_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    log_id UUID REFERENCES progress_logs(id) ON DELETE CASCADE,
    previous_content JSONB,
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
-- History is usually system-level or read-only via parent, but let's RLS it too for consistency if queried directly
-- Adding tenant_id to history might be redundant if we check log_id, but safer for direct queries.
-- For now, we leave it as is, access control via API/log_id.


-- 6. Audit Logs (New)
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) DEFAULT '00000000-0000-0000-0000-000000000000',
    entity_id UUID NOT NULL,
    table_name TEXT,
    action TEXT NOT NULL,
    changed_by UUID, -- Intended to be the user ID, needs app.current_user set
    old_values JSONB,
    new_values JSONB,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_audit_logs ON audit_logs
    USING (tenant_id = current_setting('app.current_tenant', true)::uuid);

-- 7. Audit Trigger for Tasks
CREATE OR REPLACE FUNCTION log_tasks_audit()
RETURNS TRIGGER AS $$
DECLARE
    current_tenant UUID;
    current_user UUID;
BEGIN
    -- Attempt to get session variables, default to NULL if not set
    BEGIN
        current_tenant := current_setting('app.current_tenant')::uuid;
    EXCEPTION WHEN OTHERS THEN
        current_tenant := NULL;
    END;
    
    BEGIN
        current_user := current_setting('app.current_user_id')::uuid;
    EXCEPTION WHEN OTHERS THEN
        current_user := NULL;
    END;

    IF (TG_OP = 'DELETE') THEN
        INSERT INTO audit_logs (tenant_id, entity_id, table_name, action, changed_by, old_values, timestamp)
        VALUES (OLD.tenant_id, OLD.id, 'tasks', 'DELETE', current_user, row_to_json(OLD), CURRENT_TIMESTAMP);
        RETURN OLD;
    ELSIF (TG_OP = 'UPDATE') THEN
        INSERT INTO audit_logs (tenant_id, entity_id, table_name, action, changed_by, old_values, new_values, timestamp)
        VALUES (NEW.tenant_id, NEW.id, 'tasks', 'UPDATE', current_user, row_to_json(OLD), row_to_json(NEW), CURRENT_TIMESTAMP);
        RETURN NEW;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_tasks_trigger
AFTER UPDATE OR DELETE ON tasks
FOR EACH ROW EXECUTE FUNCTION log_tasks_audit();

-- 8. Existing Progress Log Trigger
CREATE OR REPLACE FUNCTION log_progress_changes()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO progress_log_history (log_id, previous_content)
    VALUES (OLD.id, row_to_json(OLD));
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_progress_log_update
BEFORE UPDATE ON progress_logs
FOR EACH ROW
EXECUTE FUNCTION log_progress_changes();


-- 5. Seeding Data (Modified for Tenants)
-- Insert Employees
INSERT INTO employees (mock_auth_id, email, office, position, employment_status) VALUES
('user1', 'alice@deped.gov.ph', 'Finance', 'Financial Analyst', 'Plantilla'),
('user2', 'bob@deped.gov.ph', 'IT', 'System Administrator', 'Plantilla'),
('user3', 'charlie@deped.gov.ph', 'HR', 'HR Officer', 'Non-Plantilla'),
('user4', 'diana@deped.gov.ph', 'Procurement', 'Procurement Specialist', 'Plantilla'),
('user5', 'evan@deped.gov.ph', 'Finance', 'Accountant', 'Non-Plantilla'),
('user6', 'fiona@deped.gov.ph', 'IT', 'Developer', 'Non-Plantilla'),
('user7', 'george@deped.gov.ph', 'Admin', 'Admin Assistant', 'Plantilla'),
('user8', 'hannah@deped.gov.ph', 'HR', 'Training Specialist', 'Plantilla'),
('user9', 'ian@deped.gov.ph', 'Legal', 'Legal Assistant', 'Non-Plantilla'),
('user10', 'jane@deped.gov.ph', 'Operations', 'Operations Manager', 'Plantilla');

-- Insert Projects
INSERT INTO projects (name, description, status) VALUES 
('DepEd Computerization Program', 'Distribution of laptops to teachers nationwide.', 'On Track'),
('School Building Repair Program', 'Repair of 500 classrooms in Region 1.', 'Delayed'),
('Learning Materials Procurement', 'Procurement of Grade 7 Math texbooks.', 'Not Started');

-- Insert Tasks (Example)
-- Assuming UUIDs are generated, we can't easily reference them in SQL script without variables or RETURNING.
-- omitting task seed data for simplicity unless requested.


-- 9. Financial Module
CREATE TABLE budgets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) DEFAULT '00000000-0000-0000-0000-000000000000',
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    total_cap NUMERIC(12, 2) NOT NULL DEFAULT 0,
    hourly_rate NUMERIC(10, 2) NOT NULL DEFAULT 0,
    currency VARCHAR(10) DEFAULT 'PHP',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(project_id) -- One budget per project
);

ALTER TABLE budgets ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_budgets ON budgets
    USING (tenant_id = current_setting('app.current_tenant', true)::uuid);

CREATE TABLE expenses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) DEFAULT '00000000-0000-0000-0000-000000000000',
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    amount NUMERIC(12, 2) NOT NULL,
    category TEXT,
    is_billable BOOLEAN DEFAULT FALSE,
    date DATE DEFAULT CURRENT_DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_expenses ON expenses
    USING (tenant_id = current_setting('app.current_tenant', true)::uuid);

-- Add actual_hours to tasks if it doesn't exist (handled via ALTER in migration or init)
-- We'll include the ALTER command here for idempotency in new inits, or a conditional block if supported.
-- Standard CREATE:
-- ALTER TABLE tasks ADD COLUMN IF NOT EXISTS actual_hours NUMERIC(5, 2) DEFAULT 0;

-- 10. Financial View (EVM)
CREATE OR REPLACE VIEW project_financials AS
SELECT 
    p.id AS project_id,
    p.tenant_id,
    p.name AS project_name,
    COALESCE(b.total_cap, 0) AS total_budget,
    COALESCE(b.hourly_rate, 0) AS hourly_rate,
    
    -- Calculate Labor Cost
    COALESCE(SUM(t.actual_hours) * COALESCE(b.hourly_rate, 0), 0) AS labor_cost,
    
    -- Calculate Expense Cost
    COALESCE((SELECT SUM(amount) FROM expenses e WHERE e.project_id = p.id), 0) AS expense_cost,
    
    -- Total Actual Cost
    (COALESCE(SUM(t.actual_hours) * COALESCE(b.hourly_rate, 0), 0) + 
     COALESCE((SELECT SUM(amount) FROM expenses e WHERE e.project_id = p.id), 0)) AS actual_cost,
     
    -- Burn Rate
    CASE 
        WHEN COALESCE(b.total_cap, 0) > 0 THEN 
            ((COALESCE(SUM(t.actual_hours) * COALESCE(b.hourly_rate, 0), 0) + 
              COALESCE((SELECT SUM(amount) FROM expenses e WHERE e.project_id = p.id), 0)) / b.total_cap) * 100
        ELSE 0 
    END AS burn_rate
    
FROM projects p
LEFT JOIN budgets b ON p.id = b.project_id
LEFT JOIN tasks t ON p.id = t.project_id
GROUP BY p.id, p.tenant_id, p.name, b.total_cap, b.hourly_rate;

