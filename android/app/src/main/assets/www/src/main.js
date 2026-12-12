import React from 'react';
import ReactDOM from 'react-dom/client';
import htm from 'htm';
import App from './App.js';

const html = htm.bind(React.createElement);

ReactDOM.createRoot(document.getElementById('root')).render(
  html`<${React.StrictMode}><${App} /><//>`
);
