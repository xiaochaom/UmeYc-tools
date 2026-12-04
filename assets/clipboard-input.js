(() => {
  const form = document.getElementById('input-form');
  const message = document.getElementById('message');
  const submit = document.getElementById('submit');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = document.getElementById('text').value;
    if (!text.trim()) {
      message.textContent = '请输入文本。';
      return;
    }
    submit.disabled = true;
    message.textContent = '正在写入 Deck 剪贴板…';
    try {
      const response = await fetch(location.pathname, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ text }),
      });
      const html = await response.text();
      document.open();
      document.write(html);
      document.close();
    } catch {
      submit.disabled = false;
      message.textContent = '连接中断，请确认手机和 Deck 在同一 Wi-Fi 后重试。';
    }
  });
})();
