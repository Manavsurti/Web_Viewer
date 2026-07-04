import type { ToolType } from '../types';
import { 
  MousePointer, 
  Hand, 
  Square, 
  Circle, 
  ArrowUpRight, 
  Cloud, 
  Type, 
  Edit3, 
  Undo2, 
  Redo2, 
  ZoomIn, 
  ZoomOut, 
  Download,
  Printer
} from 'lucide-react';

interface ToolbarProps {
  activeTool: ToolType;
  setActiveTool: (tool: ToolType) => void;
  zoom: number;
  setZoom: (z: number) => void;
  activePage: number;
  numPages: number;
  onPageChange: (page: number) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onExportJSON: () => void;
  onPrint: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  activeTool,
  setActiveTool,
  zoom,
  setZoom,
  activePage,
  numPages,
  onPageChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onExportJSON,
  onPrint,
}) => {

  const handleZoomChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === 'fit-width') {
      // Approximate fit width
      setZoom(1.2);
    } else if (val === 'fit-page') {
      setZoom(0.9);
    } else {
      setZoom(parseFloat(val));
    }
  };

  return (
    <div className="app-toolbar">
      {/* Left: Tools Selector */}
      <div className="toolbar-section">
        <button
          className={`btn-tool btn-tool-icon ${activeTool === 'select' ? 'active' : ''}`}
          onClick={() => setActiveTool('select')}
          title="Select Annotation (V)"
        >
          <MousePointer size={18} />
        </button>
        <button
          className={`btn-tool btn-tool-icon ${activeTool === 'pan' ? 'active' : ''}`}
          onClick={() => setActiveTool('pan')}
          title="Hand Tool / Pan (H)"
        >
          <Hand size={18} />
        </button>
        
        <div className="toolbar-divider" />
        
        <button
          className={`btn-tool btn-tool-icon ${activeTool === 'rect' ? 'active' : ''}`}
          onClick={() => setActiveTool('rect')}
          title="Rectangle Shape (R)"
        >
          <Square size={18} />
        </button>
        <button
          className={`btn-tool btn-tool-icon ${activeTool === 'oval' ? 'active' : ''}`}
          onClick={() => setActiveTool('oval')}
          title="Oval Shape (O)"
        >
          <Circle size={18} />
        </button>
        <button
          className={`btn-tool btn-tool-icon ${activeTool === 'arrow' ? 'active' : ''}`}
          onClick={() => setActiveTool('arrow')}
          title="Arrow (A)"
        >
          <ArrowUpRight size={18} />
        </button>
        <button
          className={`btn-tool btn-tool-icon ${activeTool === 'cloud' ? 'active' : ''}`}
          onClick={() => setActiveTool('cloud')}
          title="Cloud Shape (C)"
        >
          <Cloud size={18} />
        </button>
        <button
          className={`btn-tool btn-tool-icon ${activeTool === 'text' ? 'active' : ''}`}
          onClick={() => setActiveTool('text')}
          title="Text Note (T)"
        >
          <Type size={18} />
        </button>
        <button
          className={`btn-tool btn-tool-icon ${activeTool === 'ink' ? 'active' : ''}`}
          onClick={() => setActiveTool('ink')}
          title="Pen / Ink Drawing (P)"
        >
          <Edit3 size={18} />
        </button>
      </div>

      {/* Middle: Pagination & Zoom */}
      <div className="toolbar-section">
        {/* Pagination */}
        {numPages > 0 && (
          <>
            <button
              className="btn-tool"
              onClick={() => onPageChange(activePage - 1)}
              disabled={activePage <= 1}
              title="Previous Page"
            >
              Prev
            </button>
            <span style={{ fontSize: '14px', color: 'var(--text-secondary)', padding: '0 4px', minWidth: '80px', textAlign: 'center' }}>
              Page {activePage} / {numPages}
            </span>
            <button
              className="btn-tool"
              onClick={() => onPageChange(activePage + 1)}
              disabled={activePage >= numPages}
              title="Next Page"
            >
              Next
            </button>
            
            <div className="toolbar-divider" />
          </>
        )}

        {/* Zoom */}
        <button
          className="btn-tool btn-tool-icon"
          onClick={() => setZoom(Math.max(0.5, zoom - 0.15))}
          title="Zoom Out (-)"
        >
          <ZoomOut size={16} />
        </button>
        
        <select
          value={zoom.toString()}
          onChange={handleZoomChange}
          className="toolbar-select"
          style={{ width: '90px' }}
        >
          <option value="0.5">50%</option>
          <option value="0.75">75%</option>
          <option value="1.0">100%</option>
          <option value="1.25">125%</option>
          <option value="1.5">150%</option>
          <option value="2.0">200%</option>
          <option value="3.0">300%</option>
          <option value="fit-width">Fit Width</option>
          <option value="fit-page">Fit Page</option>
        </select>

        <button
          className="btn-tool btn-tool-icon"
          onClick={() => setZoom(Math.min(5.0, zoom + 0.15))}
          title="Zoom In (+)"
        >
          <ZoomIn size={16} />
        </button>
      </div>

      {/* Right: History & Actions */}
      <div className="toolbar-section">
        <button
          className="btn-tool btn-tool-icon"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
        >
          <Undo2 size={18} />
        </button>
        <button
          className="btn-tool btn-tool-icon"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (Ctrl+Y)"
        >
          <Redo2 size={18} />
        </button>
        
        <div className="toolbar-divider" />

        <button
          className="btn-tool"
          onClick={onExportJSON}
          title="Export Annotations JSON"
        >
          <Download size={16} />
          Export
        </button>
        
        <button
          className="btn-tool"
          onClick={onPrint}
          title="Print / Save Annotated PDF"
        >
          <Printer size={16} />
          Print
        </button>
      </div>
    </div>
  );
};
