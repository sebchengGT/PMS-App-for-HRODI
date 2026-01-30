const fs = require('fs').promises;
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DB_FILE = path.join(__dirname, '../../db.json');

const SEED_DATA = {
    employees: [
        { id: uuidv4(), mock_auth_id: 'user1', email: 'alice@deped.gov.ph', office: 'Finance', position: 'Financial Analyst', employment_status: 'Plantilla' },
        { id: uuidv4(), mock_auth_id: 'user2', email: 'bob@deped.gov.ph', office: 'IT', position: 'System Administrator', employment_status: 'Plantilla' },
        { id: uuidv4(), mock_auth_id: 'user3', email: 'charlie@deped.gov.ph', office: 'HR', position: 'HR Officer', employment_status: 'Non-Plantilla' },
        { id: uuidv4(), mock_auth_id: 'user4', email: 'diana@deped.gov.ph', office: 'Procurement', position: 'Procurement Specialist', employment_status: 'Plantilla' },
        { id: uuidv4(), mock_auth_id: 'user5', email: 'evan@deped.gov.ph', office: 'Finance', position: 'Accountant', employment_status: 'Non-Plantilla' },
    ],
    progress_logs: [],
    progress_log_history: []
};

const seedLogs = (userId) => {
    const logs = [];
    const dates = ['2025-01-01', '2025-01-08', '2025-01-15', '2025-01-22', '2025-01-29'];
    dates.forEach((date, index) => {
        logs.push({
            id: uuidv4(),
            employee_id: userId,
            week_start_date: date,
            accomplishments: `Seed data accomplishment ${index + 1}`,
            milestones: [],
            bottlenecks: index % 2 === 0 ? 'Waiting for approval' : '',
            spillovers: '',
            catch_up_plan: '',
            version: 1
        });
    });
    return logs;
};

class JsonAdapter {
    constructor() {
        this.initPromise = this.init();
    }

    async init() {
        try {
            await fs.access(DB_FILE);
        } catch {
            const initialData = { ...SEED_DATA };
            const alice = initialData.employees.find(e => e.email === 'alice@deped.gov.ph');
            if (alice) initialData.progress_logs = seedLogs(alice.id);
            await this.writeDB(initialData);
        }
    }

    async readDB() {
        await this.initPromise;
        const data = await fs.readFile(DB_FILE, 'utf8');
        return JSON.parse(data);
    }

    async writeDB(data) {
        await fs.writeFile(DB_FILE, JSON.stringify(data, null, 2));
    }

    async findUserByEmail(email) {
        const db = await this.readDB();
        return db.employees.find(e => e.email === email);
    }

    async updateUserProfile(userId, office, position) {
        const db = await this.readDB();
        const user = db.employees.find(e => e.id === userId);
        if (user) {
            user.office = office;
            user.position = position;
            await this.writeDB(db);
        }
        return user;
    }

    async getStats() {
        const db = await this.readDB();
        return {
            totalEmployees: db.employees.length,
            plantilla: db.employees.filter(e => e.employment_status === 'Plantilla').length,
            nonPlantilla: db.employees.filter(e => e.employment_status === 'Non-Plantilla').length
        };
    }

    async getLogs(userId) {
        const db = await this.readDB();
        return db.progress_logs
            .filter(log => log.employee_id === userId)
            .sort((a, b) => new Date(b.week_start_date) - new Date(a.week_start_date));
    }

    async updateLog(id, data, currentVersion) {
        const db = await this.readDB();
        const index = db.progress_logs.findIndex(l => l.id === id);
        if (index === -1) throw { status: 404, message: 'Log not found' };

        const existing = db.progress_logs[index];
        if (existing.version !== currentVersion) {
            throw { status: 409, message: 'Conflict', currentVersion: existing.version };
        }

        // History
        db.progress_log_history.unshift({
            id: uuidv4(),
            log_id: existing.id,
            previous_content: { ...existing },
            changed_at: new Date().toISOString()
        });

        // Update
        const updated = {
            ...existing,
            ...data,
            milestones: typeof data.milestones === 'string' ? JSON.parse(data.milestones) : data.milestones,
            version: existing.version + 1
        };
        db.progress_logs[index] = updated;
        await this.writeDB(db);
        return updated;
    }

    async getHistory(logId) {
        const db = await this.readDB();
        return db.progress_log_history
            .filter(h => h.log_id === logId)
            .sort((a, b) => new Date(b.changed_at) - new Date(a.changed_at));
    }

    // --- Project Methods ---

    async getProjects() {
        const db = await this.readDB();
        // Initialize if not present
        if (!db.projects) db.projects = [];
        return db.projects;
    }

    async createProject(data) {
        const db = await this.readDB();
        if (!db.projects) db.projects = [];

        const newProject = {
            id: uuidv4(),
            ...data,
            created_at: new Date().toISOString(),
            status: data.status || 'Not Started'
        };
        db.projects.push(newProject);
        await this.writeDB(db);
        return newProject;
    }

    async getProject(id) {
        const db = await this.readDB();
        const project = (db.projects || []).find(p => p.id === id);
        if (!project) return null;

        const updates = (db.project_updates || [])
            .filter(u => u.project_id === id)
            .sort((a, b) => new Date(b.update_date) - new Date(a.update_date));

        return { ...project, updates };
    }

    async addProjectUpdate(projectId, data) {
        const db = await this.readDB();
        if (!db.project_updates) db.project_updates = [];

        const newUpdate = {
            id: uuidv4(),
            project_id: projectId,
            ...data,
            update_date: new Date().toISOString()
        };
        db.project_updates.push(newUpdate);
        await this.writeDB(db);
        return newUpdate;
    }
    async updateProjectCategories(projectId, categories) {
        const db = await this.readDB();
        const project = db.projects.find(p => p.id === projectId);
        if (project) {
            project.activity_categories = categories;
            await this.writeDB(db);
        }
        return project;
    }
}

module.exports = JsonAdapter;
