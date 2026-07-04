import React, { useState, useRef } from 'react';
import type { Annotation } from '../types';
import { 
  FileText, 
  Upload, 
  Trash2, 
  Square, 
  Circle, 
  ArrowUpRight, 
  Cloud, 
  Type, 
  Edit3, 
  BookOpen
} from 'lucide-react';

interface SidebarProps {
  onFileUpload: (file: File) => void;
  onLoadSamplePDF: (url: string) => void;
  annotations: Annotation[];
  selectedAnnotationId: string | null;
  onDeleteAnnotation: (id: string) => void;
  onScrollToAnnotation: (pageNumber: number, id: string) => void;
  numPages: number;
  activePage: number;
  onPageChange: (page: number) => void;
  pageDimensions: Array<{ width: number; height: number }>;
}

export const SAMPLE_FILES = [
  {
    name: 'TraceMonkey JS Engine Paper',
    url: 'https://raw.githubusercontent.com/mozilla/pdf.js/ba2edeae/web/compressed.tracemonkey-pldi-09.pdf',
    size: '1.0 MB (14 pages)',
  },
  {
    name: 'Standard A4 Test Document',
    url: 'https://raw.githubusercontent.com/wkhtmltopdf/wkhtmltopdf/master/tests/pdf/500words.pdf',
    size: '22 KB (1 page)',
  }
];

export const Sidebar: React.FC<SidebarProps> = ({
  onFileUpload,
  onLoadSamplePDF,
  annotations,
  selectedAnnotationId,
  onDeleteAnnotation,
  onScrollToAnnotation,
  numPages,
  activePage,
  onPageChange,
  pageDimensions,
}) => {
  const [activeTab, setActiveTab] = useState<'document' | 'annotations'>('document');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFileUpload(e.target.files[0]);
    }
  };

  const getAnnotationIcon = (type: string) => {
    switch (type) {
      case 'rect': return <Square size={14} style={{ color: '#ef4444' }} />;
      case 'oval': return <Circle size={14} style={{ color: '#3b82f6' }} />;
      case 'arrow': return <ArrowUpRight size={14} style={{ color: '#10b981' }} />;
      case 'cloud': return <Cloud size={14} style={{ color: '#8b5cf6' }} />;
      case 'text': return <Type size={14} style={{ color: '#eab308' }} />;
      case 'ink': return <Edit3 size={14} style={{ color: '#f97316' }} />;
      default: return <FileText size={14} />;
    }
  };

  const getAnnotationLabel = (ann: Annotation) => {
    switch (ann.type) {
      case 'text':
        return (ann as any).text ? `Text: "${(ann as any).text}"` : 'Empty Text Note';
      case 'rect': return 'Rectangle';
      case 'oval': return 'Oval';
      case 'arrow': return 'Arrow';
      case 'cloud': return 'Cloud Shape';
      case 'ink': return 'Pen Sketch';
      default: return 'Annotation';
    }
  };

  return (
    <div className="app-sidebar">
      {/* Sidebar Header */}
      <div className="sidebar-header">
        <div className="sidebar-title">
          <BookOpen size={20} style={{ color: 'var(--accent-color)' }} />
          <span>WebPDF-Viewer</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="sidebar-tabs">
        <button
          className={`sidebar-tab ${activeTab === 'document' ? 'active' : ''}`}
          onClick={() => setActiveTab('document')}
        >
          Document
        </button>
        <button
          className={`sidebar-tab ${activeTab === 'annotations' ? 'active' : ''}`}
          onClick={() => setActiveTab('annotations')}
        >
          Annotations ({annotations.length})
        </button>
      </div>

      {/* Sidebar Content */}
      <div className="sidebar-content">
        {activeTab === 'document' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* File Upload zone */}
            <div>
              <input
                type="file"
                ref={fileInputRef}
                style={{ display: 'none' }}
                accept="application/pdf"
                onChange={handleFileChange}
              />
              <div 
                className="upload-zone"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="upload-icon" />
                <div className="upload-text">Upload PDF</div>
                <div className="upload-subtext">Drag & drop or browse files</div>
              </div>
            </div>

            Sample PDF lists
            <div>
              <h4 style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '8px', fontWeight: '600' }}>
                Sample Files
              </h4>
              <div className="sample-pdfs-list">
                {SAMPLE_FILES.map((sample) => (
                  <div
                    key={sample.name}
                    className="sample-pdf-card"
                    onClick={() => onLoadSamplePDF(sample.url)}
                  >
                    <FileText className="sample-pdf-icon" />
                    <div className="sample-pdf-info">
                      <div className="sample-pdf-name">{sample.name}</div>
                      <div className="sample-pdf-size">{sample.size}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Page navigation list (thumbnails) */}
            {numPages > 0 && (
              <div>
                <h4 style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '10px', fontWeight: '600' }}>
                  Page Thumbnails
                </h4>
                <div className="thumbnails-grid">
                  {Array.from({ length: numPages }, (_, index) => {
                    const pageNum = index + 1;
                    const dims = pageDimensions[index];
                    const ratio = dims ? dims.width / dims.height : 0.707;
                    
                    return (
                      <div
                        key={pageNum}
                        className={`thumbnail-item ${activePage === pageNum ? 'active' : ''}`}
                        onClick={() => onPageChange(pageNum)}
                      >
                        <div 
                          className="thumbnail-canvas-placeholder" 
                          style={{ aspectRatio: ratio }}
                        >
                          <FileText size={24} style={{ color: 'var(--text-muted)' }} />
                        </div>
                        <span className="thumbnail-number">Page {pageNum}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'annotations' && (
          <div className="annotations-list">
            {annotations.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '20px 0', fontSize: '13px' }}>
                No annotations added yet
              </div>
            ) : (
              annotations.map((ann) => (
                <div
                  key={ann.id}
                  className={`annotation-item-row ${selectedAnnotationId === ann.id ? 'selected' : ''}`}
                  onClick={() => onScrollToAnnotation(ann.pageNumber, ann.id)}
                >
                  <div className="annotation-item-info">
                    {getAnnotationIcon(ann.type)}
                    <div>
                      <div className="annotation-item-text">{getAnnotationLabel(ann)}</div>
                      <div className="annotation-item-page">Page {ann.pageNumber}</div>
                    </div>
                  </div>
                  <button
                    className="btn-delete-annotation"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteAnnotation(ann.id);
                    }}
                    title="Delete Annotation"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

