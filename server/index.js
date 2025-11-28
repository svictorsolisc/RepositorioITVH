// server/index.js
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs'); // Nueva dependencia
const jwt = require('jsonwebtoken'); // Nueva dependencia

const Document = require('./Document');
const User = require('./User'); // Importamos el modelo User

const app = express();

// CORS: permite tu frontend
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

// Variables de entorno
const { MONGODB_URI, PORT = 4000, JWT_SECRET } = process.env;

if (!MONGODB_URI) {
  console.error('Falta MONGODB_URI en server/.env');
  process.exit(1);
}
if (!JWT_SECRET) {
  console.warn('Advertencia: Falta JWT_SECRET en .env, usando string inseguro para dev');
}
const SECRET = JWT_SECRET || 'secreto_temporal_dev';

mongoose
  .connect(MONGODB_URI)
  .then(() => console.log(' Conectado a MongoDB Atlas'))
  .catch((err) => {
    console.error(' Error conectando a MongoDB', err);
    process.exit(1);
  });

// --- MIDDLEWARES DE AUTENTICACIÓN ---

// Verifica que el usuario tenga un Token válido
const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  // Formato esperado: "Bearer <token>"
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Acceso denegado. Token no proporcionado.' });

  try {
    const verified = jwt.verify(token, SECRET);
    req.user = verified; // { id, role, ... }
    next();
  } catch (err) {
    res.status(403).json({ error: 'Token inválido o expirado' });
  }
};

// Verifica que el usuario sea Admin
const verifyAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ error: 'Acceso denegado. Se requieren permisos de administrador.' });
  }
};

// --- RUTAS DE AUTENTICACIÓN ---

/**
 * POST /api/auth/register
 * (Opcional, para que puedas crear tus usuarios iniciales)
 */
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, role } = req.body;
    // Encriptar contraseña
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(password, salt);

    const newUser = await User.create({
      email,
      passwordHash: hash,
      role: role || 'user' // Por defecto user si no se especifica
    });

    res.status(201).json({ 
      message: 'Usuario creado', 
      user: { id: newUser._id, email: newUser.email, role: newUser.role } 
    });
  } catch (err) {
    console.error('Error Register', err);
    res.status(500).json({ error: 'Error al registrar usuario (quizá el email ya existe)' });
  }
});

/**
 * POST /api/auth/login
 * Devuelve JWT
 */
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // Buscar usuario
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ error: 'Usuario no encontrado' });

    // Verificar password
    const validPass = await bcrypt.compare(password, user.passwordHash);
    if (!validPass) return res.status(400).json({ error: 'Contraseña incorrecta' });

    // Crear Token
    const token = jwt.sign(
      { id: user._id, role: user.role, email: user.email },
      SECRET,
      { expiresIn: '8h' }
    );

    res.json({ 
      token, 
      user: { id: user._id, email: user.email, role: user.role } 
    });
  } catch (err) {
    console.error('Error Login', err);
    res.status(500).json({ error: 'Error en el servidor' });
  }
});

// --- RUTAS DE DOCUMENTOS ---

/**
 * GET /api/documents
 * Modificado: Por defecto muestra solo 'aprobado'. 
 * Si eres admin, puedes ver todo o filtrar por status.
 */
app.get('/api/documents', async (req, res) => {
  try {
    const { q, tipo, status } = req.query;
    const filter = {};

    // Filtro de texto
    if (q) {
      const regex = new RegExp(q, 'i');
      filter.$or = [
        { titulo: regex },
        { resumen: regex },
        { carrera: regex },
        { autores: { $elemMatch: regex } },
        { palabrasClave: { $elemMatch: regex } }
      ];
    }

    // Filtro de tipo
    if (tipo && tipo !== 'Todos') {
      filter.tipo = tipo;
    }

    // Filtro de status:
    // Si envían status en query, lo usamos (útil para dashboard admin)
    // Si no, por defecto solo mostramos 'aprobado' para el público general.
    if (status) {
       filter.status = status;
    } else {
       // Comportamiento por defecto: solo aprobados
       filter.status = 'aprobado';
    }

    const docs = await Document.find(filter)
      .populate('createdBy', 'email') // Opcional: ver quién lo creó
      .sort({ createdAt: -1 })
      .lean();

    res.json(docs);
  } catch (err) {
    console.error('Error GET /api/documents', err);
    res.status(500).json({ error: 'Error al obtener documentos' });
  }
});

/**
 * POST /api/documents
 * Modificado: Requiere token (verifyToken).
 * Guarda status="pendiente" y createdBy=req.user.id
 */
app.post('/api/documents', verifyToken, async (req, res) => {
  try {
    const body = req.body;

    if (!body.titulo || !body.resumen || !body.autores?.length) {
      return res
        .status(400)
        .json({ error: 'titulo, resumen y autores son obligatorios' });
    }

    // Forzamos valores del sistema
    const newDocData = {
      ...body,
      status: 'pendiente', // Siempre nace pendiente
      createdBy: req.user.id // ID del usuario del token
    };

    const doc = await Document.create(newDocData);
    res.status(201).json(doc);
  } catch (err) {
    console.error('Error POST /api/documents', err);
    res.status(500).json({ error: 'Error al crear documento' });
  }
});

/**
 * PUT /api/documents/:id/status
 * Ruta SOLO PARA ADMIN. Cambia estado a aprobado/rechazado.
 */
app.put('/api/documents/:id/status', [verifyToken, verifyAdmin], async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'aprobado' o 'rechazado'

    if (!['aprobado', 'rechazado', 'pendiente'].includes(status)) {
      return res.status(400).json({ error: 'Estado inválido' });
    }

    const doc = await Document.findByIdAndUpdate(
      id, 
      { status }, 
      { new: true }
    );

    if (!doc) return res.status(404).json({ error: 'Documento no encontrado' });

    res.json(doc);
  } catch (err) {
    console.error('Error PUT status', err);
    res.status(500).json({ error: 'Error al actualizar estado' });
  }
});

/**
 * DELETE /api/documents/:id
 * Modificado: Requiere Token y ser Admin.
 */
app.delete('/api/documents/:id', [verifyToken, verifyAdmin], async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Document.findByIdAndDelete(id);
    
    if (!deleted) return res.status(404).json({ error: 'Documento no encontrado' });
    
    res.json({ ok: true, message: 'Documento eliminado' });
  } catch (err) {
    console.error('Error DELETE /api/documents/:id', err);
    res.status(500).json({ error: 'Error al eliminar documento' });
  }
});

app.listen(PORT, () => {
  console.log(` Backend escuchando en http://localhost:${PORT}`);
});