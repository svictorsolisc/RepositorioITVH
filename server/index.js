// server/index.js
// Cargar .env situado en la misma carpeta `server/` independientemente del cwd
require('dotenv').config({ path: __dirname + '/.env' });
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs'); // Nueva dependencia
const jwt = require('jsonwebtoken'); // Nueva dependencia

const Document = require('./Document');
const User = require('./User'); // Importamos el modelo User

const app = express();

const multer = require('multer');

// Configuración para guardar archivos en memoria RAM temporalmente
const storage = multer.memoryStorage();
// Ajustamos límite para que coincida con la interfaz (20MB) y aceptamos múltiples campos
const upload = multer({ 
  storage: storage,
  limits: { fileSize: 20 * 1024 * 1024 } // Límite de 20MB por archivo
});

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

/**  +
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

    // --- CAMBIO CLAVE AQUÍ ---
    // .select('-pdfData') es OBLIGATORIO para que la app no se congele descargando megas de PDFs
    const docs = await Document.find(filter)
      .select('-pdfData -pdfFiles.data') 
      .populate('createdBy', 'email') // Opcional: ver quién lo creó
      .sort({ createdAt: -1 })
      .lean();

    const docsWithUrl = docs.map(doc => {
      const base = `${req.protocol}://${req.get('host')}`;
      const archivoUrl = `${base}/api/documents/${doc._id}/pdf`; // primera
      let archivoUrls = [archivoUrl];
      if (doc.pdfFiles && doc.pdfFiles.length) {
        archivoUrls = doc.pdfFiles.map((_, idx) => `${base}/api/documents/${doc._id}/pdf/${idx}`);
      }
      return { ...doc, archivoUrl, archivoUrls };
    });

    res.json(docsWithUrl);
  } catch (err) {
    console.error('Error GET /api/documents', err);
    res.status(500).json({ error: 'Error al obtener documentos' });
  }
});

app.get('/api/documents/:id/pdf', async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc || !doc.pdfData) {
      return res.status(404).send('Archivo no encontrado');
    }
    
    res.set('Content-Type', doc.pdfContentType || 'application/pdf');
    res.send(doc.pdfData);
  } catch (err) {
    console.error('Error sirviendo PDF', err);
    res.status(500).send('Error del servidor');
  }
});

// Ruta para servir PDFs por índice cuando existen múltiples
app.get('/api/documents/:id/pdf/:index', async (req, res) => {
  try {
    const { id, index } = req.params;
    const doc = await Document.findById(id);
    if (!doc) return res.status(404).send('Documento no encontrado');
    const idx = parseInt(index, 10);
    if (!doc.pdfFiles || !doc.pdfFiles[idx] || !doc.pdfFiles[idx].data) {
      return res.status(404).send('Archivo no encontrado');
    }
    res.set('Content-Type', doc.pdfFiles[idx].contentType || 'application/pdf');
    res.send(doc.pdfFiles[idx].data);
  } catch (err) {
    console.error('Error sirviendo PDF por índice', err);
    res.status(500).send('Error del servidor');
  }
});

// Obtener un documento por id (sin el binario) — útil para refrescar detalles desde el cliente
app.get('/api/documents/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await Document.findById(id).select('-pdfData').lean();
    if (!doc) return res.status(404).json({ error: 'Documento no encontrado' });
    doc.archivoUrl = `${req.protocol}://${req.get('host')}/api/documents/${id}/pdf`;
    res.json(doc);
  } catch (err) {
    console.error('Error GET /api/documents/:id', err);
    res.status(500).json({ error: 'Error al obtener documento' });
  }
});

/**
 * POST /api/documents
 * Modificado: Requiere token (verifyToken).
 * Guarda status="pendiente" y createdBy=req.user.id
 */
/**
 * POST /api/documents
 * Ruta completa corregida: Sube archivo y devuelve el objeto completo
 */
