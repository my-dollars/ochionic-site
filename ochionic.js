(() => {
  const scene = document.querySelector('[data-ochionic-scene]');
  if (!scene) return;
  const button = scene.querySelector('button');
  const line = scene.querySelector('[data-line]');
  const speaker = scene.querySelector('[data-speaker]');
  const action = button.querySelector('[data-action]');
  const arrow = button.querySelector('[aria-hidden]');
  const states = [
    ['Встреча', 'Вы здороваетесь с другом.', 'Познакомить'],
    ['Вы', '«Познакомься, это мой друг».', 'Ответ ассистента'],
    ['Ассистент', '«Привет! Рад познакомиться».', 'Ответ друга'],
    ['Друг', '«Привет! Взаимно».', 'Сначала']
  ];
  let step = 0;
  button.addEventListener('click', () => {
    step = (step + 1) % states.length;
    const [who, text, next] = states[step];
    speaker.textContent = who;
    line.textContent = text;
    action.textContent = next;
    arrow.textContent = step === 3 ? '↺' : '→';
  });
  button.hidden = false;
})();
