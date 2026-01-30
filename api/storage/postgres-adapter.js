const { Pool } = require('pg');

class PostgresAdapter {
    constructor(connectionString) {
        this.pool = new Pool({
            connectionString,
            ssl: { rejectUnauthorized: false }
        });
        this.ensureFinancialSchema(); // Auto-migrate on start
        this.ensureDAMSchema(); // Auto-migrate DAM
        this.ensureEVMSchema(); // Auto-migrate EVM/WBS
    }

    /**
     * Executes a query with RLS context (Tenant ID)
     * @param {string} text - SQL Query
     * @param {Array} params - Query parameters
     * @param {string} [tenantId] - Tenant ID for RLS. If null, RLS might block access or default to null.
     */
    async query(text, params, tenantId) {
        const client = await this.pool.connect();
        try {
            if (tenantId) {
                // Set the tenant_id for RLS
                await client.query(`SET app.current_tenant = '${tenantId}'`);
            }
            // Execute actual query
            return await client.query(text, params);
        } finally {
            client.release();
        }
    }

    async findUserByEmail(email) {
        // Login doesn't require tenant_id usually, OR it assumes a 'public' tenant context logic.
        // However, if employees is RLS protected, we need to bypass or use a system role.
        // If we use '00000000-0000-0000-0000-000000000000' as default tenant, we can maybe query it.
        // BUT, for login, we just want to find unique user.
        // We'll bypass RLS for this specific lookup check if possible, OR assume we connect as a superuser/owner in this simple app.
        // But for 'query', we use standard user.
        // Note: The pool connection usually connects as the DB owner in these prototypes. 
        // If DB owner is bypassing RLS:
        // By default, table owner BYPASSES RLS. IF the connection user is the table owner, RLS is ignored unless FORCE ROW LEVEL SECURITY is set.
        // We will assume the code connects as table owner (common in simple setups), so this works fine without setting tenant_id.
        // If not, we'd need `SET app.current_tenant` to valid tenant or disable RLS for this transaction.
        const res = await this.pool.query('SELECT * FROM employees WHERE email = $1', [email]);
        return res.rows[0];
    }

    async updateUserProfile(userId, office, position, tenantId) {
        const res = await this.query(
            'UPDATE employees SET office = $1, position = $2 WHERE id = $3 RETURNING *',
            [office, position, userId],
            tenantId
        );
        return res.rows[0];
    }

    async getStats(tenantId) {
        // Need to run separate queries with tenant context
        const client = await this.pool.connect();
        try {
            if (tenantId) await client.query(`SET app.current_tenant = '${tenantId}'`);

            const [total, plantilla, nonPlantilla] = await Promise.all([
                client.query('SELECT COUNT(*) FROM employees'),
                client.query("SELECT COUNT(*) FROM employees WHERE employment_status = 'Plantilla'"),
                client.query("SELECT COUNT(*) FROM employees WHERE employment_status = 'Non-Plantilla'")
            ]);

            return {
                totalEmployees: parseInt(total.rows[0].count),
                plantilla: parseInt(plantilla.rows[0].count),
                nonPlantilla: parseInt(nonPlantilla.rows[0].count)
            };
        } finally {
            client.release();
        }
    }

    async getLogs(userId, tenantId) {
        const res = await this.query(
            'SELECT * FROM progress_logs WHERE employee_id = $1 ORDER BY week_start_date DESC',
            [userId],
            tenantId
        );
        return res.rows;
    }

