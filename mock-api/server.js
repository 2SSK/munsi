const jsonServer = require('json-server');
const path = require('path');

const server = jsonServer.create();
const router = jsonServer.router(path.join(__dirname, 'db.json'));
const middlewares = jsonServer.defaults();
const rewriter = jsonServer.rewriter(require(path.join(__dirname, 'routes.json')));

const PORT = process.env.MOCK_API_PORT || 4000;

server.use(middlewares);
server.use(jsonServer.bodyParser);

server.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  next();
});

server.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const demoCreds = router.db.get('demoCredentials').value();

  if (email === demoCreds.email && password === demoCreds.password) {
    return res.json({
      token: 'mock-token-123',
      user: router.db.get('users').find({ email }).value(),
    });
  }

  return res.status(401).json({ message: 'Invalid credentials' });
});

server.use(rewriter);
server.use(router);

server.listen(PORT, () => {
  console.log(`[mock-api] JSON Server is running at http://localhost:${PORT}`);
});
