import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import {
  ArrowDownRight,
  Circle,
  Eraser,
  Minus,
  MousePointer2,
  Move,
  Pencil,
  Plus,
  RectangleHorizontal,
  RotateCcw,
  RotateCw,
  Type,
  Trash2,
} from 'lucide-react';

const BOARD_WIDTH = 1200;
const BOARD_HEIGHT = 800;
const COLORS = ['#f8fafc', '#60a5fa', '#34d399', '#fbbf24', '#f87171', '#c084fc'];

const TOOLS = [
  { id: 'select', label: 'Select', icon: MousePointer2 },
  { id: 'pan', label: 'Pan', icon: Move },
  { id: 'pen', label: 'Draw', icon: Pencil },
  { id: 'rectangle', label: 'Rectangle', icon: RectangleHorizontal },
  { id: 'ellipse', label: 'Ellipse', icon: Circle },
  { id: 'arrow', label: 'Arrow', icon: ArrowDownRight },
  { id: 'line', label: 'Line', icon: Minus },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'eraser', label: 'Eraser', icon: Eraser },
];

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function SystemDesignWhiteboard({
  questionText = '',
  streaming = false,
  streamError = null,
  onRetry,
}) {
  const [tool, setTool] = useState('select');
  const [color, setColor] = useState(COLORS[0]);
  const [textValue, setTextValue] = useState('Service');
  const [shapes, setShapes] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [zoom, setZoom] = useState(60);
  const drawingRef = useRef(null);

  function getPoint(event) {
    const bounds = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(BOARD_WIDTH, ((event.clientX - bounds.left) / (bounds.width || BOARD_WIDTH)) * BOARD_WIDTH)),
      y: Math.max(0, Math.min(BOARD_HEIGHT, ((event.clientY - bounds.top) / (bounds.height || BOARD_HEIGHT)) * BOARD_HEIGHT)),
    };
  }

  function handlePointerDown(event) {
    if (tool === 'select' || tool === 'pan' || tool === 'eraser') {
      const shapeId = event.target.closest('[data-shape-id]')?.getAttribute('data-shape-id');
      if (tool === 'eraser' && shapeId) {
        setShapes((current) => current.filter((shape) => shape.id !== shapeId));
        setRedoStack([]);
      }
      return;
    }

    const point = getPoint(event);
    if (tool === 'text') {
      if (!textValue.trim()) return;
      setShapes((current) => [...current, { id: makeId(), type: 'text', x: point.x, y: point.y, text: textValue.trim(), color }]);
      setRedoStack([]);
      return;
    }

    const shape = {
      id: makeId(),
      type: tool,
      x: point.x,
      y: point.y,
      endX: point.x,
      endY: point.y,
      points: [point],
      color,
    };
    drawingRef.current = shape.id;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setShapes((current) => [...current, shape]);
    setRedoStack([]);
  }

  function handlePointerMove(event) {
    const activeId = drawingRef.current;
    if (!activeId) return;
    const point = getPoint(event);
    setShapes((current) =>
      current.map((shape) => {
        if (shape.id !== activeId) return shape;
        if (shape.type === 'pen') return { ...shape, points: [...shape.points, point] };
        return { ...shape, endX: point.x, endY: point.y };
      })
    );
  }

  function handlePointerUp() {
    drawingRef.current = null;
  }

  function undo() {
    const shape = shapes[shapes.length - 1];
    if (!shape) return;
    setShapes(shapes.slice(0, -1));
    setRedoStack((current) => [...current, shape]);
  }

  function redo() {
    const shape = redoStack[redoStack.length - 1];
    if (!shape) return;
    setRedoStack(redoStack.slice(0, -1));
    setShapes((current) => [...current, shape]);
  }

  function renderShape(shape) {
    const x = Math.min(shape.x, shape.endX);
    const y = Math.min(shape.y, shape.endY);
    const width = Math.abs(shape.endX - shape.x);
    const height = Math.abs(shape.endY - shape.y);
    const shared = {
      stroke: shape.color,
      strokeWidth: 3,
      fill: 'transparent',
      vectorEffect: 'non-scaling-stroke',
    };

    if (shape.type === 'pen') {
      const points = shape.points.map((point) => `${point.x},${point.y}`).join(' ');
      return <polyline key={shape.id} data-shape-id={shape.id} points={points} {...shared} strokeLinecap="round" strokeLinejoin="round" />;
    }
    if (shape.type === 'rectangle') {
      return <rect key={shape.id} data-shape-id={shape.id} x={x} y={y} width={width} height={height} rx="14" {...shared} />;
    }
    if (shape.type === 'ellipse') {
      return <ellipse key={shape.id} data-shape-id={shape.id} cx={x + width / 2} cy={y + height / 2} rx={width / 2} ry={height / 2} {...shared} />;
    }
    if (shape.type === 'line' || shape.type === 'arrow') {
      return (
        <line
          key={shape.id}
          data-shape-id={shape.id}
          x1={shape.x}
          y1={shape.y}
          x2={shape.endX}
          y2={shape.endY}
          {...shared}
          markerEnd={shape.type === 'arrow' ? 'url(#whiteboard-arrow)' : undefined}
        />
      );
    }
    return (
      <text key={shape.id} data-shape-id={shape.id} x={shape.x} y={shape.y} fill={shape.color} fontSize="24">
        {shape.text}
      </text>
    );
  }

  return (
    <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', bgcolor: '#080a0f', color: '#f8fafc' }}>
      <Box sx={{ px: 2, py: 1.25, borderBottom: '1px solid #252a35' }}>
        <Typography variant="subtitle2" fontWeight={700}>
          System Design Whiteboard
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.4 }} aria-live="polite">
          {streaming ? 'Preparing the interview question...' : questionText || 'Draw your architecture and explain your decisions aloud.'}
        </Typography>
        {streamError && (
          <Alert
            severity="error"
            sx={{ mt: 1 }}
            action={onRetry ? <button type="button" onClick={onRetry}>Retry</button> : undefined}
          >
            {streamError}
          </Alert>
        )}
      </Box>

      <Box sx={{ display: 'flex', flex: 1, minHeight: 0 }}>
        <Paper
          square
          elevation={0}
          sx={{
            width: 58,
            p: 0.75,
            bgcolor: '#11141c',
            borderRight: '1px solid #252a35',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 0.5,
          }}
        >
          {COLORS.map((swatch) => (
            <IconButton
              key={swatch}
              size="small"
              aria-label={`Use ${swatch} drawing color`}
              onClick={() => setColor(swatch)}
              sx={{
                width: 22,
                height: 22,
                bgcolor: swatch,
                border: color === swatch ? '2px solid #fff' : '1px solid #525866',
                borderRadius: 1,
              }}
            />
          ))}
          <TextField
            size="small"
            value={textValue}
            onChange={(event) => setTextValue(event.target.value)}
            slotProps={{ htmlInput: { 'aria-label': 'Whiteboard text' } }}
            sx={{
              mt: 0.5,
              width: 46,
              '& input': { p: 0.5, color: '#cbd5e1', fontSize: 10 },
            }}
          />
        </Paper>

        <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, position: 'relative', overflow: 'hidden' }}>
          <Box
            component="svg"
            viewBox={`0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}`}
            preserveAspectRatio="none"
            role="img"
            aria-label="System design drawing canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            sx={{
              width: '100%',
              height: '100%',
              display: 'block',
              touchAction: 'none',
              cursor: tool === 'pen' ? 'crosshair' : tool === 'text' ? 'text' : tool === 'eraser' ? 'cell' : 'default',
              backgroundColor: '#0a0c12',
              backgroundImage: 'radial-gradient(#252a35 1px, transparent 1px)',
              backgroundSize: `${24 * zoom / 60}px ${24 * zoom / 60}px`,
            }}
          >
            <defs>
              <marker id="whiteboard-arrow" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
                <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
              </marker>
            </defs>
            {shapes.map(renderShape)}
          </Box>

          <Paper
            elevation={4}
            sx={{
              position: 'absolute',
              top: 10,
              left: '50%',
              transform: 'translateX(-50%)',
              px: 1,
              py: 0.4,
              bgcolor: '#171a23',
              border: '1px solid #303644',
              borderRadius: 2,
              display: 'flex',
              alignItems: 'center',
              gap: 0.25,
            }}
          >
            {TOOLS.map(({ id, label, icon: Icon }) => (
              <Tooltip key={id} title={label}>
                <IconButton
                  size="small"
                  aria-label={label}
                  aria-pressed={tool === id}
                  onClick={() => setTool(id)}
                  sx={{ color: tool === id ? '#fff' : '#a9b0bf', bgcolor: tool === id ? '#4f46e5' : 'transparent' }}
                >
                  <Icon size={16} />
                </IconButton>
              </Tooltip>
            ))}
          </Paper>

          <Paper
            elevation={4}
            sx={{
              position: 'absolute',
              bottom: 10,
              left: 10,
              px: 0.5,
              bgcolor: '#171a23',
              border: '1px solid #303644',
              borderRadius: 2,
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
            }}
          >
            <IconButton size="small" aria-label="Zoom out" onClick={() => setZoom((value) => Math.max(30, value - 10))}>
              <Minus size={15} />
            </IconButton>
            <Typography variant="caption" sx={{ minWidth: 34, textAlign: 'center' }}>{zoom}%</Typography>
            <IconButton size="small" aria-label="Zoom in" onClick={() => setZoom((value) => Math.min(120, value + 10))}>
              <Plus size={15} />
            </IconButton>
          </Paper>

          <Paper
            elevation={4}
            sx={{
              position: 'absolute',
              bottom: 10,
              left: 110,
              px: 0.5,
              bgcolor: '#171a23',
              border: '1px solid #303644',
              borderRadius: 2,
              display: 'flex',
            }}
          >
            <IconButton size="small" aria-label="Undo" onClick={undo} disabled={!shapes.length}>
              <RotateCcw size={15} />
            </IconButton>
            <IconButton size="small" aria-label="Redo" onClick={redo} disabled={!redoStack.length}>
              <RotateCw size={15} />
            </IconButton>
            <IconButton size="small" aria-label="Clear whiteboard" onClick={() => { setShapes([]); setRedoStack([]); }}>
              <Trash2 size={15} />
            </IconButton>
          </Paper>
        </Box>
      </Box>
    </Box>
  );
}