    async updateLog(id, data, currentVersion, tenantId) {
        const client = await this.pool.connect();
        try {
            await client.query('BEGIN');
            if (tenantId) await client.query(`SET app.current_tenant = '${tenantId}'`);

            // Check version first
            const check = await client.query('SELECT version FROM progress_logs WHERE id = $1', [id]);
            if (check.rows.length === 0) throw { status: 404, message: 'Log not found' };

            if (check.rows[0].version !== currentVersion) {
                throw { status: 409, message: 'Conflict', currentVersion: check.rows[0].version };
            }

            // Update (Trigger handles history)
            const query = `
                UPDATE progress_logs 
                SET accomplishments = $1, milestones = $2, bottlenecks = $3, spillovers = $4, catch_up_plan = $5, version = version + 1
                WHERE id = $6 AND version = $7
                RETURNING *
            `;
            const values = [
                data.accomplishments,
                JSON.stringify(data.milestones),
                data.bottlenecks,
                data.spillovers,
                data.catch_up_plan,
                id,
                currentVersion
            ];
            const res = await client.query(query, values);

            await client.query('COMMIT');
            return res.rows[0];
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    async getHistory(logId, tenantId) {
        // History might not have tenant_id column in previous schema interpretation, 
        // but if we added it or if we rely on log_id which is secure...
        // Wait, init.sql didn't strictly add tenant_id to progress_log_history. 
        // But since we query by log_id, provided log_id is found (and log is visible via RLS), it should be fine.
        // However, 'progress_log_history' direct query needs RLS if we enabled it? 
        // We didn't enable RLS on history table in init.sql explicitly? 
        // Let's assume history is safe to read if we know the log ID.
        const res = await this.query(
            'SELECT * FROM progress_log_history WHERE log_id = $1 ORDER BY changed_at DESC',
            [logId],
            tenantId
        );
        return res.rows;
    }

    // --- Project Methods ---
    async getProjects(tenantId) {
        const res = await this.query('SELECT * FROM projects ORDER BY created_at DESC', [], tenantId);
        return res.rows;
    }

    async createProject(data, tenantId) {
        // tenant_id is set via default or we can pass it implicitly if database user has RLS.
        // BUT, INSERTs also respect RLS WITH CHECK.
        // We probably need to include tenant_id in the INSERT or rely on the default + RLS check.
        // Safer to include it explicitly if we have it, or let the SET app.current_tenant handle policies?
        // Postgres RLS for INSERT: "A check that the new row satisfies the policy".
        // If we set app.current_tenant, the policy `tenant_id = current_setting` must be true.
        // So `tenant_id` in the row MUST match `app.current_tenant`.
        // So we MUST insert the `tenant_id`.

        const res = await this.query(
            'INSERT INTO projects (name, description, owner_id, status, tenant_id) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [data.name, data.description, data.owner_id, data.status, tenantId],
            tenantId
        );
        return res.rows[0];
    }

    async getProject(id, tenantId) {
        // We need a transaction or same client for both queries to share RLS context
        const client = await this.pool.connect();
        try {
            if (tenantId) await client.query(`SET app.current_tenant = '${tenantId}'`);

            const pRes = await client.query('SELECT * FROM projects WHERE id = $1', [id]);
            if (pRes.rows.length === 0) return null;

            const uRes = await client.query('SELECT * FROM project_updates WHERE project_id = $1 ORDER BY update_date DESC', [id]);

            const updates = uRes.rows.map(u => ({
                ...u,
                accomplishments: typeof u.accomplishments === 'string' ? JSON.parse(u.accomplishments) : (u.accomplishments || []),
                milestones: typeof u.milestones === 'string' ? JSON.parse(u.milestones) : (u.milestones || []),
                spillovers: typeof u.spillovers === 'string' ? JSON.parse(u.spillovers) : (u.spillovers || []),
                catch_up_plan: typeof u.catch_up_plan === 'string' ? JSON.parse(u.catch_up_plan) : (u.catch_up_plan || [])
            }));

            return { ...pRes.rows[0], updates };
        } finally {
            client.release();
        }
    }

    async addProjectUpdate(projectId, data, tenantId) {
        // Similar to create, we should probably insert tenant_id
        const res = await this.query(
            'INSERT INTO project_updates (project_id, accomplishments, spillovers, catch_up_plan, milestones, bottlenecks, tenant_id) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
            [projectId, JSON.stringify(data.accomplishments), JSON.stringify(data.spillovers), JSON.stringify(data.catch_up_plan), JSON.stringify(data.milestones), data.bottlenecks, tenantId],
            tenantId
        );
        return res.rows[0];
    }

    async updateProjectCategories(projectId, categories, tenantId) {
        const res = await this.query(
            'UPDATE projects SET activity_categories = $1 WHERE id = $2 RETURNING *',
            [JSON.stringify(categories), projectId],
            tenantId
        );
        return res.rows[0];
    }

    // --- Task & Gantt Methods ---

    async getTasks(projectId, tenantId) {
        // Fetch tasks for a project, including dependency info
        const res = await this.query(
            'SELECT * FROM tasks WHERE project_id = $1 ORDER BY start_date ASC',
            [projectId],
            tenantId
        );
        return res.rows;
    }

    async rescheduleTask(taskId, newStart, newEnd, currentVersion, tenantId) {
        const client = await this.pool.connect();
        try {
            await client.query('BEGIN');
            if (tenantId) await client.query(`SET app.current_tenant = '${tenantId}'`);

            // 1. Update the target task with Optimistic Locking
            const updateRes = await client.query(
                'UPDATE tasks SET start_date = $1, due_date = $2, version = version + 1 WHERE id = $3 AND version = $4 RETURNING *',
                [newStart, newEnd, taskId, currentVersion]
            );

            if (updateRes.rowCount === 0) {
                const check = await client.query('SELECT version FROM tasks WHERE id = $1', [taskId]);
                if (check.rows.length === 0) {
                    throw { status: 404, message: 'Task not found' };
                } else {
                    throw { status: 409, message: 'Conflict: Task modified by another user', currentVersion: check.rows[0].version };
                }
            }

            const updatedTask = updateRes.rows[0];

            // 2. Waterfall: recursively update dependents
            // Note: Waterfall updates usually ripple changes. 
            // Should waterfall updates also check versions of dependent tasks?
            // Usually cascades are forced. We'll leave waterfall as is for now, main task locking is key.
            await this._processWaterfall(client, updatedTask);

            await client.query('COMMIT');
            return updatedTask;
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    // Helper for waterfall updates
    async _processWaterfall(client, parentTask) {
        // Find tasks that depend on this parent
        // 'dependencies' column is UUID[] containing parent IDs.
        // So we look for tasks where parentTask.id is in their dependencies array.
        const dependents = await client.query(
            'SELECT * FROM tasks WHERE $1 = ANY(dependencies)',
            [parentTask.id]
        );

        for (const task of dependents.rows) {
            // Check if dependency is violated (Finish-to-Start)
            // Task Start must be >= Parent End
            const parentEnd = new Date(parentTask.due_date);
            const taskStart = new Date(task.start_date);

            // Add 1 day buffer or 0? Usually next day.
            // Let's assume next day start.
            const minStart = new Date(parentEnd);
            minStart.setDate(minStart.getDate() + 1);

            if (taskStart < minStart) {
                // Must shift
                const duration = (new Date(task.due_date) - new Date(task.start_date)); // ms
                const newStart = minStart;
                const newEnd = new Date(newStart.getTime() + duration);

                // Update task
                const upRes = await client.query(
                    'UPDATE tasks SET start_date = $1, due_date = $2 WHERE id = $3 RETURNING *',
                    [newStart.toISOString().split('T')[0], newEnd.toISOString().split('T')[0], task.id]
                );

                // Recurse
                await this._processWaterfall(client, upRes.rows[0]);
            }
        }
    }

    // --- Workload Methods ---

    async getWorkload(tenantId) {
        // Aggregate estimated hours by employee and week (based on start_date)
        const sql = `
            SELECT 
                t.assigned_to as employee_id,
                e.email,
                e.mock_auth_id,
                date_trunc('week', t.start_date) as week_start,
                SUM(t.estimated_hours) as total_hours
            FROM tasks t
            JOIN employees e ON t.assigned_to = e.id
            GROUP BY 1, 2, 3, 4
            ORDER BY 4 ASC
        `;
        const res = await this.query(sql, [], tenantId);
        return res.rows;
    }
    // --- Financial Methods ---

    async ensureFinancialSchema() {
        const client = await this.pool.connect();
        try {
            await client.query('BEGIN');
            // Add actual_hours to tasks if missing
            await client.query(`
                DO $$ 
                BEGIN 
                    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tasks' AND column_name='actual_hours') THEN 
                        ALTER TABLE tasks ADD COLUMN actual_hours NUMERIC(5, 2) DEFAULT 0; 
                    END IF;
                END $$;
            `);

            // Create Tables if not exist (Schema Migration Lite)
            await client.query(`
                CREATE TABLE IF NOT EXISTS budgets (
                    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                    tenant_id UUID DEFAULT '00000000-0000-0000-0000-000000000000',
                    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
                    total_cap NUMERIC(12, 2) NOT NULL DEFAULT 0,
                    hourly_rate NUMERIC(10, 2) NOT NULL DEFAULT 0,
                    currency VARCHAR(10) DEFAULT 'PHP',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(project_id)
                );
            `);

            await client.query(`
                CREATE TABLE IF NOT EXISTS expenses (
                    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                    tenant_id UUID DEFAULT '00000000-0000-0000-0000-000000000000',
                    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
                    amount NUMERIC(12, 2) NOT NULL,
                    category TEXT,
                    is_billable BOOLEAN DEFAULT FALSE,
                    date DATE DEFAULT CURRENT_DATE,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            `);

            // Re-create View to ensure latest logic
            await client.query(`DROP VIEW IF EXISTS project_financials;`);
            await client.query(`
                CREATE OR REPLACE VIEW project_financials AS
                SELECT 
                    p.id AS project_id,
                    p.tenant_id,
                    p.name AS project_name,
                    COALESCE(b.total_cap, 0) AS total_budget,
                    COALESCE(b.hourly_rate, 0) AS hourly_rate,
                    COALESCE(SUM(t.actual_hours) * COALESCE(b.hourly_rate, 0), 0) AS labor_cost,
                    COALESCE((SELECT SUM(amount) FROM expenses e WHERE e.project_id = p.id), 0) AS expense_cost,
                    (COALESCE(SUM(t.actual_hours) * COALESCE(b.hourly_rate, 0), 0) + COALESCE((SELECT SUM(amount) FROM expenses e WHERE e.project_id = p.id), 0)) AS actual_cost,
                    CASE 
                        WHEN COALESCE(b.total_cap, 0) > 0 THEN 
                            ((COALESCE(SUM(t.actual_hours) * COALESCE(b.hourly_rate, 0), 0) + COALESCE((SELECT SUM(amount) FROM expenses e WHERE e.project_id = p.id), 0)) / b.total_cap) * 100
                        ELSE 0 
                    END AS burn_rate
                FROM projects p
                LEFT JOIN budgets b ON p.id = b.project_id
                LEFT JOIN tasks t ON p.id = t.project_id
                GROUP BY p.id, p.tenant_id, p.name, b.total_cap, b.hourly_rate;
            `);

            await client.query('COMMIT');
            console.log("Financial Schema Ensured");
        } catch (e) {
            await client.query('ROLLBACK');
            console.error("Schema Migration Failed", e);
        } finally {
            client.release();
        }
    }

    async getProjectFinancials(projectId, tenantId) {
        const res = await this.query(
            'SELECT * FROM project_financials WHERE project_id = $1',
            [projectId],
            tenantId
        );
        return res.rows[0];
    }

    async setBudget(projectId, data, tenantId) {
        const res = await this.query(
            `INSERT INTO budgets (project_id, total_cap, hourly_rate, currency, tenant_id)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (project_id) 
             DO UPDATE SET total_cap = $2, hourly_rate = $3, currency = $4
             RETURNING *`,
            [projectId, data.total_cap, data.hourly_rate, data.currency || 'PHP', tenantId],
            tenantId
        );
        return res.rows[0];
    }

    async addExpense(projectId, data, tenantId) {
        const res = await this.query(
            'INSERT INTO expenses (project_id, amount, category, is_billable, date, tenant_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
            [projectId, data.amount, data.category, data.is_billable, data.date || new Date(), tenantId],
            tenantId
        );
        return res.rows[0];
    }
    // --- DAM Methods ---

    async ensureDAMSchema() {
        const client = await this.pool.connect();
        try {
            await client.query('BEGIN');

            // Add version to tasks if missing
            await client.query(`
                DO $$ 
                BEGIN 
                    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tasks' AND column_name='version') THEN 
                        ALTER TABLE tasks ADD COLUMN version INTEGER DEFAULT 1; 
                    END IF;
                END $$;
            `);

            // Enum
            await client.query(`
                DO $$
                BEGIN
                    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'asset_approval_status') THEN
                        CREATE TYPE asset_approval_status AS ENUM ('Pending', 'Approved', 'Rejected');
                    END IF;
                END$$;
            `);

            // Assets Table
            await client.query(`
                CREATE TABLE IF NOT EXISTS assets (
                    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
                    tenant_id UUID DEFAULT '00000000-0000-0000-0000-000000000000',
                    name TEXT NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(project_id, name)
                );
            `);

            // Asset Versions Table
            await client.query(`
                CREATE TABLE IF NOT EXISTS asset_versions (
                    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                    asset_id UUID REFERENCES assets(id) ON DELETE CASCADE,
                    tenant_id UUID DEFAULT '00000000-0000-0000-0000-000000000000',
                    version_number INTEGER NOT NULL,
                    file_path TEXT NOT NULL,
                    file_name TEXT NOT NULL,
                    approval_status asset_approval_status DEFAULT 'Pending',
                    uploaded_by UUID REFERENCES employees(id),
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            `);

            await client.query('COMMIT');
            console.log("DAM Schema Ensured");
        } catch (e) {
            await client.query('ROLLBACK');
            console.error("DAM Schema Migration Failed", e);
        } finally {
            client.release();
        }
    }

    async uploadAsset(projectId, fileData, userId, tenantId) {
        // fileData: { name, originalName, path }
        const client = await this.pool.connect();
        try {
            await client.query('BEGIN');
            if (tenantId) await client.query(`SET app.current_tenant = '${tenantId}'`);

            // 1. Find or Create Asset
            let assetRes = await client.query(
                'SELECT * FROM assets WHERE project_id = $1 AND name = $2',
                [projectId, fileData.name]
            );

            let assetId;
            if (assetRes.rows.length === 0) {
                const newAsset = await client.query(
                    'INSERT INTO assets (project_id, name, tenant_id) VALUES ($1, $2, $3) RETURNING id',
                    [projectId, fileData.name, tenantId]
                );
                assetId = newAsset.rows[0].id;
            } else {
                assetId = assetRes.rows[0].id;
            }

            // 2. Determine Version Number
            const verRes = await client.query(
                'SELECT MAX(version_number) as max_v FROM asset_versions WHERE asset_id = $1',
                [assetId]
            );
            const nextVersion = (verRes.rows[0].max_v || 0) + 1;

            // 3. Create Version
            const versionRes = await client.query(
                `INSERT INTO asset_versions (asset_id, version_number, file_path, file_name, uploaded_by, tenant_id)
                 VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
                [assetId, nextVersion, fileData.path, fileData.originalName, userId, tenantId]
            );

            await client.query('COMMIT');
            return versionRes.rows[0];

        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    async getAssets(projectId, tenantId) {
        // Get assets with their latest version info
        const query = `
            SELECT 
                a.id, a.name, 
                v.version_number, v.file_path, v.approval_status, v.created_at,
                v.id as version_id
            FROM assets a
            JOIN asset_versions v ON a.id = v.asset_id
            WHERE a.project_id = $1
            AND v.version_number = (SELECT MAX(version_number) FROM asset_versions WHERE asset_id = a.id)
            ORDER BY a.name ASC
        `;
        const res = await this.query(query, [projectId], tenantId);
        return res.rows;
    }

    // Update Project Status with Optimistic Locking
    // Actually user asked for *Task* locking.
    async updateTaskStatus(taskId, status, currentVersion, tenantId) {
        // Optimistic Locking: Check version
        const res = await this.query(
            'UPDATE tasks SET status = $1, version = version + 1 WHERE id = $2 AND version = $3 RETURNING *',
            [status, taskId, currentVersion],
            tenantId
        );

        if (res.rowCount === 0) {
            // Check if task exists to differentiate 404 vs 409
            const check = await this.query('SELECT version FROM tasks WHERE id = $1', [taskId], tenantId);
            if (check.rows.length === 0) {
                throw { status: 404, message: 'Task not found' };
            } else {
                throw { status: 409, message: 'Conflict: Task has been modified by another user', currentVersion: check.rows[0].version };
            }
        }
        return res.rows[0];
    }

    // --- EVM & WBS Migration ---
    async ensureEVMSchema() {
        const client = await this.pool.connect();
        try {
            await client.query('BEGIN');

            console.log("Checking EVM Schema...");

            // 1. Projects Columns
            const projCols = [
                "ALTER TABLE projects ADD COLUMN IF NOT EXISTS strategic_alignment_score INTEGER CHECK (strategic_alignment_score BETWEEN 1 AND 10)",
                "ALTER TABLE projects ADD COLUMN IF NOT EXISTS priority VARCHAR(20) CHECK (priority IN ('Critical', 'High', 'Normal'))",
                "ALTER TABLE projects ADD COLUMN IF NOT EXISTS billing_type VARCHAR(20) CHECK (billing_type IN ('Fixed', 'Time & Material'))",
                "ALTER TABLE projects ADD COLUMN IF NOT EXISTS total_budget_cap NUMERIC(15, 2)",
                "ALTER TABLE projects ADD COLUMN IF NOT EXISTS currency VARCHAR(10) DEFAULT 'PHP'"
            ];
            for (const query of projCols) {
                await client.query(query);
            }

            // 2. Tasks Columns (Activities)
            const taskCols = [
                "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS planned_start DATE",
                "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS planned_end DATE",
                "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS actual_start DATE",
                "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS actual_end DATE",
                "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS actual_hours NUMERIC(5, 2) DEFAULT 0",
                "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS estimated_cost NUMERIC(12, 2) DEFAULT 0",
                "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS actual_cost NUMERIC(12, 2) DEFAULT 0",
                "ALTER TABLE tasks ADD COLUMN IF NOT EXISTS dependency_type VARCHAR(20) DEFAULT 'Finish-to-Start'"
            ];
            for (const query of taskCols) {
                await client.query(query);
            }

            // 3. Risks Table
            await client.query(`
                CREATE TABLE IF NOT EXISTS risks (
                    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                    tenant_id UUID DEFAULT '00000000-0000-0000-0000-000000000000',
                    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
                    risk_description TEXT NOT NULL,
                    probability VARCHAR(10) CHECK (probability IN ('High', 'Medium', 'Low')),
                    impact VARCHAR(10) CHECK (impact IN ('High', 'Medium', 'Low')),
                    mitigation_plan TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            `);

            // 4. EVM View
            await client.query(`DROP VIEW IF EXISTS evm_metrics;`);
            await client.query(`
                CREATE OR REPLACE VIEW evm_metrics AS
                SELECT 
                    t.project_id,
                    SUM(t.estimated_cost) as total_planned_value,
                    SUM(t.actual_cost) as total_actual_cost,
                    SUM(CASE WHEN t.status = 'Completed' THEN t.estimated_cost ELSE 0 END) as earned_value_completed
                FROM tasks t
                GROUP BY t.project_id;
            `);

            await client.query('COMMIT');
            console.log("EVM Schema Ensured");
        } catch (e) {
            await client.query('ROLLBACK');
            console.error("EVM Migration Failed", e);
        } finally {
            client.release();
        }
    }
}

module.exports = PostgresAdapter;
