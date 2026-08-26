import { render } from 'preact';
import { App } from './App';
import { uiLanguage } from '../../core/i18n';
import './app.css';

document.documentElement.lang = uiLanguage();
const root = document.getElementById('app');
if (root) render(<App />, root);
