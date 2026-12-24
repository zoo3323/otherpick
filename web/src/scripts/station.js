// 1위 이름을 안내판 안에 다 들어가는 가장 큰 크기로 맞춘다. 스크롤이 없어서 넘치면 잘린다.
const board = document.querySelector('.station'), name = board?.querySelector('.huge');
function fit() {
  if (!board.clientHeight) return; // 다른 탭을 보고 있다
  board.classList.remove('tight'); name.style.fontSize = '';
  let px = parseFloat(getComputedStyle(name).fontSize);
  const over = () => board.scrollHeight > board.clientHeight + 1;
  while (over() && px > 24) name.style.fontSize = `${px -= 1.5}px`;
  if (over()) board.classList.add('tight'); // 그래도 넘치면 설명 글을 줄인다
}
if (name) { new ResizeObserver(fit).observe(board); document.fonts?.ready.then(fit); }
