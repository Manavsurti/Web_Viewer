import { useState, useEffect } from 'react';
import type { Annotation, ToolType, PDFPageDimensions } from './types';
import { useHistory } from './hooks/useHistory';
import { Toolbar } from './components/Toolbar';
import { Sidebar, SAMPLE_FILES } from './components/Sidebar';
import { StylePanel } from './components/StylePanel';
import { PDFViewer } from './components/PDFViewer';
import { HelpCircle, X, FileText, Keyboard } from 'lucide-react';

export default function App() {
  const [file, setFile] = useState<File | string | null>(null);
  const [zoom, setZoom] = useState(1.0);
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const [activePage, setActivePage] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [pageDimensions, setPageDimensions] = useState<PDFPageDimensions[]>([]);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  // Default drawing styles
  const [drawingStyle, setDrawingStyle] = useState({
    strokeColor: '#ef4444', // Red
    strokeWidth: 2,
    fillColor: 'rgba(239, 68, 68, 0.15)', // Translucent red
    opacity: 1.0,
  });

  // Manage annotations with undo/redo history
  const {
    state: annotations,
    set: setAnnotations,
    undo,
    redo,
    reset: resetAnnotations,
    canUndo,
    canRedo,
  } = useHistory([]);

  const selectedAnnotation = annotations.find((ann) => ann.id === selectedAnnotationId) || null;

  // File loading actions
  const handleFileUpload = (uploadedFile: File) => {
    setFile(uploadedFile);
    resetAnnotations([]);
    setSelectedAnnotationId(null);
  };

  const handleLoadSamplePDF = (url: string) => {
    setFile(url);
    resetAnnotations([]);
    setSelectedAnnotationId(null);
  };

  // Annotation actions
  const handleAddAnnotation = (ann: Annotation) => {
    setAnnotations([...annotations, ann]);
    setSelectedAnnotationId(ann.id);
  };

  const handleUpdateAnnotation = (updatedAnn: Annotation) => {
    const updated = annotations.map((ann) => (ann.id === updatedAnn.id ? updatedAnn : ann));
    setAnnotations(updated);
  };

  const handleDeleteAnnotation = (id: string) => {
    const filtered = annotations.filter((ann) => ann.id !== id);
    setAnnotations(filtered);
    if (selectedAnnotationId === id) {
      setSelectedAnnotationId(null);
    }
  };

  const handleScrollToAnnotation = (pageNumber: number, id: string) => {
    const element = document.getElementById(`pdf-page-${pageNumber}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    setActivePage(pageNumber);
    setSelectedAnnotationId(id);
  };

  // Keyboard Shortcuts Handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. Check if user is typing in a textarea or input
      const activeEl = document.activeElement;
      const isTyping = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA');
      if (isTyping) return;

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const ctrlKey = isMac ? e.metaKey : e.ctrlKey;

      // Undo / Redo
      if (ctrlKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if (ctrlKey && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }

      // Delete selected annotation
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedAnnotationId) {
        e.preventDefault();
        handleDeleteAnnotation(selectedAnnotationId);
      }

      // Esc: Reset tool to selection and deselect annotation
      if (e.key === 'Escape') {
        e.preventDefault();
        setActiveTool('select');
        setSelectedAnnotationId(null);
      }

      // Tool selection shortcuts
      if (e.key.toLowerCase() === 'v') {
        setActiveTool('select');
      } else if (e.key.toLowerCase() === 'h') {
        setActiveTool('pan');
      } else if (e.key.toLowerCase() === 'r') {
        setActiveTool('rect');
      } else if (e.key.toLowerCase() === 'o') {
        setActiveTool('oval');
      } else if (e.key.toLowerCase() === 'a') {
        setActiveTool('arrow');
      } else if (e.key.toLowerCase() === 'c') {
        setActiveTool('cloud');
      } else if (e.key.toLowerCase() === 't') {
        setActiveTool('text');
      } else if (e.key.toLowerCase() === 'p') {
        setActiveTool('ink');
      }

      // Zoom Shortcuts
      if (ctrlKey && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setZoom((prev) => Math.min(5.0, prev + 0.15));
      } else if (ctrlKey && (e.key === '-' || e.key === '_')) {
        e.preventDefault();
        setZoom((prev) => Math.max(0.5, prev - 0.15));
      }

      // Nudging selected annotation using Arrow Keys
      if (selectedAnnotation) {
        const isArrowKey = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key);
        if (isArrowKey) {
          e.preventDefault();
          const speed = e.shiftKey ? 10 : 1; // 10px if shift, 1px default
          let dx = 0;
          let dy = 0;

          if (e.key === 'ArrowUp') dy = -speed;
          if (e.key === 'ArrowDown') dy = speed;
          if (e.key === 'ArrowLeft') dx = -speed;
          if (e.key === 'ArrowRight') dx = speed;

          const updated = { ...selectedAnnotation };

          if (updated.type === 'arrow') {
            const arr = updated as any;
            arr.startX += dx;
            arr.startY += dy;
            arr.endX += dx;
            arr.endY += dy;
          } else if (updated.type === 'ink') {
            const ink = updated as any;
            ink.points = ink.points.map((p: any) => ({ x: p.x + dx, y: p.y + dy }));
          } else {
            const shp = updated as any;
            shp.x += dx;
            shp.y += dy;
          }

          handleUpdateAnnotation(updated);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [annotations, selectedAnnotationId, selectedAnnotation, undo, redo]);

  // Export Annotations JSON
  const handleExportJSON = () => {
    if (annotations.length === 0) {
      alert('No annotations to export!');
      return;
    }
    const dataStr = JSON.stringify(annotations, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `annotations-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Print Document Trigger
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="app-container">
      {/* Print Styles Injection */}
      <style>{`
        @media print {
          body, html, #root, .app-container {
            background: #ffffff !important;
            color: #000000 !important;
            height: auto !important;
            overflow: visible !important;
          }
          .app-toolbar, .app-sidebar, .style-panel, .shortcuts-help-btn {
            display: none !important;
          }
          .workspace-container {
            display: block !important;
            height: auto !important;
            overflow: visible !important;
          }
          .canvas-viewport {
            display: block !important;
            padding: 0 !important;
            overflow: visible !important;
            background: none !important;
            height: auto !important;
          }
          .pdf-document-container {
            display: block !important;
            gap: 0 !important;
            transform: none !important;
            width: 100% !important;
          }
          .pdf-page-wrapper {
            page-break-after: always;
            break-after: page;
            box-shadow: none !important;
            border: none !important;
            margin: 0 !important;
            width: 100% !important;
            height: auto !important;
          }
        }
      `}</style>

      {/* Top Toolbar */}
      <Toolbar
        activeTool={activeTool}
        setActiveTool={setActiveTool}
        zoom={zoom}
        setZoom={setZoom}
        activePage={activePage}
        numPages={numPages}
        onPageChange={(page) => {
          const element = document.getElementById(`pdf-page-${page}`);
          if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
          setActivePage(page);
        }}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undo}
        onRedo={redo}
        onExportJSON={handleExportJSON}
        onPrint={handlePrint}
      />

      {/* Main Workspace Area */}
      <div className="workspace-container">
        {/* Left Sidebar */}
        <Sidebar
          onFileUpload={handleFileUpload}
          onLoadSamplePDF={handleLoadSamplePDF}
          annotations={annotations}
          selectedAnnotationId={selectedAnnotationId}
          onDeleteAnnotation={handleDeleteAnnotation}
          onScrollToAnnotation={handleScrollToAnnotation}
          numPages={numPages}
          activePage={activePage}
          onPageChange={(page) => {
            const element = document.getElementById(`pdf-page-${page}`);
            if (element) {
              element.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            setActivePage(page);
          }}
          pageDimensions={pageDimensions}
        />

        {/* Center Viewer Canvas Workspace */}
        {file ? (
          <PDFViewer
            file={file}
            zoom={zoom}
            setZoom={setZoom}
            activeTool={activeTool}
            annotations={annotations}
            selectedAnnotationId={selectedAnnotationId}
            onSelectAnnotation={setSelectedAnnotationId}
            onUpdateAnnotation={handleUpdateAnnotation}
            onAddAnnotation={handleAddAnnotation}
            drawingStyle={drawingStyle}
            activePage={activePage}
            setActivePage={setActivePage}
            setNumPages={setNumPages}
            setPageDimensions={setPageDimensions}
            pageDimensions={pageDimensions}
          />
        ) : (
          /* Welcome Landing screen when no PDF is loaded */
          <div style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            backgroundColor: '#0b0f19',
            padding: '40px',
            color: 'var(--text-primary)',
            gap: '30px'
          }}>
            <div style={{ textAlign: 'center', maxWidth: '500px' }}>
              <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '32px', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '12px' }}>
                Welcome to WebPDF-Viewer
              </h1>
              <p style={{ color: 'var(--text-secondary)', fontSize: '15px', lineHeight: '1.5' }}>
                A premium, frontend-only PDF editor and annotation platform. Add shapes, texts, notes, and sketches to your PDF files securely inside your browser.
              </p>
            </div>

            {/* Quick Import options on Landing Screen */}
            <div style={{ display: 'flex', gap: '20px', width: '100%', maxWidth: '640px' }}>
              <div 
                className="upload-zone" 
                style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '180px', margin: 0 }}
                onClick={() => {
                  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
                  input?.click();
                }}
              >
                <FileText size={36} style={{ color: 'var(--accent-color)', marginBottom: '12px' }} />
                <div className="upload-text" style={{ fontSize: '15px' }}>Open Local File</div>
                <div className="upload-subtext">Click here to upload your PDF</div>
              </div>

              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)' }}>Or Load Sample Document:</div>
                {SAMPLE_FILES.map((sample) => (
                  <div
                    key={sample.name}
                    className="sample-pdf-card"
                    style={{ padding: '12px 16px' }}
                    onClick={() => handleLoadSamplePDF(sample.url)}
                  >
                    <FileText size={20} style={{ color: '#ef4444' }} />
                    <div>
                      <div className="sample-pdf-name">{sample.name}</div>
                      <div className="sample-pdf-size">{sample.size}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
            <button 
              className="btn-tool" 
              style={{ gap: '6px', color: 'var(--text-secondary)' }}
              onClick={() => setIsHelpOpen(true)}
            >
              <Keyboard size={16} />
              Keyboard Shortcuts Guide
            </button>
          </div>
        )}

        {/* Right Style Editor Panel */}
        <StylePanel
          selectedAnnotation={selectedAnnotation}
          drawingStyle={drawingStyle}
          onUpdateDrawingStyle={setDrawingStyle}
          onUpdateAnnotation={handleUpdateAnnotation}
          onDeleteAnnotation={handleDeleteAnnotation}
        />
      </div>

      {/* Floating Keyboard Shortcuts Trigger Button */}
      <button 
        className="shortcuts-help-btn"
        onClick={() => setIsHelpOpen(true)}
        title="Keyboard Shortcuts Help"
      >
        <HelpCircle size={20} />
      </button>

      {/* Keyboard Shortcuts Modal */}
      {isHelpOpen && (
        <div className="modal-backdrop" onClick={() => setIsHelpOpen(false)}>
          <div className="modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">Keyboard Shortcuts Guide</div>
              <button className="modal-close-btn" onClick={() => setIsHelpOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div className="shortcuts-grid">
                <div className="shortcut-key-combo">
                  <span className="shortcut-key">V</span>
                </div>
                <div className="shortcut-desc">Select Pointer Tool</div>
                
                <div className="shortcut-key-combo">
                  <span className="shortcut-key">H</span>
                </div>
                <div className="shortcut-desc">Hand Tool (Panning)</div>
                
                <div className="shortcut-key-combo">
                  <span className="shortcut-key">R</span>
                </div>
                <div className="shortcut-desc">Rectangle Shape Tool</div>
                
                <div className="shortcut-key-combo">
                  <span className="shortcut-key">O</span>
                </div>
                <div className="shortcut-desc">Oval Shape Tool</div>
                
                <div className="shortcut-key-combo">
                  <span className="shortcut-key">A</span>
                </div>
                <div className="shortcut-desc">Arrow Shape Tool</div>

                <div className="shortcut-key-combo">
                  <span className="shortcut-key">C</span>
                </div>
                <div className="shortcut-desc">Cloud Shape Tool</div>
                
                <div className="shortcut-key-combo">
                  <span className="shortcut-key">T</span>
                </div>
                <div className="shortcut-desc">Text Note Box Tool</div>
                
                <div className="shortcut-key-combo">
                  <span className="shortcut-key">P</span>
                </div>
                <div className="shortcut-desc">Pen Tool (Freehand sketching)</div>
                
                <div className="shortcut-key-combo">
                  <span className="shortcut-key">Ctrl</span>
                  <span>+</span>
                  <span className="shortcut-key">Z</span>
                </div>
                <div className="shortcut-desc">Undo annotation change</div>
                
                <div className="shortcut-key-combo">
                  <span className="shortcut-key">Ctrl</span>
                  <span>+</span>
                  <span className="shortcut-key">Y</span>
                </div>
                <div className="shortcut-desc">Redo annotation change</div>
                
                <div className="shortcut-key-combo">
                  <span className="shortcut-key">Del</span>
                  <span>or</span>
                  <span className="shortcut-key">Backspc</span>
                </div>
                <div className="shortcut-desc">Delete selected annotation</div>

                <div className="shortcut-key-combo">
                  <span className="shortcut-key">Esc</span>
                </div>
                <div className="shortcut-desc">Cancel drawing / Clear selection</div>
                
                <div className="shortcut-key-combo">
                  <span className="shortcut-key">↑ ↓ ← →</span>
                </div>
                <div className="shortcut-desc">Nudge selected annotation by 1px</div>

                <div className="shortcut-key-combo">
                  <span className="shortcut-key">Shift</span>
                  <span>+</span>
                  <span className="shortcut-key">Arrows</span>
                </div>
                <div className="shortcut-desc">Nudge selected annotation by 10px</div>

                <div className="shortcut-key-combo">
                  <span className="shortcut-key">Ctrl</span>
                  <span>+</span>
                  <span className="shortcut-key">+/-</span>
                </div>
                <div className="shortcut-desc">Zoom document In / Out</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
