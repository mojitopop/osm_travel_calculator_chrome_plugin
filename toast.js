// toast.js
// no need to put in manifest as it is not a content script but 
// injected by the service worker dynamically
if (!document.getElementById('extension-toast-style')) {
  const style = document.createElement('style');
  style.id = 'extension-toast-style';
  style.textContent = `
    .extension-toast {
      position: fixed;
      bottom: 30px;
      left: 50%;
      transform: translateX(-50%);
      background: #323232;
      color: #fff;
      padding: 12px 20px;
      border-radius: 6px;
      font-size: 14px;
      opacity: 0;
      z-index: 9999;
      transition: opacity 0.4s ease;
    }
    .extension-toast.show {
      opacity: 1;
    }
  `;
  document.head.appendChild(style);
}

function showExtensionToast(message) {
  const existing = document.querySelector('.extension-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'extension-toast';
  toast.textContent = message;
  document.body.appendChild(toast);

  // Trigger show
  setTimeout(() => toast.classList.add('show'), 10);

  // Remove after 3s
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}
