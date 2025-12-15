// @ts-nocheck
import React, { useState, useEffect } from 'react';
const API_URL = 'http://localhost:4000/api/documents';
import { Search, FileText, Upload, Book, User, Calendar, Tag, Trash2, ChevronLeft, Eye, X, Filter, Download, GraduationCap, Menu, Sparkles, Quote, MessageSquare, Play, Info } from 'lucide-react';

// --- Configuración Gemini API ---
const apiKey = import.meta.env.VITE_GEMINI_API_KEY || ""; // La clave se inyecta automáticamente en el entorno de ejecución

async function callGemini(prompt) {
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "No se pudo generar una respuesta.";
  } catch (error) {
    console.error("Error llamando a Gemini:", error);
    return "Error al conectar con la IA. Intente de nuevo.";
  }
}

// --- Constantes de Diseño ---
const PRIMARY_COLOR = "#18396a"; // Color Institucional ITVH
const MAX_PDF_SIZE = 20 * 1024 * 1024; // 20 MB (límite visual; total conjunto debe mantenerse <16MB BSON)

// --- Datos Simulados (Mock Data) ---
const INITIAL_DATA = [
  {
    id: 1,
    titulo: "Sistema de monitoreo hidrológico usando IoT para zonas inundables en Tabasco",
    autores: ["Carlos Méndez", "Dra. Laura Ruiz"],
    resumen: "Desarrollo de una red de sensores de bajo costo conectados mediante LoRaWAN para monitorear niveles de ríos en tiempo real y alertar a protección civil. El sistema utiliza microcontroladores ESP32 y transmisión de datos cifrada para asegurar la integridad de la información en condiciones climáticas adversas.",
    carrera: "Ingeniería en Sistemas Computacionales",
    palabrasClave: ["IoT", "Tabasco", "Hidrología", "Sensores"],
    fecha: "2023-11-15",
    archivoUrl: "#",
    tipo: "Tesis"
  },
  {
    id: 2,
    titulo: "Optimización de procesos de refinación mediante Machine Learning en Paraíso",
    autores: ["Ing. Roberto Sánchez"],
    resumen: "Análisis predictivo de fallas en maquinaria rotativa utilizando algoritmos de bosque aleatorio (Random Forest) en la refinería Olmeca. Se procesaron terabytes de datos históricos de vibración y temperatura para entrenar un modelo capaz de predecir paros no programados con un 85% de precisión.",
    carrera: "Ingeniería Química",
    palabrasClave: ["Machine Learning", "Petróleo", "Mantenimiento"],
    fecha: "2024-01-20",
    archivoUrl: "#",
    tipo: "Artículo"
  },
  {
    id: 3,
    titulo: "Estudio de suelos arcillosos expansivos en la construcción de vivienda vertical",
    autores: ["Ana Torres", "Luis Martínez"],
    resumen: "Propuesta de cimentación híbrida para mitigar los efectos de la expansión de arcillas en Villahermosa. El estudio analiza el comportamiento reológico del suelo tabasqueño ante cambios de humedad extremos y propone aditivos químicos para la estabilización.",
    carrera: "Ingeniería Civil",
    palabrasClave: ["Suelos", "Construcción", "Villahermosa"],
    fecha: "2023-09-10",
    archivoUrl: "#",
    tipo: "Reporte Técnico"
  },
  {
    id: 4,
    titulo: "Plataforma de gestión inteligente para energías renovables en zonas rurales",
    autores: ["María López", "Ing. Jorge Peña"],
    resumen: "Desarrollo de una plataforma web y móvil para monitorizar y optimizar microredes solares en comunidades rurales. Incluye control de consumo, predicción de generación y un sistema de asignación de carga para maximizar autonomía.",
    carrera: "Ingeniería en Energías Renovables",
    palabrasClave: ["Energías Renovables", "Microredes", "IoT", "Sostenibilidad"],
    fecha: "2024-04-02",
    // ahora soportamos múltiples archivos y videos
    archivos: [
      { url: "#", name: "Informe_Principal.pdf" },
      { url: "#", name: "Anexo_Datos.pdf" }
    ],
    tipo: "Proyecto",
    videoUrls: ["https://youtu.be/dQw4w9WgXcQ"]
  }
];

// -----------------------
// Helpers para video
// -----------------------
const getVideoEmbedUrl = (url) => {
  if (!url) return null;
  try {
    const u = url.trim();
    if (u.includes('youtube.com/watch')) {
      const params = new URL(u).searchParams;
      const id = params.get('v');
      return id ? `https://www.youtube.com/embed/${id}` : u;
    }
    if (u.includes('youtu.be/')) {
      const id = u.split('youtu.be/')[1].split(/[?&]/)[0];
      return id ? `https://www.youtube.com/embed/${id}` : u;
    }
    if (u.includes('drive.google.com') && u.includes('/file/d/')) {
      const id = u.split('/file/d/')[1].split('/')[0];
      return id ? `https://drive.google.com/file/d/${id}/preview` : u;
    }
    return u;
  } catch (e) {
    return url;
  }
};

// Devuelve URL de thumbnail para YouTube / Drive (fallback null)
const getVideoThumbnailUrl = (url) => {
  if (!url) return null;
  try {
    const u = url.trim();
    if (u.includes('youtube.com/watch')) {
      const params = new URL(u).searchParams;
      const id = params.get('v');
      return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
    }
    if (u.includes('youtu.be/')) {
      const id = u.split('youtu.be/')[1].split(/[?&]/)[0];
      return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
    }
    if (u.includes('drive.google.com') && u.includes('/file/d/')) {
      const id = u.split('/file/d/')[1].split('/')[0];
      // thumbnail endpoint may vary; uc?export=view works as preview
      return id ? `https://drive.google.com/uc?export=view&id=${id}` : null;
    }
    return null;
  } catch (e) {
    return null;
  }
};

// --- Componentes ---

// Agregamos setFilterType y setSearchQuery a las propiedades (props) recibidas
const Header = ({ setView, currentUser, onLoginClick, onLogoutClick, setFilterType, setSearchQuery }) => (

  <header className="text-white shadow-lg sticky top-0 z-50" style={{ backgroundColor: PRIMARY_COLOR }}>
    <div className="container mx-auto px-4 py-3 flex justify-between items-center">
      <div 
        className="flex items-center space-x-3 cursor-pointer hover:opacity-90 transition" 
        onClick={() => {
          setView('home');        // 1. Ir al inicio
          setFilterType('Todos'); // 2. Resetear filtros
          setSearchQuery('');     // 3. Limpiar búsqueda
        }}
      >
        <div className="w-10 h-10 bg-white rounded-md flex items-center justify-center shadow-inner overflow-hidden">
          <img
            src="/tecnm.png"
            alt="TecNM"
            className="w-full h-full object-contain"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
              const fb = document.getElementById('header-logo-fallback');
              if (fb) fb.style.display = 'flex';
            }}
          />
          <span id="header-logo-fallback" className="font-bold text-xl" style={{ color: PRIMARY_COLOR, display: 'none' }}>H</span>
        </div>
        <div className="leading-tight">
          <h1 className="text-lg font-bold tracking-wide uppercase">Repositorio Académico</h1>
          <p className="text-xs text-gray-300 font-light tracking-wider">Tecnológico de Villahermosa</p>
        </div>
      </div>
      
      <nav className="flex gap-4">
        <button 
          onClick={() => setView('upload')}
          className="flex items-center gap-2 bg-white/10 hover:bg-white/20 px-4 py-2 rounded-md transition text-sm font-medium border border-white/20"
        >
          <Upload size={16} />
          <span className="hidden md:inline">Subir Documento</span>
        </button>
        
        {/* SI NO hay usuario: mostrar botón de login */}
        {!currentUser && (
          <button
            onClick={onLoginClick}
            className="flex items-center gap-2 bg-white text-blue-900 px-4 py-2 rounded-md text-sm font-semibold hover:bg-blue-50 transition border border-white/80"
          >
            <User size={16} />
            <span className="hidden md:inline">Iniciar sesión</span>
          </button>
        )}

        {/* SI hay usuario: mostrar email, panel admin y logout */}
        {currentUser && (
          <>
            <span className="hidden md:inline text-sm text-gray-100">
              {currentUser.email} ({currentUser.role})
            </span>

            {currentUser.role === 'admin' && (
              <button
                onClick={() => setView('admin')}
                className="flex items-center gap-2 bg-white/10 hover:bg-white/20 px-3 py-2 rounded-md text-sm font-semibold border border-white/40"
              >
                <Filter size={14} />
                <span className="hidden md:inline">Panel admin</span>
              </button>
            )}

            {/* Cajita: mis documentos */}
            <button
              onClick={() => setView('my')}
              className="flex items-center gap-2 bg-white/10 hover:bg-white/20 px-3 py-2 rounded-md text-sm font-semibold border border-white/40"
            >
              <Menu size={14} />
              <span className="hidden md:inline">Mis documentos</span>
            </button>

            <button
              onClick={onLogoutClick}
              className="flex items-center gap-2 bg-red-500/80 hover:bg-red-500 px-3 py-2 rounded-md text-sm font-semibold border border-red-300/80"
            >
              <X size={14} />
              <span className="hidden md:inline">Cerrar sesión</span>
            </button>
          </>
        )}
      </nav>
    </div>
  </header>
);

