const http = require('http');
const app = require('./app');
require('./database');

const PORT = 3000;

const server = http.createServer(app);

server.listen(PORT, () => {
  console.log(`API server listening on port ${PORT}`);
});
