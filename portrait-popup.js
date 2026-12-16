(() => {
  const photo = document.querySelector('.hero-photo');
  if (!photo) return;

  const quotes = [
    '오늘의 작은 배움이 내일의 가능성을 넓힙니다.',
    '익숙하지 않다는 것은 배울 것이 남아 있다는 뜻입니다.',
    '천천히 가도 괜찮습니다. 오늘 한 걸음이면 충분합니다.',
    '새로운 시작은 언제나 지금 할 수 있는 일에서 출발합니다.',
    '배움에는 늦은 때가 없습니다. 시작하는 오늘이 가장 좋은 날입니다.',
    '작은 호기심 하나가 새로운 세상의 문을 엽니다.',
    '어제보다 하나 더 알게 된 오늘을 소중히 여기세요.',
    '기술은 사람을 향할 때 더 큰 가치를 만듭니다.',
    '완벽한 준비보다 작은 실천이 먼저입니다.',
    '함께 배우는 순간, 서로의 세상이 넓어집니다.'
  ];
  const dialog = document.createElement('dialog');
  dialog.className = 'portrait-dialog';
  dialog.setAttribute('aria-labelledby', 'portrait-title');
  dialog.innerHTML = `
    <button type="button" class="portrait-close" aria-label="사진 팝업 닫기">&times;</button>
    <img class="portrait-image" alt="시디놀 임만식 프로필 사진">
    <div class="portrait-caption">
      <h2 id="portrait-title">시디놀 임만식</h2>
      <h3>하루의 명언</h3>
      <blockquote></blockquote>
    </div>`;
  document.body.append(dialog);
  photo.setAttribute('role', 'button');
  photo.setAttribute('tabindex', '0');
  photo.setAttribute('aria-haspopup', 'dialog');
  photo.setAttribute('aria-label', '시디놀 임만식 사진과 하루의 명언 보기');

  const open = () => {
    dialog.querySelector('.portrait-image').src = photo.currentSrc || photo.src;
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const part = (type) => Number(parts.find((item) => item.type === type).value);
    const day = Math.floor(Date.UTC(part('year'), part('month') - 1, part('day')) / 86400000);
    dialog.querySelector('blockquote').textContent = quotes[day % quotes.length];
    if (!dialog.open) dialog.showModal();
  };
  photo.addEventListener('click', open);
  photo.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      open();
    }
  });
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    const rect = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
  });
  dialog.addEventListener('close', () => photo.focus());
})();