const SearchBar = ({ onSearch, initialQuery = "" }) => {
  const [query, setQuery] = useState(initialQuery);

  const handleSubmit = async (e) => {
    e.preventDefault();
    onSearch(query);
  };

  return (
    <form onSubmit={handleSubmit} className="w-full relative group">
      <input
        type="text"
        placeholder="Buscar tesis, autores, palabras clave..."
        className="w-full pl-12 pr-32 py-4 rounded-lg border border-gray-200 shadow-sm focus:shadow-lg focus:outline-none transition text-lg"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        style={{ caretColor: PRIMARY_COLOR }}
      />
      <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 group-focus-within:text-blue-800" size={24} />
      <button 
        type="submit" 
        className="absolute right-2 top-2 bottom-2 text-white px-6 rounded-md transition font-medium shadow-md hover:shadow-lg"
        style={{ backgroundColor: PRIMARY_COLOR }}
      >
        Buscar
      </button>
    </form>
  );
};

// Panel "Cajita": documentos del usuario
const MyDocuments = ({ authToken, onBack, onPreview, color }) => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');

  const loadMine = async () => {
    try {
      setLoading(true); setError('');
      const qs = statusFilter !== 'Todos' ? `?status=${encodeURIComponent(statusFilter)}` : '';
      const res = await fetch('http://localhost:4000/api/my/documents' + qs, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) throw new Error('No se pudieron cargar tus documentos');
      const data = await res.json();
      setItems(data);
    } catch (e) {
      console.error(e);
      setError('No se pudieron cargar tus documentos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (authToken) loadMine(); }, [statusFilter, authToken]);

  return (
    <div className="container mx-auto px-4 py-8 min-h-[70vh]">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Mis documentos</h1>
        <button onClick={onBack} className="text-sm px-3 py-2 rounded-md border bg-white hover:bg-gray-50 text-gray-700">← Volver</button>
      </div>

      <div className="bg-white p-4 rounded-xl border shadow-sm mb-6">
        <div className="flex flex-wrap gap-3 text-sm">
          {['Todos','aprobado','pendiente','rechazado'].map(s => (
            <button key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded border ${statusFilter===s? 'bg-blue-800 text-white border-blue-800':'bg-white text-gray-700 hover:bg-gray-50'}`}
            >{s[0].toUpperCase()+s.slice(1)}</button>
          ))}
        </div>
      </div>

      {loading && <p className="text-sm text-gray-600">Cargando tus documentos...</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {!loading && !error && (
        items.length ? (
          <div className="space-y-3">
            {items.map(doc => (
              <div key={doc._id}
                   onClick={() => onPreview(doc)}
                   className="bg-white border rounded-xl p-4 shadow-sm hover:shadow-md transition cursor-pointer">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-gray-100 text-gray-600 border border-gray-200">{doc.tipo}</span>
                      <span className="text-xs text-gray-400">{new Date(doc.createdAt || doc.fecha).toLocaleDateString('es-MX')}</span>
                    </div>
                    <h3 className="font-bold text-gray-900">{doc.titulo}</h3>
                    <p className="text-xs text-gray-600 line-clamp-2 mt-1">{doc.resumen}</p>
                    <div className="mt-2 text-xs">
                      {doc.status === 'aprobado' && <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">Aprobado</span>}
                      {doc.status === 'pendiente' && <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">Pendiente</span>}
                      {doc.status === 'rechazado' && <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200">Rechazado</span>}
                    </div>
                  </div>
                  <div className="text-xs text-blue-800">Ver detalle →</div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white border rounded-xl p-8 text-center text-gray-500">Aún no has subido documentos.</div>
        )
      )}
    </div>
  );
};

const DocumentCard = ({ doc, onViewDetail, color }) => {
  const firstVideo = (doc.videoUrls && doc.videoUrls[0]) || doc.videoUrl;
  const thumb = getVideoThumbnailUrl(firstVideo);
  const embedUrl = getVideoEmbedUrl(firstVideo);
  const [isPlaying, setIsPlaying] = useState(false);

  return (
  <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100 hover:shadow-md hover:border-blue-200 transition mb-4 group cursor-pointer" onClick={() => onViewDetail(doc)}>
    <div className="flex flex-col md:flex-row justify-between items-start gap-4">
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-2">
          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
            doc.tipo === 'Tesis' ? 'bg-indigo-50 text-indigo-700 border-indigo-100' :
            doc.tipo === 'Artículo' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
            doc.tipo === 'Proyecto' ? 'bg-violet-50 text-violet-700 border-violet-100' :
            'bg-amber-50 text-amber-700 border-amber-100'
          }`}>
            {doc.tipo}
          </span>
          <span className="text-xs text-gray-400 flex items-center gap-1">
            <Calendar size={12}/> {new Date(doc.fecha).getFullYear()}
          </span>
        </div>
        
        {/* miniatura (si existe) + título */}
        <div className="flex items-start gap-4 mb-2">
          {thumb && (
            <div className="relative">
              <img src={thumb} alt="miniatura" className="w-24 h-14 object-cover rounded-md border border-gray-100 shadow-sm" />
              {/* Mostrar botón play si existe embed y el doc está aprobado */}
              {embedUrl && (doc.status === 'aprobado' || !doc.status) && (
                <button
                  onClick={(e) => { e.stopPropagation(); setIsPlaying(true); }}
                  className="absolute inset-0 m-auto w-9 h-9 rounded-full flex items-center justify-center bg-black/60 text-white hover:bg-black/70 transition"
                  title="Reproducir video"
                >
                  <Play size={14} />
                </button>
              )}
            </div>
          )}
          <h3 
           className="text-lg font-bold mb-2 group-hover:underline decoration-2 underline-offset-2"
           style={{ color: color }}
         >
           {doc.titulo}
         </h3>
        </div>
        
        <p className="text-gray-600 text-sm mb-4 line-clamp-2 leading-relaxed">{doc.resumen}</p>
        
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-gray-500 font-medium">
          <div className="flex items-center gap-1.5">
            <User size={14} className="text-gray-400" />
            <span className="uppercase">{doc.autores.join(", ")}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <GraduationCap size={14} className="text-gray-400" />
            {doc.carrera}
          </div>

          {/* mostrar contadores cuando hay múltiples recursos */}
          {(() => {
            const fileCount = (doc.files?.length || doc.archivos?.length || (doc.archivoUrl ? 1 : 0));
            const videoCount = (doc.videoUrls?.length || (doc.videoUrl ? 1 : 0));
            return (
              <>
                {fileCount > 0 && (
                  <div className="flex items-center gap-1.5">
                    <Download size={14} className="text-gray-400" />
                    <span className="text-xs font-semibold text-gray-700">{fileCount} archivo{fileCount>1?'s':''}</span>
                  </div>
                )}
                {videoCount > 0 && (
                  <div className="flex items-center gap-1.5">
                    <Play size={14} className="text-gray-400" />
                    <span className="text-xs font-semibold text-violet-700">{videoCount} video{videoCount>1?'s':''}</span>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      </div>
      
      <div className="hidden md:flex flex-col items-end justify-between self-stretch">
         <div className="p-2 bg-gray-50 rounded-full text-gray-400 group-hover:bg-blue-50 group-hover:text-blue-700 transition">
            <Eye size={20} />
         </div>
      </div>

      {/* Reproductor embebido dentro de la tarjeta (overlay modal ligero) */}
      {isPlaying && embedUrl && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60" onClick={() => setIsPlaying(false)}>
          <div className="w-full max-w-3xl aspect-video bg-black rounded shadow-xl relative">
            <button onClick={() => setIsPlaying(false)} className="absolute right-2 top-2 z-10 bg-white/20 hover:bg-white/40 text-white p-1 rounded"><X size={16} /></button>
            <iframe
              src={embedUrl}
              title={`Video - ${doc.titulo}`}
              className="w-full h-full rounded"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </div>
  </div>
)};

 const DetailView = ({ doc, onBack, onDelete, color, canDownload = false, onRequireLogin, notify }) => {
  const [simplified, setSimplified] = useState('');
  const [isSimplifying, setIsSimplifying] = useState(false);
  const [citation, setCitation] = useState('');
  const [isCiting, setIsCiting] = useState(false);

  if (!doc) return null;

  // Soporta: doc.files[], doc.archivos[], doc.archivoUrl (legacy)
  // Construir lista de archivos soportando nuevo campo archivoUrls (multi PDFs)
  let files = [];
  if (doc.archivoUrls && Array.isArray(doc.archivoUrls) && doc.archivoUrls.length) {
    files = doc.archivoUrls.map((u, i) => ({
      url: u,
      name: (doc.pdfFiles && doc.pdfFiles[i] && doc.pdfFiles[i].name) || (doc.files && doc.files[i] && doc.files[i].name) || (doc.archivos && doc.archivos[i] && doc.archivos[i].name) || `Archivo ${i + 1}`
    }));
  } else {
    files = doc.files || doc.archivos || (doc.archivoUrl ? [{ url: doc.archivoUrl, name: 'Documento' }] : []);
  }

  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const viewerUrl = files?.[activeFileIndex]?.url;

  // soporta videoUrls[] o videoUrl legacy
  const videoUrls = doc.videoUrls || (doc.videoUrl ? [doc.videoUrl] : []);
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const videoEmbed = videoUrls.length ? getVideoEmbedUrl(videoUrls[activeVideoIndex]) : null;
  const videoThumbs = videoUrls.map(u => getVideoThumbnailUrl(u));

  const handleSimplify = async () => {
    setIsSimplifying(true);
    const prompt = `Actúa como un profesor universitario amable. Explica el siguiente resumen académico en términos muy sencillos y fáciles de entender para un estudiante de primer semestre. Mantén la explicación breve (máximo 2 oraciones). Resumen: "${doc.resumen}"`;
    const result = await callGemini(prompt);
    setSimplified(result);
    setIsSimplifying(false);
  };

  const handleCitation = async () => {
    setIsCiting(true);
    const prompt = `Genera una cita bibliográfica en formato APA 7 para el siguiente documento. Devuelve SOLAMENTE la cita, sin texto adicional. Título: "${doc.titulo}". Autores: "${doc.autores.join(
      ', '
    )}". Año: ${new Date(doc.fecha).getFullYear()}. Institución: Instituto Tecnológico de Villahermosa. Tipo: ${
      doc.tipo
    }.`;
    const result = await callGemini(prompt);
    setCitation(result);
    setIsCiting(false);
  };

  return (
    <div className="container mx-auto px-4 py-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <button
        onClick={onBack}
        className="flex items-center text-gray-500 hover:text-gray-900 mb-6 transition font-medium"
      >
        <ChevronLeft size={20} />
        Regresar al listado
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Columna Principal: Contenido */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-200">
            <div className="flex justify-between items-start mb-4">
              <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-gray-100 text-gray-600">
                {doc.tipo}
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => onDelete(doc._id || doc.id)}
                  className="text-red-500 hover:text-red-700 hover:bg-red-50 px-3 py-1 rounded text-sm flex items-center gap-1 transition"
                >
                  <Trash2 size={16} /> Eliminar
                </button>
              </div>
            </div>

            <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6 leading-tight">
              {doc.titulo}
            </h1>

            {/* Metadata */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-8 py-6 border-y border-gray-100 mb-8">
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Autor(es)
                </h4>
                <p className="font-medium text-gray-800 text-lg">
                  {doc.autores.join(', ')}
                </p>
              </div>
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Carrera / Programa
                </h4>
                <p className="font-medium text-gray-800">{doc.carrera}</p>
              </div>
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Fecha de Publicación
                </h4>
                <p className="font-medium text-gray-800">
                  {new Date(doc.fecha).toLocaleDateString('es-MX', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </p>
              </div>
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                  ID Documento
                </h4>
                <p className="font-medium text-gray-800 font-mono text-sm">
                  ITVH-{doc.id}-2024
                </p>
              </div>
            </div>

            {/* Resumen */}
            <div className="mb-8 relative">
              <div className="flex justify-between items-end mb-3">
                <h4 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                  <FileText size={18} style={{ color: color }} />
                  Resumen
                </h4>
                <button
                  onClick={handleSimplify}
                  disabled={isSimplifying}
                  className="text-xs flex items-center gap-1 text-purple-600 bg-purple-50 hover:bg-purple-100 px-2 py-1 rounded transition border border-purple-200"
                >
                  <Sparkles size={12} />{' '}
                  {isSimplifying ? 'Analizando...' : 'Explicar con IA'}
                </button>
              </div>
              <p className="text-gray-700 leading-relaxed text-justify text-lg">
                {doc.resumen}
              </p>

              {simplified && (
                <div className="mt-4 p-4 bg-purple-50 rounded-lg border border-purple-100 animate-in fade-in slide-in-from-top-2">
                  <h5 className="text-xs font-bold text-purple-700 mb-1 flex items-center gap-1">
                    <Sparkles size={10} /> Explicación Simplificada (Gemini)
                  </h5>
                  <p className="text-sm text-purple-900 italic">
                    "{simplified}"
                  </p>
                </div>
              )}
            </div>

            {/* VISOR PDF EN COLUMNA PRINCIPAL */}
            {viewerUrl && (
              <div className="mb-8">
                <h4 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
                  <FileText size={18} style={{ color: color }} />
                  Vista previa del PDF
                </h4>
                <div className="w-full aspect-[4/3] bg-slate-50 border border-slate-200 rounded-lg overflow-hidden">
                  <iframe
                    src={viewerUrl}
                    title={`Visor PDF - ${doc.titulo}`}
                    className="w-full h-full"
                  />
                </div>
                <p className="mt-2 text-xs text-gray-500 text-center">
                  Vista previa generada con Google Docs Viewer.
                </p>
                {files.length > 1 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {files.map((f, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setActiveFileIndex(i)}
                        className={`text-xs px-3 py-1.5 rounded border transition ${
                          activeFileIndex === i
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-white text-gray-700 hover:bg-gray-50 border-gray-300'
                        }`}
                      >
                        {f.name.length > 22 ? f.name.slice(0,19) + '…' : f.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Lista de archivos (link directo) - opcional si más de 1 */}
            {files.length > 1 && (
              <div className="mb-6">
                <h5 className="text-sm font-bold mb-2">Archivos adjuntos</h5>
                <ul className="space-y-1">
                  {files.map((f, idx) => (
                    <li key={idx} className="text-xs">
                      {canDownload ? (
                        <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline">
                          {f.name || `Archivo ${idx + 1}`}
                        </a>
                      ) : (
                        <button
                          type="button"
                          className="text-blue-800/70 hover:underline"
                          onClick={() => { onRequireLogin && onRequireLogin(); notify && notify('Debes iniciar sesión para descargar.', 'warning'); }}
                        >
                          {f.name || `Archivo ${idx + 1}`}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* NUEVO: Vista de video (si existen) */}
            {videoUrls.length > 0 && (
              <div className="mb-8">
                <h4 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
                  <Play size={18} style={{ color: color }} />
                  Video(s) relacionados
                </h4>
                <div className="w-full aspect-[16/9] bg-black border border-slate-200 rounded-lg overflow-hidden mb-3">
                  {/* preview del primer video */}
                  {videoEmbed ? (
                    <iframe
                      src={videoEmbed}
                      title={`Video - ${doc.titulo}`}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <div className="flex items-center justify-center text-xs text-gray-300 h-full">No se puede previsualizar</div>
                  )}
                </div>
                {/* galería de miniaturas + enlaces */}
                <div className="flex items-center gap-3 mb-3 flex-wrap">
                  {videoUrls.map((url, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setActiveVideoIndex(i)}
                      className={`flex items-center gap-2 p-1 rounded-md border ${i === activeVideoIndex ? 'border-blue-600' : 'border-transparent hover:border-gray-200'} transition`}
                    >
                      {videoThumbs[i] ? (
                        <img src={videoThumbs[i]} className="w-28 h-16 object-cover rounded" alt={`thumb ${i+1}`} />
                      ) : (
                        <div className="w-28 h-16 bg-gray-800 rounded flex items-center justify-center text-xs text-gray-300">No preview</div>
                      )}
                      <span className="text-xs text-violet-700">Video {i+1}</span>
                    </button>
                  ))}
                </div>
                <div className="flex flex-col gap-2">
                  {videoUrls.map((url, i) => (
                    <a key={i} href={url} target="_blank" rel="noopener noreferrer" className="text-sm text-violet-700 hover:underline">
                      {`Abrir video ${i + 1}`}
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Palabras clave */}
            <div className="mb-8">
              <h4 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
                <Tag size={18} style={{ color: color }} />
                Palabras Clave
              </h4>
              <div className="flex flex-wrap gap-2">
                {doc.palabrasClave.map((tag, idx) => (
                  <span
                    key={idx}
                    className="bg-blue-50 text-blue-800 px-3 py-1 rounded-md text-sm font-medium border border-blue-100"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Cita bibliográfica */}
            <div className="border-t border-gray-100 pt-6">
              <div className="flex items-center gap-3 mb-3">
                <button
                  onClick={handleCitation}
                  disabled={isCiting}
                  className="flex items-center gap-2 text-sm font-bold text-gray-700 hover:text-blue-800 transition"
                >
                  <Quote size={18} className="text-gray-400" />
                  {isCiting
                    ? 'Generando...'
                    : 'Generar Cita Bibliográfica (APA)'}
                  {!isCiting && (
                    <Sparkles size={14} className="text-amber-500" />
                  )}
                </button>
              </div>
              {citation && (
                <div className="bg-gray-50 p-4 rounded border border-gray-200 font-mono text-sm text-gray-800 select-all">
                  {citation}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Columna Lateral: descarga + estadísticas */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-100 sticky top-24">
            {/* botón principal descarga (archivo activo) */}
            {files[activeFileIndex] && (
              canDownload ? (
                <a
                  href={files[activeFileIndex].url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full mb-3 py-3 rounded-lg font-bold text-white shadow-md hover:shadow-xl transition flex items-center justify-center gap-2 transform active:scale-95"
                  style={{ backgroundColor: color }}
                >
                  <Download size={18} />
                  Descargar {files[activeFileIndex].name || 'archivo'}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => { onRequireLogin && onRequireLogin(); notify && notify('Debes iniciar sesión para descargar.', 'warning'); }}
                  className="w-full mb-3 py-3 rounded-lg font-bold text-white shadow-md transition flex items-center justify-center gap-2"
                  style={{ backgroundColor: '#64748b' }}
                  title="Inicia sesión para descargar"
                >
                  <Download size={18} />
                  Inicia sesión para descargar
                </button>
              )
            )}
            {/* enlaces a todos los archivos si hay más */}
            {files.length > 1 && (
              <div className="mb-3 space-y-2">
                {files.map((f, i) => (
                  canDownload ? (
                    <a key={i} href={f.url} target="_blank" rel="noopener noreferrer" className="block text-sm text-blue-700 hover:underline">
                      {f.name || `Archivo ${i + 1}`}
                    </a>
                  ) : (
                    <button key={i} type="button" className="block text-left text-sm text-blue-800/70 hover:underline" onClick={() => { onRequireLogin && onRequireLogin(); notify && notify('Debes iniciar sesión para descargar.', 'warning'); }}>
                      {f.name || `Archivo ${i + 1}`}
                    </button>
                  )
                ))}
              </div>
            )}

            {/* NUEVO: Si hay video(s), mostrar botón para abrir el primer video */}
            {videoUrls.length > 0 && (
              <a
                href={videoUrls[0]}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full mb-6 py-3 rounded-lg font-bold text-white shadow-md hover:shadow-xl transition flex items-center justify-center gap-2"
                style={{ backgroundColor: '#7c3aed' }} // violeta para diferenciar
              >
                <Play size={18} />
                Ver video(s)
              </a>
            )}

            <div className="space-y-4">
              <h3 className="font-bold text-gray-900 text-sm uppercase tracking-wide border-b pb-2">
                Estadísticas
              </h3>
              <div className="flex justify-between text-sm text-gray-600">
                <span>Vistas</span>
                <span className="font-mono font-bold">1,240</span>
              </div>
              <div className="flex justify-between text-sm text-gray-600">
                <span>Descargas</span>
                <span className="font-mono font-bold">356</span>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-gray-100 text-xs text-gray-400 text-center">
              &copy; Derechos Reservados ITVH
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};


  const AdminPanel = ({ authToken, onBack, onStatusChange, onPreview, notify }) => {
  const [pendingDocs, setPendingDocs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchPending = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const res = await fetch(`${API_URL}?status=pendiente`);
      if (!res.ok) throw new Error('Error al cargar documentos pendientes');
      const data = await res.json();
      setPendingDocs(data);
    } catch (err) {
      console.error(err);
      setErrorMsg('No se pudieron cargar los documentos pendientes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPending();
  }, []);

  const updateStatus = async (id, status) => {
    if (!authToken) {
      if (notify) notify('Debes iniciar sesión como administrador.', 'warning');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/${id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        console.error('Error al actualizar estado:', err);
        if (notify) notify('Error al actualizar el estado del documento.', 'error');
        return;
      }

      // NUEVO: Notificar a App que cambió el estado (aprobado/rechazado)
      onStatusChange(id, status);

      setPendingDocs((prev) => prev.filter((d) => d._id !== id && d.id !== id));
    } catch (err) {
      console.error(err);
      if (notify) notify('Error de red al actualizar estado.', 'error');
    }
  };

  return (
    <div className="container mx-auto px-4 py-10 min-h-[80vh]">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Filter size={20} />
            Panel de administración
          </h1>
          <p className="text-sm text-gray-500">
            Revisión y aprobación de documentos enviados por usuarios.
          </p>
        </div>
        <button
          onClick={onBack}
          className="text-sm px-3 py-2 rounded-md border bg-white hover:bg-gray-50 text-gray-700"
        >
          ← Volver al catálogo
        </button>
      </div>

      {loading && (
        <p className="text-sm text-gray-600">Cargando documentos pendientes...</p>
      )}

      {errorMsg && (
        <p className="text-sm text-red-600 mb-4">{errorMsg}</p>
      )}

      {!loading && pendingDocs.length === 0 && !errorMsg && (
        <div className="bg-white border rounded-xl p-8 text-center text-gray-500">
          No hay documentos pendientes de revisión.
        </div>
      )}

      <div className="space-y-4">
        {pendingDocs.map((doc) => (
          <div
            key={doc._id || doc.id}
            className="bg-white border rounded-xl p-5 shadow-sm flex flex-col gap-3 hover:shadow-md transition cursor-pointer"
            onClick={() => onPreview && onPreview(doc)}
          >
            <div className="flex justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-amber-50 text-amber-700 border border-amber-200">
                    Pendiente
                  </span>
                  <span className="text-xs text-gray-400 flex items-center gap-1">
                    <Calendar size={12} />
                    {new Date(doc.fecha || doc.createdAt).toLocaleDateString('es-MX')}
                  </span>
                </div>
                <h2 className="font-bold text-lg text-gray-900 mb-1">
                  {doc.titulo}
                </h2>
                <p className="text-sm text-gray-600 line-clamp-2 mb-2">
                  {doc.resumen}
                </p>
                <p className="text-xs text-gray-500">
                  <span className="font-semibold">Autores:</span>{' '}
                  {doc.autores?.join(', ')}
                </p>
                <p className="text-xs text-gray-500">
                  <span className="font-semibold">Carrera:</span>{' '}
                  {doc.carrera}
                </p>
                {/* Botones de acción para aprobar / rechazar */}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    onClick={(e) => { e.stopPropagation(); updateStatus(doc._id || doc.id, 'aprobado'); }}
                    className="text-xs px-3 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-sm flex items-center gap-1"
                  >
                    <Sparkles size={12} /> Aprobar
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); updateStatus(doc._id || doc.id, 'rechazado'); }}
                    className="text-xs px-3 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white font-semibold shadow-sm flex items-center gap-1"
                  >
                    <X size={12} /> Rechazar
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); updateStatus(doc._id || doc.id, 'pendiente'); }}
                    className="text-xs px-3 py-2 rounded-md bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold shadow-sm"
                    title="Mantener como pendiente"
                  >
                    Mantener
                  </button>
                </div>
              </div>
              {/* Se eliminan enlaces "Archivo" y "Ver video"; ahora toda la tarjeta es clicable para previsualizar */}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const UploadForm = ({ onSubmit, onCancel, color, notify }) => {
  const [formData, setFormData] = useState({
    titulo: '',
    autores: '',
    resumen: '',
    carrera: '',
    palabrasClave: '',
    tipo: 'Tesis',
    videoUrl: '' // nuevo campo opcional para URL de video
    // Ya no pedimos archivoUrl aquí
  });
  
  // NUEVO: Estados para manejar varios archivos y URLs
  const [selectedFiles, setSelectedFiles] = useState([]); // array of File
  const [fileTooLarge, setFileTooLarge] = useState(false);
  const [invalidFiles, setInvalidFiles] = useState([]);
  const [fileErrors, setFileErrors] = useState([]);
  const [videoUrls, setVideoUrls] = useState([]); // array of strings
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [isGeneratingTags, setIsGeneratingTags] = useState(false);

  const handleChange = (e) => {
    setFormData({...formData, [e.target.name]: e.target.value});
  };

  // UploadForm -> mejorar manejo de archivos (validación correcta tras añadir/eliminar)
  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length) {
      const chosen = Array.from(e.target.files);
      setSelectedFiles(prev => {
        const merged = [...prev, ...chosen];
        // find invalid files (not PDF) and files that are too large
        const invalid = merged.filter(f => !f.type || !f.type.includes('pdf'));
        const tooLarge = merged.filter(f => f.size > MAX_PDF_SIZE);
        setInvalidFiles(invalid);
        setFileErrors([
          ...(invalid.length ? [`Los siguientes archivos no son PDF: ${invalid.map(f => f.name).join(', ')}`] : []),
          ...(tooLarge.length ? [`Archivos que superan ${ (MAX_PDF_SIZE / (1024*1024)).toFixed(0) }MB: ${tooLarge.map(f => f.name).join(', ')}`] : [])
        ]);
        setFileTooLarge(tooLarge.length > 0);
        return merged;
      });
    }
  };

  // helper to format bytes into human readable string
  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleRemoveFileAt = (index) => {
    setSelectedFiles(prev => {
      const remaining = prev.filter((_, i) => i !== index);
      setFileTooLarge(remaining.some(f => f.size > MAX_PDF_SIZE));
      return remaining;
    });
  };

  const addVideoUrl = () => {
    if (!newVideoUrl.trim()) {
      if (notify) notify('Introduce una URL válida.', 'warning');
      return;
    }
    setVideoUrls(prev => [...prev, newVideoUrl.trim()]);
    setNewVideoUrl('');
  };

  const removeVideoUrlAt = (i) => setVideoUrls(prev => prev.filter((_, idx) => idx !== i));

  const handleSuggestTags = async () => {
    if (!formData.titulo && !formData.resumen) {
      if (notify) notify('Por favor ingrese al menos el Título o el Resumen para generar sugerencias.', 'warning');
      return;
    }
    setIsGeneratingTags(true);
    const prompt = `Actúa como un bibliotecario experto. Analiza el siguiente título y resumen de un documento académico. Genera 5 palabras clave (tags) relevantes, separadas estrictamente por comas. Título: "${formData.titulo}". Resumen: "${formData.resumen}". Solo devuelve las palabras, nada más.`;
    
    const result = await callGemini(prompt);
    const cleanResult = result.replace(/\.$/, ''); 
    
    setFormData(prev => ({
      ...prev,
      palabrasClave: cleanResult
    }));
    setIsGeneratingTags(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Re-check validation before sending
    if (!selectedFiles.length) {
      setFileErrors(['Debes seleccionar al menos un archivo PDF.']);
      return;
    }

    const invalid = selectedFiles.filter(f => !f.type || !f.type.includes('pdf'));
    const tooLarge = selectedFiles.filter(f => f.size > MAX_PDF_SIZE);
    if (invalid.length || tooLarge.length) {
      const errs = [];
      if (invalid.length) errs.push(`Los siguientes archivos no son PDF: ${invalid.map(f => f.name).join(', ')}`);
      if (tooLarge.length) errs.push(`Archivos que superan ${ (MAX_PDF_SIZE / (1024*1024)).toFixed(0) }MB: ${tooLarge.map(f => f.name).join(', ')}`);
      setFileErrors(errs);
      setInvalidFiles(invalid);
      setFileTooLarge(tooLarge.length > 0);
      return;
    }

    // USAMOS FORMDATA PARA ENVIAR EL ARCHIVO
    const data = new FormData();
    data.append('titulo', formData.titulo);
    data.append('autores', formData.autores);
    data.append('resumen', formData.resumen);
    data.append('carrera', formData.carrera);
    data.append('tipo', formData.tipo);
    data.append('palabrasClave', formData.palabrasClave);
    // agregar cada archivo como 'files'
    selectedFiles.forEach(f => data.append('files', f));
    // compatibilidad: si solo hay 1 archivo, también añadir 'file'
    if (selectedFiles.length === 1) data.append('file', selectedFiles[0]);
    // agregar video URLs como 'videoUrls' (y nombre legacy 'videoUrl' si solo 1)
    videoUrls.forEach(v => data.append('videoUrls', v));
    if (videoUrls.length === 1) data.append('videoUrl', videoUrls[0]);

    // If parent provided a progress callback handler, UploadForm will pass
    // an onProgress function as the second arg so that upload progress can
    // be tracked. We set local uploading UI state based on progress.
    if (typeof onSubmit === 'function') {
      try {
        setUploading(true);
        setUploadProgress(0);
        setUploadedBytes(0);
        setTotalBytes(selectedFiles.reduce((s, f) => s + (f.size || 0), 0));

        // onSubmit may return a Promise. We pass a progress function
        // that receives loaded and total bytes.
        await onSubmit(data, (loaded, total) => {
          const pct = total ? Math.round((loaded / total) * 100) : 0;
          setUploadProgress(pct);
          setUploadedBytes(loaded);
          setTotalBytes(total || (selectedFiles.reduce((s, f) => s + (f.size || 0), 0)));
        });
      } finally {
        setUploading(false);
        // Keep the progress visible briefly then clear it
        setTimeout(() => {
          setUploadProgress(0);
          setUploadedBytes(0);
          setTotalBytes(0);
        }, 700);
      }
    }
  };

  // Local states for showing progress in the form
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedBytes, setUploadedBytes] = useState(0);
  const [totalBytes, setTotalBytes] = useState(0);

  return (
    <div className="container mx-auto px-4 py-12 max-w-3xl">
      <div className="bg-white rounded-xl shadow-xl overflow-hidden">
        <div className="p-6 text-white flex items-center gap-3" style={{ backgroundColor: color }}>
          <Upload size={24} />
          <div>
            <h2 className="text-xl font-bold">Subir Nuevo Documento</h2>
            <p className="text-blue-200 text-xs">Complete la información requerida para indexar el archivo.</p>
          </div>
        </div>
        
        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          <div className="grid grid-cols-1 gap-6">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Título del Documento</label>
              <input required name="titulo" value={formData.titulo} onChange={handleChange} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 outline-none transition" placeholder="Ej: Implementación de..." />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Autores</label>
                <input required name="autores" value={formData.autores} onChange={handleChange} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-900/20 outline-none" placeholder="Separe con comas..." />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Carrera</label>
                <select name="carrera" value={formData.carrera} onChange={handleChange} className="w-full p-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-900/20 outline-none">
                  <option value="">Seleccione...</option>
                  <option value="Ingeniería en Sistemas">Ingeniería en Sistemas</option>
                  <option value="Ingeniería Civil">Ingeniería Civil</option>
                  <option value="Ingeniería Industrial">Ingeniería Industrial</option>
                  <option value="Ingeniería Petrolera">Ingeniería Petrolera</option>
                  <option value="Ingeniería Bioquímica">Ingeniería Bioquímica</option>
                  <option value="Licenciatura en Administración">Licenciatura en Administración</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Resumen / Abstract</label>
              <textarea required name="resumen" value={formData.resumen} rows="5" onChange={handleChange} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-900/20 outline-none" placeholder="Descripción detallada del contenido..."></textarea>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Tipo de Documento</label>
                <select name="tipo" value={formData.tipo} onChange={handleChange} className="w-full p-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-900/20 outline-none">
                  <option value="Tesis">Tesis</option>
                  <option value="Artículo">Artículo Científico</option>
                  <option value="Reporte Técnico">Reporte Técnico</option>
                  <option value="Residencia Profesional">Residencia Profesional</option>
                  <option value="Libro">Libro</option>
                  <option value="Proyecto">Proyecto</option>
                </select>
              </div>
              <div>
                 <label className="block text-sm font-bold text-gray-700 mb-2 flex justify-between">
                   Palabras Clave
                   <button 
                    type="button" 
                    onClick={handleSuggestTags}
                    disabled={isGeneratingTags}
                    className="text-xs text-purple-600 hover:text-purple-800 flex items-center gap-1 font-normal disabled:opacity-50"
                   >
                     <Sparkles size={12}/> {isGeneratingTags ? "Generando..." : "Sugerir con IA"}
                   </button>
                 </label>
                 <input required name="palabrasClave" value={formData.palabrasClave} onChange={handleChange} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-900/20 outline-none" placeholder="Ej: IA, Software, Tabasco" />
              </div>
            </div>

            {/* INPUT DE ARCHIVO PDF REAL */}
            <div className="bg-gray-50 p-4 rounded-lg border border-dashed border-gray-300">
              <label className="block text-sm font-bold text-gray-700 mb-2">Archivo PDF</label>
              <div className="flex gap-2">
                 <input 
                   required 
                   multiple
                   type="file" 
                   accept="application/pdf"
                   onChange={handleFileChange} 
                   className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-900/20 outline-none bg-white" 
                 />
                 {/* lista de archivos seleccionados */}
                 <div className="ml-2 flex flex-col gap-2 max-w-xs">
                   {selectedFiles.map((f, idx) => (
                     <div key={idx} className="flex items-center justify-between text-xs text-gray-600 bg-white/60 border rounded px-2 py-1">
                       <div className="truncate max-w-[180px]">{f.name} • {formatBytes(f.size)}</div>
                       <div className="flex items-center gap-2">
                         {f.size > MAX_PDF_SIZE && <span className="text-red-600">⚠️</span>}
                         <button type="button" onClick={() => handleRemoveFileAt(idx)} className="text-red-500 hover:text-red-700 p-1 rounded">
                           <X size={14}/>
                         </button>
                       </div>
                     </div>
                   ))}
                 </div>
              </div>
              <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                <Download size={12}/> Tamaño máximo por archivo: 20MB (si la suma supera ~15.5MB se rechazará). Solo PDF.
              </p>
            </div>

           {/* INPUT PARA URL DE VIDEO (opcional) */}
           <div className="mt-3">
              <label className="block text-sm font-bold text-gray-700 mb-2">URL del video (Drive / YouTube) — opcional</label>
             <div className="flex gap-2">
               <input value={newVideoUrl} onChange={(e) => setNewVideoUrl(e.target.value)} placeholder="Ej: https://youtu.be/abcd..." className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-900/20 outline-none" />
               <button type="button" onClick={addVideoUrl} className="px-3 py-2 rounded bg-violet-700 text-white">Agregar</button>
             </div>
             <div className="mt-2 space-y-2">
               {videoUrls.map((v, i) => (
                 <div key={i} className="flex items-center justify-between text-xs text-gray-600 bg-white/60 border rounded px-2 py-1">
                   <a href={v} target="_blank" rel="noreferrer" className="truncate max-w-[220px] hover:underline">{v}</a>
                   <button type="button" onClick={() => removeVideoUrlAt(i)} className="text-red-500 p-1"><X size={12} /></button>
                 </div>
               ))}
             </div>

             <p className="text-xs text-gray-400 mt-2 flex items-center gap-1">
               <Info size={12} className="text-gray-500" />
              Si colocas URLs válidas, se guardarán junto con el documento y se mostrarán cuando el proyecto sea aprobado.
             </p>
           </div>
          </div>

          <div className="flex gap-4 pt-6 border-t">
            <button type="button" onClick={onCancel} className="w-1/3 py-3 rounded-lg text-gray-600 font-bold hover:bg-gray-100 transition">Cancelar</button>
            <div className="w-2/3">
              <button
                type="submit"
                disabled={uploading}
                className="w-full py-3 text-white rounded-lg font-bold shadow-md hover:shadow-lg transition disabled:opacity-60 flex items-center justify-center gap-3"
                style={{ backgroundColor: color }}
              >
                {uploading ? (
                  <>
                    Subiendo... <span className="text-xs font-mono ml-2">{uploadProgress}%</span>
                  </>
                ) : (
                  'Guardar Documento'
                )}
              </button>

              {/* Progress UI */}
              {uploading && (
                <div className="mt-3">
                  <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                    <div className="h-2 bg-blue-700 transition-all" style={{ width: `${uploadProgress}%` }} />
                  </div>
                  <div className="text-xs text-gray-500 mt-1 flex justify-between">
                    <span>{formatBytes(uploadedBytes)}</span>
                    <span>{formatBytes(totalBytes)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

// --- App Principal ---

  const LoginModal = ({ onClose, onSuccess, color = PRIMARY_COLOR }) => {
  const [isRegistering, setIsRegistering] = useState(false); // Estado para alternar modos
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Reiniciar estados al cambiar entre login / registro
  useEffect(() => {
    setError('');
    setLoading(false);
  }, [isRegistering]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Validación extra para registro
      if (isRegistering && password !== confirmPassword) {
        throw new Error('Las contraseñas no coinciden.');
      }

      if (isRegistering) {
        // --- FLUJO DE REGISTRO ---
        const resReg = await fetch('http://localhost:4000/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });

        const dataReg = await resReg.json();
        if (!resReg.ok) {
          throw new Error(dataReg.error || 'Error al registrar usuario');
        }

        // Login automático después del registro
        const resLogin = await fetch('http://localhost:4000/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });

        const dataLogin = await resLogin.json();
        if (!resLogin.ok) {
          throw new Error(
            'Usuario creado, pero error al iniciar sesión automática.'
          );
        }

        onSuccess(dataLogin.token, dataLogin.user);
        onClose();
      } else {
        // --- FLUJO DE LOGIN NORMAL ---
        const res = await fetch('http://localhost:4000/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Error al iniciar sesión');
        }

        onSuccess(data.token, data.user);
        onClose();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleMode = () => {
    setIsRegistering((prev) => !prev);
    setError('');
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-300">
        <div
          className="p-6 text-white text-center relative"
          style={{ backgroundColor: color }}
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 hover:bg-white/20 p-1 rounded-full transition"
          >
            <X size={20} />
          </button>
          <h2 className="text-2xl font-bold mb-1">
            {isRegistering ? 'Crear Cuenta' : 'Iniciar Sesión'}
          </h2>
          <p className="text-blue-200 text-sm">
            {isRegistering
              ? 'Únete al repositorio académico'
              : 'Acceso administrativo y docente'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-5">
          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm border border-red-100 flex items-center gap-2">
              <span className="font-bold">Error:</span> {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              Correo Institucional
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-900/20 outline-none transition"
              placeholder="usuario@itvh.edu.mx"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              Contraseña
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-900/20 outline-none transition"
              placeholder="••••••••"
              minLength={6}
            />
          </div>

          {isRegistering && (
            <div className="animate-in fade-in slide-in-from-top-2 duration-300">
              <label className="block text-sm font-bold text-gray-700 mb-2">
                Confirmar Contraseña
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-900/20 outline-none transition"
                placeholder="••••••••"
                minLength={6}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 text-white rounded-lg font-bold shadow-md hover:shadow-lg transition disabled:opacity-70 flex justify-center items-center gap-2 mt-4"
            style={{ backgroundColor: color }}
          >
            {loading
              ? isRegistering
                ? 'Registrando...'
                : 'Entrando...'
              : isRegistering
              ? 'Registrarse'
              : 'Acceder al Sistema'}
          </button>

          <div className="text-center pt-2 border-t border-gray-100 mt-4">
            <p className="text-sm text-gray-600">
              {isRegistering
                ? '¿Ya tienes una cuenta? '
                : '¿No tienes una cuenta? '}
              <button
                type="button"
                onClick={toggleMode}
                className="font-bold text-blue-800 hover:underline focus:outline-none"
              >
                {isRegistering ? 'Inicia sesión' : 'Crea una'}
              </button>
            </p>
          </div>
        </form>
      </div>
    </div>
  );
};





export default function App() {
  const [view, setView] = useState('home'); 
  const [documents, setDocuments] = useState(INITIAL_DATA); // resultados actuales
  const [allDocuments, setAllDocuments] = useState([]); // catálogo completo para contadores/home
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [filterType, setFilterType] = useState('Todos');
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [errorDocs, setErrorDocs] = useState<string | null>(null);
  const [authToken, setAuthToken] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [showLogin, setShowLogin] = useState(false);
  const [backView, setBackView] = useState('results');
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });

  const notify = (message, type = 'info') => {
    setToast({ show: true, message, type });
    clearTimeout((notify)._t);
    (notify)._t = setTimeout(() => setToast((t) => ({ ...t, show: false })), 3200);
  };

useEffect(() => {
  const saved = localStorage.getItem('itvh_auth');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.token && parsed.user) {
          setAuthToken(parsed.token);
          setCurrentUser(parsed.user);
        }
      } catch (e) {
        console.error('Error leyendo auth de localStorage', e);
      }
    }
  }, []);

// carga reutilizable de documentos (se usa en efecto y en callbacks admin)
const loadDocuments = async () => {
    try {
      setLoadingDocs(true);
      setErrorDocs(null);

      const params = new URLSearchParams();
      if (searchQuery) params.set('q', searchQuery);
      if (filterType && filterType !== 'Todos') params.set('tipo', filterType);

      const res = await fetch(
        `${API_URL}${params.toString() ? `?${params.toString()}` : ''}`
      );
      if (!res.ok) throw new Error('Error al cargar documentos');
      const data = await res.json();
      setDocuments(data);
    } catch (err) {
      console.error(err);
      setErrorDocs('No se pudieron cargar los documentos del servidor.');
    } finally {
      setLoadingDocs(false);
    }
  };

// carga full sin filtros para Home/contadores
const loadAllDocuments = async () => {
  try {
    const res = await fetch(`${API_URL}`);
    if (!res.ok) throw new Error('Error al cargar catálogo completo');
    const data = await res.json();
    setAllDocuments(data);
  } catch (e) {
    console.error(e);
  }
};

useEffect(() => {
  loadDocuments();
}, [searchQuery, filterType]);

// cargar catálogo completo al iniciar
useEffect(() => {
  loadAllDocuments();
}, []);


  const handleSearch = (query) => {
    setSearchQuery(query);
    setView('results');
  };

    const handleLoginSuccess = (token, user) => {
    setAuthToken(token);
    setCurrentUser(user);
    localStorage.setItem('itvh_auth', JSON.stringify({ token, user }));
    setShowLogin(false);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setCurrentUser(null);
    localStorage.removeItem('itvh_auth');
  };


  const handleViewDetail = (doc) => {
    setSelectedDoc(doc);
    setBackView('results');
    setView('detail');
    window.scrollTo(0,0);
  };

    const handleAddDocument = async (formData, onProgress) => { // Recibe formData directamente
    if (!authToken) {
      notify('Debes iniciar sesión para subir un documento.', 'warning');
      setShowLogin(true);
      return;
    }

    try {
      // If caller passes an onProgress function, use XHR so we can report
      // upload progress; otherwise fallback to fetch.
      let res;
      if (typeof onProgress === 'function') {
        // Use XMLHttpRequest to track upload progress
        res = await new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', API_URL, true);
          xhr.setRequestHeader('Authorization', `Bearer ${authToken}`);

          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) onProgress(event.loaded, event.total);
          };

          xhr.onreadystatechange = () => {
            if (xhr.readyState === 4) {
              // parse response
              try {
                const json = JSON.parse(xhr.responseText || '{}');
                if (xhr.status >= 200 && xhr.status < 300) {
                  resolve({ ok: true, json });
                } else {
                  resolve({ ok: false, json });
                }
              } catch (e) {
                reject(e);
              }
            }
          };

          xhr.onerror = () => reject(new Error('Network error'));
          xhr.send(formData);
        });
      } else {
        res = await fetch(API_URL, {
          method: 'POST',
          headers: {
            // IMPORTANTE: NO poner 'Content-Type': 'application/json'
            // El navegador detectará automáticamente que es un archivo multipart
            Authorization: `Bearer ${authToken}`,
          },
          body: formData, // Enviamos el objeto FormData
        }).then(async (r) => ({ ok: r.ok, json: await r.json().catch(() => ({})) }));
      }
      // Nota: formData debe contener "videoUrl" si se proporcionó.
        if (!res.ok) {
          const err = res.json || {};
          console.error('Error al guardar documento:', err);
          const msg = err.error || err.message || `Error HTTP ${err.status || 'desconocido'} al subir.`;
          if (notify) notify(`Falló la subida: ${msg}`, 'error');
          return;
        }

      const created = res.json || {};

      // Si el documento se subió, el backend lo marca inicialmente como 'pendiente'.
      // No lo agregamos inmediatamente a la lista pública (recientes) para evitar
      // que los contadores de "Recientes" incluyan documentos aún no aprobados.
      if (created.status === 'aprobado') {
        setDocuments((prev) => [created, ...prev]);
      } else {
        // Feedback: aparecerá tras aprobación del admin
        if (notify) notify('Documento subido con exito, a la espera de aprobacion', 'success');
      }

      // Recargamos los documentos aprobados desde el servidor para actualizar contadores
      loadDocuments();
      loadAllDocuments();

      setView('results');
      setFilterType('Todos');
      setSearchQuery('');
    } catch (err) {
      console.error(err);
      if (notify) notify('Error de red al guardar el documento.', 'error');
    }
  };


      const handleDelete = async (id) => {
      if (!authToken || !currentUser || currentUser.role !== 'admin') {
        notify('Solo un administrador puede eliminar documentos.', 'warning');
        return;
      }

  if (!confirm('¿Estás seguro de eliminar este documento del repositorio?')) {
    return;
  }

  try {
    const res = await fetch(`${API_URL}/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      console.error('Error al eliminar documento:', err);
      notify('Error al eliminar el documento en el servidor.', 'error');
      return;
    }

    setDocuments((prev) =>
      prev.filter((d) => d._id !== id && d.id !== id)
    );
    setView('results');
  } catch (err) {
    console.error(err);
    notify('Error de red al eliminar el documento.', 'error');
  }
};

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans selection:bg-blue-200">
      <Header
        setView={setView}
        currentUser={currentUser}
        onLoginClick={() => setShowLogin(true)}
        onLogoutClick={handleLogout}
        setFilterType={setFilterType}
        setSearchQuery={setSearchQuery}
      />
      {/* VISTA: HOME */}
      {view === 'home' && (
        <main className="flex flex-col items-center justify-center min-h-[85vh] px-4 bg-gradient-to-b from-white to-slate-100">
          <div className="w-full max-w-4xl text-center mb-12 animate-in fade-in zoom-in duration-500">
            <div className="mx-auto mb-6">
              <img
                src="/tecnm.png"
                alt="Tecnológico Nacional de México"
                className="h-20 md:h-24 object-contain mx-auto"
                onError={(e) => {
                  // fallback al monograma si no existe el archivo en /public
                  e.currentTarget.style.display = 'none';
                  const fallback = document.getElementById('logo-fallback');
                  if (fallback) fallback.style.display = 'flex';
                }}
              />
              <div id="logo-fallback" className="mx-auto w-24 h-24 rounded-full flex items-center justify-center shadow-xl text-white text-5xl font-serif font-bold" style={{backgroundColor: PRIMARY_COLOR, display: 'none'}}>
                ITVH
              </div>
            </div>
            <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 mb-6 tracking-tight">
              Repositorio Académico Institucional
            </h1>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto font-light leading-relaxed">
              Plataforma digital potenciada con <span className="text-purple-600 font-bold flex-inline items-center gap-1">IA <Sparkles size={16} className="inline"/></span> para la gestión, preservación y difusión de la producción científica y académica del <span className="font-semibold text-gray-900">Instituto Tecnológico de Villahermosa</span>.
            </p>
          </div>
          
          <div className="w-full max-w-3xl mb-16 animate-in slide-in-from-bottom-8 duration-700">
             <SearchBar onSearch={handleSearch} />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-6 w-full max-w-6xl animate-in slide-in-from-bottom-10 duration-1000">
            {[
              { 
                label: "Tesis", 
                tipo: "Tesis", 
                count: allDocuments.filter(d => d.tipo === 'Tesis').length, 
                icon: <GraduationCap size={28} className="mb-2 text-indigo-600"/> 
              },
              { 
                label: "Artículos", 
                tipo: "Artículo",
                count: allDocuments.filter(d => d.tipo === 'Artículo').length, 
                icon: <FileText size={28} className="mb-2 text-emerald-600"/> 
              },
              { 
                label: "Reportes", 
                tipo: "Reporte Técnico",
                count: allDocuments.filter(d => d.tipo === 'Reporte Técnico').length, 
                icon: <Filter size={28} className="mb-2 text-amber-600"/> 
              },
              { 
                label: "Proyectos",
                tipo: "Proyecto",
                count: allDocuments.filter(d => d.tipo === 'Proyecto').length,
                icon: <Menu size={28} className="mb-2 text-violet-600" />
              },
              { 
                label: "Residencias", 
                tipo: "Residencia Profesional",
                count: allDocuments.filter(d => d.tipo === 'Residencia Profesional').length,
                icon: <User size={28} className="mb-2 text-rose-600" />
              },
              { 
                label: "Recientes", 
                tipo: "Todos", 
                count: allDocuments.length, 
                icon: <Calendar size={28} className="mb-2 text-blue-600"/> 
              },
            ].map((stat, i) => (
              <button 
                key={i} 
                onClick={() => {
                  setFilterType(stat.tipo); 
                  setView('results');
                }}
                className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 hover:shadow-lg hover:-translate-y-1 transition flex flex-col items-center justify-center group"
              >
                <div className="group-hover:scale-110 transition duration-300">{stat.icon}</div>
                <div className="font-bold text-3xl text-gray-800 my-1">{stat.count}</div>
                <div className="text-sm font-medium text-gray-500 uppercase tracking-wide">{stat.label}</div>
              </button>
            ))}
          </div>
        </main>
      )}

      {/* VISTA: RESULTADOS */}
      {view === 'results' && (
        <div className="container mx-auto px-4 py-8 flex flex-col lg:flex-row gap-8 min-h-screen">
          <aside className="w-full lg:w-1/4">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 sticky top-24">
              <h3 className="font-bold text-gray-900 mb-6 flex items-center gap-2 pb-4 border-b">
                <Filter size={18} /> Filtros de Búsqueda
              </h3>
              
              <div className="mb-6">
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-4">Tipo de Documento</h4>
                <div className="space-y-3">
                  {['Todos', 'Tesis', 'Artículo', 'Reporte Técnico', 'Residencia Profesional', 'Proyecto'].map(type => (
                    <label key={type} className="flex items-center space-x-3 cursor-pointer group">
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition ${filterType === type ? 'border-blue-800 bg-blue-800' : 'border-gray-300 group-hover:border-blue-400'}`}>
                        {filterType === type && <div className="w-2 h-2 bg-white rounded-full" />}
                      </div>
                      <input 
                        type="radio" 
                        name="docType" 
                        checked={filterType === type} 
                        onChange={() => setFilterType(type)}
                        className="hidden"
                      />
                      <span className={`text-sm ${filterType === type ? 'text-blue-900 font-bold' : 'text-gray-600 group-hover:text-blue-700'}`}>{type}</span>
                    </label>
                  ))}
                </div>
                {/* (Eliminado resumen de archivos fuera del formulario de subida) */}
              </div>

               <div className="p-4 bg-blue-50 rounded-lg border border-blue-100">
                  <p className="text-xs text-blue-800 leading-relaxed">
                    <strong>Tip:</strong> Utiliza palabras clave específicas como "Petróleo" o "Sistemas" para filtrar mejor los resultados.
                  </p>
               </div>
            </div>
          </aside>

          <div className="w-full lg:w-3/4">
            <div className="mb-8">
              <SearchBar onSearch={handleSearch} initialQuery={searchQuery} />
            </div>
            
            <div className="flex justify-between items-center mb-6">
              <h2 className="font-bold text-xl text-gray-800">Resultados</h2>
              <span className="text-sm text-gray-500 bg-white px-3 py-1 rounded-full border shadow-sm">
                {documents.filter(doc => (filterType === 'Todos' || doc.tipo === filterType) && (searchQuery ? (doc.titulo.toLowerCase().includes(searchQuery.toLowerCase()) || doc.autores.join(', ').toLowerCase().includes(searchQuery.toLowerCase())) : true)).length} documentos encontrados
              </span>
            </div>

            {documents.length > 0 ? (
              <div className="space-y-4">
                {documents.filter(doc => (filterType === 'Todos' || doc.tipo === filterType) && (searchQuery ? (doc.titulo.toLowerCase().includes(searchQuery.toLowerCase()) || doc.autores.join(', ').toLowerCase().includes(searchQuery.toLowerCase())) : true)).map(doc => (
                  <DocumentCard
                    key={doc._id || doc.id}
                    doc={doc}
                    onViewDetail={handleViewDetail}
                    color={PRIMARY_COLOR}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-20 bg-white rounded-xl border border-dashed border-gray-300">
                <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Search size={32} className="text-gray-400" />
                </div>
                <h3 className="text-lg font-bold text-gray-900">Sin resultados</h3>
                <p className="text-gray-500 max-w-sm mx-auto mt-2">No encontramos documentos que coincidan con tu búsqueda. Intenta simplificar los términos o limpia los filtros.</p>
                <button onClick={() => {setSearchQuery(''); setFilterType('Todos');}} className="mt-6 text-blue-800 font-bold hover:underline">
                  Ver todo el catálogo
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VISTA: DETALLE */}
      {view === 'detail' && (
        <DetailView doc={selectedDoc} onBack={() => setView(backView)} onDelete={handleDelete} color={PRIMARY_COLOR} canDownload={!!currentUser} onRequireLogin={() => setShowLogin(true)} notify={notify} />
      )}

      {/* VISTA: UPLOAD */}
      {view === 'upload' && (
        <UploadForm onSubmit={handleAddDocument} onCancel={() => setView('home')} color={PRIMARY_COLOR} notify={notify} />
      )}

      {/* VISTA: ADMIN */}
      {view === 'admin' && currentUser?.role === 'admin' && (
        <AdminPanel
          authToken={authToken}
          onBack={() => setView('home')}
          onPreview={(doc) => { setSelectedDoc(doc); setBackView('admin'); setView('detail'); window.scrollTo(0,0); }}
          notify={notify}
          onStatusChange={async (id, status) => {
            // mantener comportamiento anterior: recargar o insertar aprobado
            if (status === 'aprobado') {
              try {
                const res = await fetch(`${API_URL}/${id}`);
                if (res.ok) {
                  const doc = await res.json();
                  setDocuments(prev => [doc, ...prev.filter(d => d._id !== (doc._id || doc.id) && d.id !== (doc._id || doc.id))]);
                  loadAllDocuments();
                  return;
                }
              } catch (e) {
                console.error(e);
              }
            }
            loadDocuments();
            loadAllDocuments();
          }}
        />
      )}

      {/* VISTA: CAJITA (mis documentos) */}
      {view === 'my' && currentUser && (
        <MyDocuments
          authToken={authToken}
          onBack={() => setView('home')}
          onPreview={(doc) => { setSelectedDoc(doc); setBackView('my'); setView('detail'); window.scrollTo(0,0); }}
          color={PRIMARY_COLOR}
        />
      )}

      {/* Toast notifications */}
      {toast.show && (
        <div className="fixed top-4 right-4 z-[100]">
          <div className={`px-4 py-3 rounded-lg shadow-lg border text-sm text-white ${
            toast.type === 'success' ? 'bg-emerald-600 border-emerald-700' :
            toast.type === 'error' ? 'bg-red-600 border-red-700' :
            toast.type === 'warning' ? 'bg-amber-500 border-amber-600' :
            'bg-slate-800 border-slate-900'
          }`}>
            {toast.message}
          </div>
        </div>
      )}

      {/* Modal de Login */}
      {showLogin && (
        <LoginModal
          onClose={() => setShowLogin(false)}
          onSuccess={handleLoginSuccess}
          color={PRIMARY_COLOR}
        />
      )}

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 py-12 mt-auto">
        <div className="container mx-auto px-4 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
           <div>
             <div className="text-white font-bold text-lg mb-4 flex items-center gap-2">
                <span className="w-8 h-8 bg-slate-700 rounded flex items-center justify-center">H</span> ITVH
             </div>
             <p>Carretera Villahermosa - Frontera Km. 3.5, Ciudad Industrial, Villahermosa, Tabasco.</p>
           </div>
           <div>
             <h4 className="text-white font-bold mb-4">Enlaces Rápidos</h4>
             <ul className="space-y-2">
               <li><a href="#" className="hover:text-white">Sitio Oficial ITVH</a></li>
               <li><a href="#" className="hover:text-white">Biblioteca Virtual</a></li>
               <li><a href="#" className="hover:text-white">Aviso de Privacidad</a></li>
             </ul>
           </div>
           <div>
             <h4 className="text-white font-bold mb-4">Soporte</h4>
             <p>Para reportar problemas o solicitar acceso de subida, contacte al departamento de sistemas.</p>
             <p className="mt-2 text-slate-500">v1.1.0 - IA Enabled</p>
           </div>
        </div>
      </footer>
    </div>
  );
};
