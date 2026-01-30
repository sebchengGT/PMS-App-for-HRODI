const app = require('../api/index.js');
const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
  console.log('--- NOTE: You are running the server via server/index.js which now redirects to api/index.js ---');
});
