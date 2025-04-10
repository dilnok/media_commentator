// sidebar_resize.js

const sidebar = document.querySelector('.sidebar');
const resizer = document.querySelector('.sidebar-resizer');

let isResizing = false;

resizer.addEventListener('mousedown', (e) => {
  isResizing = true;
  document.addEventListener('mousemove', resizeSidebar);
  document.addEventListener('mouseup', stopResizing);
});

function resizeSidebar(e) {
  if (isResizing) {
    let newWidth = e.clientX - sidebar.getBoundingClientRect().left;
    newWidth = Math.max(300, Math.min(newWidth, 600)); // Ограничение ширины от 300px до 600px
    sidebar.style.width = `${newWidth}px`;
  }
}

function stopResizing() {
  isResizing = false;
  document.removeEventListener('mousemove', resizeSidebar);
  document.removeEventListener('mouseup', stopResizing);
}
