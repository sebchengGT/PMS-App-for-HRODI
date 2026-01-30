const { Pool } = require('pg');

class PostgresAdapter {
    constructor(connectionString) {
        this.pool = new Pool({
            connectionString,
            ssl: { rejectUnauthorized: false }
        });
    }

    async findUserByEmail(email) {
        const res = await this.pool.query('SELECT * FROM employees WHERE email = $1', [email]);
        return res.rows[0];
    }

    async updateUserProfile(userId, office, position) {
        const res = await this.pool.query(
            'UPDATE employees SET office = $1, position = $2 WHERE id = $3 RETURNING *',
            [office, position, userId]
        );
        return res.rows[0];
    }

    async getStats() {
        const [total, plantilla, nonPlantilla] = await Promise.all([
            this.pool.query('SELECT COUNT(*) FROM employees'),
            this.pool.query("SELECT COUNT(*) FROM employees WHERE employment_status = 'Plantilla'"),
            this.pool.query("SELECT COUNT(*) FROM employees WHERE employment_status = 'Non-Plantilla'")
        ]);
        return {
            totalEmployees: parseInt(total.rows[0].count),
            plantilla: parseInt(plantilla.rows[0].count),
            nonPlantilla: parseInt(nonPlantilla.rows[0].count)
        };
    }

    async getLogs(userId) {
        const res = await this.pool.query(
            'SELECT * FROM progress_logs WHERE employee_id = $1 ORDER BY week_start_date DESC',
            [userId]
        );
        return res.rows;
    }

    async updateLog(id, data, currentVersion) {
        const client = await this.pool.connect();
        try {
            await client.query('BEGIN');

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

    async getHistory(logId) {
        const res = await this.pool.query(
            'SELECT * FROM progress_log_history WHERE log_id = $1 ORDER BY changed_at DESC',
            [logId]
        );
        return res.rows;
    }
    // --- Project Methods ---
    async getProjects() {
        const res = await this.pool.query('SELECT * FROM projects ORDER BY created_at DESC');
        return res.rows;
    }

    async createProject(data) {
        const res = await this.pool.query(
            'INSERT INTO projects (name, description, owner_id, status) VALUES ($1, $2, $3, $4) RETURNING *',
            [data.name, data.description, data.owner_id, data.status]
        );
        return res.rows[0];
    }

    async getProject(id) {
        const pRes = await this.pool.query('SELECT * FROM projects WHERE id = $1', [id]);
        if (pRes.rows.length === 0) return null;

        const uRes = await this.pool.query('SELECT * FROM project_updates WHERE project_id = $1 ORDER BY update_date DESC', [id]);

        const updates = uRes.rows.map(u => ({
            ...u,
            accomplishments: typeof u.accomplishments === 'string' ? JSON.parse(u.accomplishments) : (u.accomplishments || []),
            milestones: typeof u.milestones === 'string' ? JSON.parse(u.milestones) : (u.milestones || []),
            spillovers: typeof u.spillovers === 'string' ? JSON.parse(u.spillovers) : (u.spillovers || []),
            catch_up_plan: typeof u.catch_up_plan === 'string' ? JSON.parse(u.catch_up_plan) : (u.catch_up_plan || [])
        }));

        return { ...pRes.rows[0], updates };
    }

    async addProjectUpdate(projectId, data) {
        const res = await this.pool.query(
            'INSERT INTO project_updates (project_id, accomplishments, spillovers, catch_up_plan, milestones, bottlenecks) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
            [projectId, JSON.stringify(data.accomplishments), JSON.stringify(data.spillovers), JSON.stringify(data.catch_up_plan), JSON.stringify(data.milestones), data.bottlenecks]
        );
        return res.rows[0];
    }

    async updateProjectCategories(projectId, categories) {
        const res = await this.pool.query(
            'UPDATE projects SET activity_categories = $1 WHERE id = $2 RETURNING *',
            [JSON.stringify(categories), projectId]
        );
        return res.rows[0];
    }
}

module.exports = PostgresAdapter;
