import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import sql from 'mssql';
import path from 'path';
import fs from 'fs';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(cors());
app.use(express.json());

// ===== FILE STORAGE PATHS (From VB: ~/WashImg/ and ~/CareIns/) =====
export const WASH_IMG_DIR = path.resolve(process.env.WASH_IMG_DIR || path.join(__dirname, 'WashImg'));
export const CARE_INS_DIR = path.resolve(process.env.CARE_INS_DIR || path.join(__dirname, 'CareIns'));

if (!fs.existsSync(WASH_IMG_DIR)) {
  fs.mkdirSync(WASH_IMG_DIR, { recursive: true });
}
if (!fs.existsSync(CARE_INS_DIR)) {
  fs.mkdirSync(CARE_INS_DIR, { recursive: true });
}

app.use('/WashImg', express.static(WASH_IMG_DIR));
app.use('/CareIns', express.static(CARE_INS_DIR));

// ===== SQL SERVER CONNECTION (From VB: GvsModule.OpenConnection / conGVS) =====
const dbConfig: sql.config = {
  server: process.env.DB_SERVER || 'localhost',
  port: Number(process.env.DB_PORT || 1433),
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_DATABASE || '',
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE !== 'false',
  },
};

let poolPromise: Promise<sql.ConnectionPool> | null = null;

export function getPool(): Promise<sql.ConnectionPool> {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(dbConfig)
      .connect()
      .then((pool: sql.ConnectionPool) => {
        console.log('Connected to SQL Server');
        return pool;
      })
      .catch((err: unknown) => {
        poolPromise = null;
        throw err;
      });
  }
  return poolPromise;
}

// Health check endpoint
app.get('/api/health', async (_req, res) => {
  try {
    const pool = await getPool();
    await pool.request().query('SELECT 1 AS ok');
    res.json({ ok: true, db: 'connected' });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ===== API ROUTES FOR THE 4 SCREENS =====
import mainRoutes from './mainRoutes';
import entryRoutes from './entryRoutes';
import reportRoutes from './reportRoutes';
import dashboardRoutes from './dashboardRoutes';
import stockRoutes from './stockRoutes';
import authRoutes from './authRoutes';

app.use('/api/main', mainRoutes);
app.use('/api/entry', entryRoutes);
app.use('/api/report', reportRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/auth', authRoutes);

// Serve built React frontend (frontend/dist) + SPA fallback
const distCandidates = [
  path.resolve(__dirname, '../frontend/dist'),
  path.resolve(__dirname, '../../frontend/dist'),
];
const frontendDist = distCandidates.find((p) => fs.existsSync(p));
if (frontendDist) {
  app.use(express.static(frontendDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Wash Test backend listening on http://localhost:${PORT}`);
});