// Aceptamos varios campos/envíos ('file' o 'files') para compatibilidad con el frontend
app.post('/api/documents', verifyToken, upload.any(), async (req, res) => {
  try {
    const body = req.body;

    // 1. Validar que hayan subido al menos un archivo. El frontend puede enviar 'file' o 'files'
    const receivedFiles = [];
    if (req.file) receivedFiles.push(req.file);
    if (req.files && req.files.length) receivedFiles.push(...req.files);

    if (!receivedFiles.length) {
      console.warn('Upload fallo: no se recibieron archivos. Campos en body:', Object.keys(body));
      return res.status(400).json({ error: 'Debes subir al menos un archivo PDF.' });
    }

    // Preparar todos los archivos (multi soporte) y tomar el primero como principal
    const fileToSave = receivedFiles[0];

    // DEBUG TEMPORAL: loggear tamaños y mimetypes para diagnosticar falsos positivos
    console.log('[UPLOAD] Archivos recibidos:', receivedFiles.map(f => ({ originalname: f.originalname, size: f.size, mimetype: f.mimetype }))); 
    if (fileToSave.size) {
      console.log(`[UPLOAD] Primer archivo => nombre: ${fileToSave.originalname} tamaño: ${fileToSave.size} bytes (${(fileToSave.size/1024/1024).toFixed(2)} MB)`);
    }

    // Verificar tipo mime (aceptar application/pdf)
    if (!fileToSave.mimetype || !fileToSave.mimetype.includes('pdf')) {
      return res.status(400).json({ error: 'El archivo debe ser un PDF válido.' });
    }

    // 2. Definir los datos del documento (AQUÍ ESTABA EL ERROR, FALTA ESTO)
    // Normalizar tipo para que coincida con enum
    let tipoNormalized = body.tipo;
    if (tipoNormalized === 'Artículo') tipoNormalized = 'Artículo';
    if (tipoNormalized === 'Artículo Científico') tipoNormalized = 'Artículo Científico';
    if (tipoNormalized === 'Residencia Profesional') tipoNormalized = 'Residencia Profesional';
    if (tipoNormalized === 'Reporte Técnico') tipoNormalized = 'Reporte Técnico';
    if (tipoNormalized === 'Proyecto') tipoNormalized = 'Proyecto';

    // Sanitizar autores y palabras clave (evitar strings vacíos)
    const autoresArr = (body.autores || '')
      .split(',')
      .map(a => a.trim())
      .filter(Boolean);
    if (!autoresArr.length) {
      return res.status(400).json({ error: 'Debe proporcionar al menos un autor.' });
    }
    const palabrasArr = (body.palabrasClave || '')
      .split(',')
      .map(k => k.trim())
      .filter(Boolean);

    // Capturar videoUrls (pueden llegar como string única o múltiples claves en multipart)
    let videoUrls = [];
    if (Array.isArray(body.videoUrls)) {
      videoUrls = body.videoUrls.map(v => v.trim()).filter(Boolean);
    } else if (body.videoUrls) {
      // Si llega concatenado por comas
      videoUrls = body.videoUrls.split(',').map(v => v.trim()).filter(Boolean);
    }
    if (!videoUrls.length && body.videoUrl) {
      videoUrls = [body.videoUrl.trim()].filter(Boolean);
    }

    const newDocData = {
      titulo: body.titulo,
      resumen: body.resumen,
      carrera: body.carrera,
      tipo: tipoNormalized,
      autores: autoresArr,
      palabrasClave: palabrasArr,
      videoUrls,
      status: 'pendiente',
      createdBy: req.user.id,
      pdfData: fileToSave.buffer,
      pdfContentType: fileToSave.mimetype
    };

    // Verificar límite total aproximado del documento (<16MB BSON). Dejamos margen para metadatos.
    const totalBytes = receivedFiles.reduce((s,f)=> s + (f.size||0), 0);
    const MAX_BSON_SAFE = 15.5 * 1024 * 1024; // ~15.5MB margen
    if (totalBytes > MAX_BSON_SAFE) {
      return res.status(413).json({ error: `El conjunto de archivos (${(totalBytes/1024/1024).toFixed(2)}MB) excede el límite interno (~15.5MB). Reduce tamaño o cantidad.` });
    }

    // Adjuntar múltiples archivos
    newDocData.pdfFiles = receivedFiles.map(f => ({
      data: f.buffer,
      contentType: f.mimetype,
      name: f.originalname
    }));

    // 3. Guardar en Base de Datos
    const doc = await Document.create(newDocData);

    // 4. Preparar respuesta completa para el Frontend (evita pantalla blanca)
    const docResponse = doc.toObject();
    delete docResponse.pdfData; // quitar binario principal
    if (docResponse.pdfFiles) {
      docResponse.pdfFiles = docResponse.pdfFiles.map(f => ({ name: f.name, contentType: f.contentType })); // quitar data
    }
    const base = `${req.protocol}://${req.get('host')}`;
    docResponse.archivoUrl = `${base}/api/documents/${doc._id}/pdf`;
    docResponse.archivoUrls = doc.pdfFiles.map((_, idx) => `${base}/api/documents/${doc._id}/pdf/${idx}`);

    // 5. Enviar respuesta
    res.status(201).json(docResponse);

  } catch (err) {
    // Mejora de depuración: devolver mensaje de validación/mongo en dev
    console.error('Error POST /api/documents', err);
    const isValidation = err.name === 'ValidationError';
    res.status(500).json({ 
      error: 'Error al crear documento',
      detail: isValidation ? Object.values(err.errors).map(e => e.message).join('; ') : (err.message || 'Sin mensaje'),
      code: err.code || null
    });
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

// Documentos del usuario autenticado (todas las estatus u opcionalmente filtrado)
app.get('/api/my/documents', verifyToken, async (req, res) => {
  try {
    const { status } = req.query;
    const filter = { createdBy: req.user.id };
    if (status) filter.status = status;

    const docs = await Document.find(filter)
      .select('-pdfData')
      .sort({ createdAt: -1 })
      .lean();

    const docsWithUrl = docs.map(d => ({
      ...d,
      archivoUrl: `${req.protocol}://${req.get('host')}/api/documents/${d._id}/pdf`
    }));

    res.json(docsWithUrl);
  } catch (err) {
    console.error('Error GET /api/my/documents', err);
    res.status(500).json({ error: 'Error al obtener tus documentos' });
  }
});

app.listen(PORT, () => {
  console.log(` Backend escuchando en http://localhost:${PORT}`);
});