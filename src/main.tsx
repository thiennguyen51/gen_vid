import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Root from './Root';
import './styles.css';
import './automation';   // window.studio — used by the MCP server (mcp/server.mjs)

createRoot(document.getElementById('root')!).render(<StrictMode><Root /></StrictMode>);
