/**
 * Tenant Context Middleware
 * 
 * This middleware extracts the tenant_id from the authenticated user (JWT)
 * or a header (x-tenant-id) and attaches it to the request object.
 * 
 * Usage:
 * app.use(tenantMiddleware);
 * 
 * Then in your controllers:
 * const tenantId = req.tenantId;
 * await storage.getProjects(tenantId);
 */

const tenantMiddleware = (req, res, next) => {
    // 1. Try to get from authenticated user (JWT)
    if (req.user && req.user.tenantId) {
        req.tenantId = req.user.tenantId;
        return next();
    }

    // 2. Try to get from Headers (e.g. for public API with API Key or similar)
    const headerTenantId = req.headers['x-tenant-id'];
    if (headerTenantId) {
        req.tenantId = headerTenantId;
        return next();
    }

    // 3. Optional: Set a default tenant for guest access (if applicable)
    // req.tenantId = '00000000-0000-0000-0000-000000000000'; 

    next();
};

/**
 * Database Usage Snippet (Postgres Client)
 * 
 * How to set the session variable before executing queries.
 */
const executeWithTenant = async (pool, tenantId, queryText, params) => {
    const client = await pool.connect();
    try {
        if (tenantId) {
            await client.query(`SET app.current_tenant = '${tenantId}'`);
        }
        const res = await client.query(queryText, params);
        return res;
    } finally {
        client.release();
    }
};

module.exports = { tenantMiddleware, executeWithTenant };
