import styles from '../styles/navigation-content.css?inline';

export function applyNavigationPresentation(node: HTMLElement) {
  const shadow = node.shadowRoot;
  if (!shadow || shadow.querySelector('style[data-navigation-presentation]')) return;
  const style = document.createElement('style');
  style.dataset.navigationPresentation = '';
  style.textContent = styles;
  shadow.append(style);
}
