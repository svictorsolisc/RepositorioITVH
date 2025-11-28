// server/Document.js
const mongoose = require('mongoose');

const DocumentSchema = new mongoose.Schema({
  titulo: { type: String, required: true, trim: true },
  autores: { type: [String], required: true },
  resumen: { type: String, required: true },
  carrera: { type: String, required: true },
  palabrasClave: { type: [String], index: true },
  fecha: { type: Date, default: Date.now },
  archivoUrl: { type: String, required: true },
  tipo: {
    type: String,
    enum: ['Tesis', 'Artículo', 'Reporte Técnico', 'Libro', 'Otro'],
    default: 'Tesis'
  },
  // --- Nuevos campos ---
  status: {
    type: String,
    enum: ['pendiente', 'aprobado', 'rechazado'],
    default: 'pendiente'
  },
  createdBy: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User' 
  }
}, {
  timestamps: true
});

// índice para búsquedas
DocumentSchema.index({ titulo: 'text', resumen: 'text', palabrasClave: 'text' });

module.exports = mongoose.model('Document', DocumentSchema);
