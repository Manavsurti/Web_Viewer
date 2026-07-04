import { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjs from 'pdfjs-dist';
import type { Annotation, ToolType, PDFPageDimensions } from '../types';
import { PDFPage } from './PDFPage';

// Initialize PDF.js Worker
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface PDFViewerProps {
  file: File | string | null;
  zoom: number;
  setZoom: (z: number) => void;
  activeTool: ToolType;
  annotations: Annotation[];
  selectedAnnotationId: string | null;
  onSelectAnnotation: (id: string | null) => void;
  onUpdateAnnotation: (ann: Annotation) => void;
  onAddAnnotation: (ann: Annotation) => void;
  drawingStyle: {
    strokeColor: string;
    strokeWidth: number;
    fillColor: string;
    opacity: number;
  };
  activePage: number;
  setActivePage: (p: number) => void;
  setNumPages: (n: number) => void;
  setPageDimensions: (dims: PDFPageDimensions[]) => void;
  pageDimensions: PDFPageDimensions[];
}

export const PDFViewer: React.FC<PDFViewerProps> = ({
  file,
  zoom,
  setZoom,
  activeTool,
  annotations,
  selectedAnnotationId,
  onSelectAnnotation,
  onUpdateAnnotation,
  onAddAnnotation,
  drawingStyle,
  activePage,
  setActivePage,
  setNumPages,
  setPageDimensions,
  pageDimensions,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const documentContainerRef = useRef<HTMLDivElement>(null);
  
  const [pdfDocument, setPdfDocument] = useState<pdfjs.PDFDocumentProxy | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingError, setLoadingError] = useState<string | null>(null);

  // Touch zoom state variables
  const touchStartDistRef = useRef<number | null>(null);
  const touchStartZoomRef = useRef<number>(zoom);
  const touchMidPointRef = useRef<{ x: number; y: number } | null>(null);
  
  // Mouse panning variables
  const isPanningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });

  // 1. Load PDF Document
  useEffect(() => {
    if (!file) {
      setPdfDocument(null);
      setNumPages(0);
      setPageDimensions([]);
      return;
    }

    setLoading(true);
    setLoadingProgress(0);
    setLoadingError(null);
    onSelectAnnotation(null);

    let loadingTask: any = null;

    const loadPDF = async () => {
      try {
        let src: any = file;
        
        // If it's a File object, create an Object URL or read as ArrayBuffer
        if (file instanceof File) {
          src = URL.createObjectURL(file);
        }

        loadingTask = pdfjs.getDocument({ url: src });
        
        // Track progress
        loadingTask.onProgress = (progressData: { loaded: number; total: number }) => {
          if (progressData.total > 0) {
            setLoadingProgress(Math.round((progressData.loaded / progressData.total) * 100));
          }
        };

        const pdf = await loadingTask.promise;
        setPdfDocument(pdf);
        setNumPages(pdf.numPages);
        setActivePage(1);

        // Fetch page dimensions for all pages (fast) to build placeholders
        const dims: PDFPageDimensions[] = [];
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: 1 });
          dims.push({
            width: viewport.width,
            height: viewport.height,
            rotation: page.rotate,
          });
        }
        setPageDimensions(dims);
        setLoading(false);

        // Clean up object URL if we created one
        if (file instanceof File) {
          URL.revokeObjectURL(src);
        }
      } catch (err: any) {
        console.error('Error loading PDF:', err);
        setLoadingError(err.message || 'Failed to load PDF document.');
        setLoading(false);
      }
    };

    loadPDF();

    return () => {
      if (loadingTask) {
        loadingTask.destroy();
      }
    };
  }, [file, setActivePage, setNumPages, setPageDimensions, onSelectAnnotation]);

  // 2. Intersection Observer page visible handler
  const handlePageVisible = useCallback((pageNumber: number) => {
    setActivePage(pageNumber);
  }, [setActivePage]);

  // 3. Mouse Panning Logic
  const handleMouseDown = (e: React.MouseEvent) => {
    if (activeTool !== 'pan') return;
    const viewport = viewportRef.current;
    if (!viewport) return;

    isPanningRef.current = true;
    viewport.classList.add('panning');
    
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      scrollLeft: viewport.scrollLeft,
      scrollTop: viewport.scrollTop,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isPanningRef.current || activeTool !== 'pan') return;
    const viewport = viewportRef.current;
    if (!viewport) return;

    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;

    viewport.scrollLeft = panStartRef.current.scrollLeft - dx;
    viewport.scrollTop = panStartRef.current.scrollTop - dy;
  };

  const handleMouseUpOrLeave = () => {
    if (isPanningRef.current) {
      isPanningRef.current = false;
      const viewport = viewportRef.current;
      if (viewport) {
        viewport.classList.remove('panning');
      }
    }
  };

  // 4. Touch Gestures: Zooming / Panning
  const handleTouchStart = (e: React.TouchEvent) => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    // Two finger pinch-to-zoom
    if (e.touches.length === 2) {
      e.preventDefault();
      
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      
      // Calculate initial pinch distance
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      touchStartDistRef.current = dist;
      touchStartZoomRef.current = zoom;
      
      // Store midpoint relative to viewport
      const rect = viewport.getBoundingClientRect();
      touchMidPointRef.current = {
        x: (t1.clientX + t2.clientX) / 2 - rect.left,
        y: (t1.clientY + t2.clientY) / 2 - rect.top,
      };
    } 
    // One finger touch panning
    else if (e.touches.length === 1 && activeTool === 'pan') {
      const touch = e.touches[0];
      isPanningRef.current = true;
      panStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        scrollLeft: viewport.scrollLeft,
        scrollTop: viewport.scrollTop,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    // Handle Pinch Zoom
    if (e.touches.length === 2 && touchStartDistRef.current !== null && touchMidPointRef.current !== null) {
      e.preventDefault();

      const t1 = e.touches[0];
      const t2 = e.touches[1];
      
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      const ratio = dist / touchStartDistRef.current;
      
      // Compute new zoom (clamped between 0.5 and 5.0)
      const newZoom = Math.min(5.0, Math.max(0.5, touchStartZoomRef.current * ratio));
      
      // Apply zoom
      setZoom(newZoom);
      
      // Smooth viewport scroll centering adjustments
      const zoomRatio = newZoom / touchStartZoomRef.current;
      const mid = touchMidPointRef.current;
      viewport.scrollLeft = (viewport.scrollLeft + mid.x) * zoomRatio - mid.x;
      viewport.scrollTop = (viewport.scrollTop + mid.y) * zoomRatio - mid.y;
    } 
    // Handle Touch Panning
    else if (e.touches.length === 1 && isPanningRef.current && activeTool === 'pan') {
      const touch = e.touches[0];
      const dx = touch.clientX - panStartRef.current.x;
      const dy = touch.clientY - panStartRef.current.y;

      viewport.scrollLeft = panStartRef.current.scrollLeft - dx;
      viewport.scrollTop = panStartRef.current.scrollTop - dy;
    }
  };

  const handleTouchEnd = () => {
    touchStartDistRef.current = null;
    touchMidPointRef.current = null;
    isPanningRef.current = false;
  };

  return (
    <div
      ref={viewportRef}
      className={`canvas-viewport ${activeTool === 'pan' ? 'panning' : ''}`}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUpOrLeave}
      onMouseLeave={handleMouseUpOrLeave}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {loading && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '15px',
          color: 'var(--text-primary)'
        }}>
          <div className="spinner" style={{ width: '48px', height: '48px' }}></div>
          <div style={{ fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: '500' }}>
            Parsing document... {loadingProgress}%
          </div>
        </div>
      )}

      {loadingError && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          textAlign: 'center',
          color: '#ef4444',
          maxWidth: '400px'
        }}>
          <h3 style={{ marginBottom: '10px' }}>Failed to Open PDF</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>{loadingError}</p>
        </div>
      )}

      {!loading && !loadingError && pdfDocument && (
        <div
          ref={documentContainerRef}
          className="pdf-document-container"
        >
          {Array.from({ length: pdfDocument.numPages }, (_, index) => {
            const pageNum = index + 1;
            const dims = pageDimensions[index];
            
            return (
              <PDFPage
                key={pageNum}
                pageNumber={pageNum}
                pdfDocument={pdfDocument}
                zoom={zoom}
                isActive={activePage === pageNum}
                annotations={annotations}
                selectedAnnotationId={selectedAnnotationId}
                onSelectAnnotation={onSelectAnnotation}
                onUpdateAnnotation={onUpdateAnnotation}
                onAddAnnotation={onAddAnnotation}
                activeTool={activeTool}
                drawingStyle={drawingStyle}
                initialDimensions={dims}
                onPageVisible={handlePageVisible}
              />
            );
          })}
        </div>
      )}

      {!file && !loading && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          textAlign: 'center',
          color: 'var(--text-secondary)'
        }}>
          <p style={{ fontSize: '15px' }}>Upload a PDF document to begin annotating</p>
        </div>
      )}
    </div>
  );
};
