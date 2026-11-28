const TOAST_ICONS: Record<'info' | 'success' | 'error', string> = {
  success: '#icon-check-circle',
  error: '#icon-exclamation-circle',
  info: '#icon-info-circle',
};

export function showToast(message: string, type: 'info' | 'success' | 'error' = 'info'): void {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.setAttribute('role', 'alert');

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', TOAST_ICONS[type]);
  svg.appendChild(use);

  toast.appendChild(svg);
  toast.appendChild(document.createTextNode(' ' + message));
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }, 100);
}
