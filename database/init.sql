-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Create Employees Table
CREATE TABLE employees (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mock_auth_id TEXT UNIQUE NOT NULL, -- Simulates Firebase UID
    email TEXT NOT NULL,
    office TEXT, -- e.g., 'Finance', 'IT'
    position TEXT,
    employment_status TEXT CHECK (employment_status IN ('Plantilla', 'Non-Plantilla'))
);

-- 2. Create Progress Logs Table
CREATE TABLE progress_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
    week_start_date DATE NOT NULL,
    accomplishments TEXT,
    milestones JSONB DEFAULT '[]'::jsonb, -- Array of objects: { title, due_date, status }
    bottlenecks TEXT,
    spillovers TEXT,
    catch_up_plan TEXT,
    version INTEGER DEFAULT 1 -- For Optimistic Locking
);

-- 3. Create Progress Log History (Audit Trail)
CREATE TABLE progress_log_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    log_id UUID REFERENCES progress_logs(id) ON DELETE CASCADE,
    previous_content JSONB, -- Snapshot of data before update
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Trigger Function for Audit Trail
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

-- 5. Seeding Data
-- Insert 10 Dummy Employees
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

-- Insert 5 Weeks of Progress Logs for Alice (user1)
INSERT INTO progress_logs (employee_id, week_start_date, accomplishments, milestones, bottlenecks, spillovers, catch_up_plan)
SELECT 
    id, 
    '2025-01-01', 
    'Completed financial reports for Q4.', 
    '[{"title": "Submit Budget Proposal", "due_date": "2025-01-15", "status": "Pending"}]', 
    'Waiting for approval.', 
    'None', 
    'Follow up with director.'
FROM employees WHERE mock_auth_id = 'user1';

INSERT INTO progress_logs (employee_id, week_start_date, accomplishments, milestones, bottlenecks, spillovers, catch_up_plan)
SELECT 
    id, 
    '2025-01-08', 
    'Drafted initial budget proposal.', 
    '[{"title": "Submit Budget Proposal", "due_date": "2025-01-15", "status": "In Progress"}]', 
    'None', 
    'None', 
    'None'
FROM employees WHERE mock_auth_id = 'user1';

INSERT INTO progress_logs (employee_id, week_start_date, accomplishments, milestones, bottlenecks, spillovers, catch_up_plan)
SELECT 
    id, 
    '2025-01-15', 
    'Submitted budget proposal.', 
    '[{"title": "Submit Budget Proposal", "due_date": "2025-01-15", "status": "Completed"}]', 
    'None', 
    'None', 
    'None'
FROM employees WHERE mock_auth_id = 'user1';

INSERT INTO progress_logs (employee_id, week_start_date, accomplishments, milestones, bottlenecks, spillovers, catch_up_plan)
SELECT 
    id, 
    '2025-01-22', 
    'Started Q1 audit preparation.', 
    '[{"title": "Q1 Audit", "due_date": "2025-03-31", "status": "Not Started"}]', 
    'Missing receipts from Ops.', 
    'Audit prep delayed.', 
    'Send memo to Ops.'
FROM employees WHERE mock_auth_id = 'user1';

INSERT INTO progress_logs (employee_id, week_start_date, accomplishments, milestones, bottlenecks, spillovers, catch_up_plan)
SELECT 
    id, 
    '2025-01-29', 
    'Continued audit prep.', 
    '[{"title": "Q1 Audit", "due_date": "2025-03-31", "status": "In Progress"}]', 
    'Still waiting for receipts.', 
    'None', 
    'Meeting scheduled with Ops.'
FROM employees WHERE mock_auth_id = 'user1';

-- 6. Projects System
CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    description TEXT,
    owner_id UUID REFERENCES employees(id),
    status VARCHAR(50) DEFAULT 'Not Started',
    activity_categories JSONB DEFAULT '[]'::jsonb, -- Array of strings e.g. ["Pre-implementation", "Implementation", "M&E"]
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE project_updates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    update_date DATE DEFAULT CURRENT_DATE,
    accomplishments JSONB DEFAULT '[]'::jsonb, -- Array of { title, description, date }
    bottlenecks TEXT, -- Kept as simple text for now unless specified otherwise, actually user didn't specify bottlenecks update, but usually goes with spillovers. I'll keep it text or might as well make it consistent? User didn't ask for bottlenecks. I'll leave bottlenecks as TEXT to be safe.
    spillovers JSONB DEFAULT '[]'::jsonb, -- Array of { title, description, initial_date, new_date }
    catch_up_plan JSONB DEFAULT '[]'::jsonb, -- Array of { title, description, date }
    milestones JSONB DEFAULT '[]'::jsonb, -- Array of { name, description, date, physical_target, physical_actual, financial_target, financial_actual, status }
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed Data for Projects
INSERT INTO projects (name, description, status) VALUES 
('DepEd Computerization Program', 'Distribution of laptops to teachers nationwide.', 'On Track'),
('School Building Repair Program', 'Repair of 500 classrooms in Region 1.', 'Delayed'),
('Learning Materials Procurement', 'Procurement of Grade 7 Math texbooks.', 'Not Started');

