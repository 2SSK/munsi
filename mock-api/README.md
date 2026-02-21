# Mock API Server

Temporary JSON backend for development/testing. Built with `json-server` and the existing mock data in this repo.

## Structure

```
mock-api/
├── db.json        # Seed data (accounts, transactions, people, etc.)
├── routes.json    # URL rewriter mapping /api/* routes to json-server collections
├── server.js      # Custom server entry (CORS, login endpoint, rewrites)
└── README.md
```

## Usage

```bash
npm run mock-api
```

By default the server runs at <http://localhost:4000> with these main endpoints:

- `GET /api/accounts`
- `GET /api/transactions`
- `GET /api/categories`
- `GET /api/people`
- `GET /api/person-transactions`
- `GET /api/income-sources`
- `GET /api/source-transactions`
- `POST /api/auth/login` (demo credentials)

You can POST/PUT/PATCH/DELETE against the same resources for local testing. Data resets on every restart.

### Demo login

```json
{
  "email": "demo@munsi.app",
  "password": "demo123"
}
```

The login route returns a mock token and associated user from `db.json`.

## Customization

- Update `db.json` to tweak seed data
- Extend `server.js` for more custom middleware/handlers
- Use `MOCK_API_PORT` env var to change the port

## Regenerating data

If you need to regenerate `db.json` from TypeScript sources, add scripts under `mock-api/scripts/` and reference them here. For now, `db.json` mirrors the existing mock data manually.
