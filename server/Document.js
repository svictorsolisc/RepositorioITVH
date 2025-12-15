const mongoose = require('mongoose');

const DocumentSchema = new mongoose.Schema({
  titulo: { type: String, required: true, trim: true },
  autores: { type: [String], required: true },
  resumen: { type: String, required: true },
  carrera: { type: String, required: true },
  palabrasClave: { type: [String], index: true },
  fecha: { type: Date, default: Date.now },
  tipo: {
    type: String,
    enum: [
      'Tesis',
      'Artículo',
      'Artículo Científico',
      'Reporte Técnico',
      'Residencia Profesional',
      'Proyecto',
      'Libro',
      'Otro'
    ],
    default: 'Tesis'
  },
  videoUrls: { type: [String], default: [] },
  // --- CAMBIOS IMPORTANTES AQUÍ ---
  pdfData: { type: Buffer },         // Archivo principal (legacy / primer PDF)
  pdfContentType: { type: String },  // Tipo del archivo principal
  archivoUrl: { type: String },      // URL del primer archivo (compatibilidad)
  // NUEVO: soportar múltiples PDFs adjuntos
  pdfFiles: [{
    data: { type: Buffer },
    contentType: { type: String },
    name: { type: String }
  }],
  // --------------------------------
  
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

DocumentSchema.index({ titulo: 'text', resumen: 'text', palabrasClave: 'text' });

module.exports = mongoose.model('Document', DocumentSchema);