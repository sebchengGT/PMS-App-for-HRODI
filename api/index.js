const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const JsonAdapter = require('./storage/json-adapter');
const PostgresAdapter = require('./storage/postgres-adapter');

const app = express();
const port = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'mock-secret-key';

// Init Storage
let storage;
if (process.env.POSTGRES_URL) {
    console.log('Using PostgreSQL Storage');
    storage = new PostgresAdapter(process.env.POSTGRES_URL);
} else {
    console.log('Using Local JSON Storage');
    storage = new JsonAdapter();
}

app.use(cors());
app.use(express.json());

// Auth Middleware
const mockAuth = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: 'No token provided' });
    const token = authHeader.split(' ')[1];
    try {
        req.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch {
        res.status(403).json({ error: 'Invalid token' });
    }
};

// Endpoints
app.get('/', (req, res) => res.send('Ops Tracker API'));

app.post('/api/login', async (req, res) => {
    const user = await storage.findUserByEmail(req.body.email);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const token = jwt.sign({ id: user.id, email: user.email, office: user.office }, JWT_SECRET, { expiresIn: '1h' });
    res.json({ token, user });
});

app.get('/api/stats', async (req, res) => {
    try {
        const stats = await storage.getStats();
        res.json(stats);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/logs', mockAuth, async (req, res) => {
    try {
        const logs = await storage.getLogs(req.user.id);
        res.json(logs);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.put('/api/logs/:id', mockAuth, async (req, res) => {
    try {
        const updated = await storage.updateLog(req.params.id, req.body, req.body.current_version);
        res.json(updated);
    } catch (e) {
        if (e.status) return res.status(e.status).json({ error: e.message, currentVersion: e.currentVersion });
        console.error(e);
        res.status(500).json({ error: 'Server Error' });
    }
});

app.get('/api/logs/:id/history', mockAuth, async (req, res) => {
    try {
        const history = await storage.getHistory(req.params.id);
        res.json(history);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/ai-summary', mockAuth, (req, res) => {
    res.json({ summary: "Based on the inputs, the team faces bottlenecks in procurement processing but achieved milestones in Q1 planning. I recommend following up with the Finance director to expedite approvals." });
});

app.put('/api/employees/profile', mockAuth, async (req, res) => {
    try {
        const user = await storage.updateUserProfile(req.user.id, req.body.office, req.body.position);
        res.json(user);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// --- Project Endpoints ---

app.get('/api/projects', async (req, res) => {
    try {
        const projects = await storage.getProjects();
        res.json(projects);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/projects', mockAuth, async (req, res) => {
    try {
        const project = await storage.createProject({ ...req.body, owner_id: req.user.id });
        res.json(project);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/projects/:id', async (req, res) => {
    try {
        const project = await storage.getProject(req.params.id);
        if (!project) return res.status(404).json({ error: 'Project not found' });
        res.json(project);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/projects/:id/updates', mockAuth, async (req, res) => {
    try {
        const update = await storage.addProjectUpdate(req.params.id, req.body);
        res.json(update);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

if (require.main === module) {
    app.listen(port, () => console.log(`Server running on http://localhost:${port}`));
}

app.put('/api/projects/:id/categories', async (req, res) => {
    try {
        const project = await storage.updateProjectCategories(req.params.id, req.body.categories);
        res.json(project);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

module.exports = app;
